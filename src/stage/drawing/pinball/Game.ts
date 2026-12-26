import {
  BACKS,
  BALL,
  BUMPER,
  BUMPERS,
  FLIPPER,
  GATE,
  GUIDE,
  GUIDES,
  KICKERS,
  LANE,
  LETTERS,
  PIVOTS,
  type Point,
  RAILS,
  ROLLOVERS,
  type Side
} from "./layout.ts"

export const BALLS = 3
/** How fast the table runs. Lower gives more time to react and changes no shot. */
const PACE = 0.8
const STEP = 1 / 960 // seconds
const GRAVITY = 98 // cm/s² down the slope: a little livelier than the toy
const DRAG = 0.1
const TOP_SPEED = 185
const FLIP_UP = 21 // radians a second
const FLIP_DOWN = 13
const GRACE = 7 // a ball lost this soon after launch comes straight back

export type Phase = "waiting" | "playing" | "over"

/** What just happened, for sounds, lights and announcements. */
export type Event =
  | { readonly kind: "launched" }
  | { readonly kind: "flipped"; readonly side: Side }
  | { readonly kind: "bumped" | "kicked" | "slung" | "lit"; readonly index: number }
  | { readonly kind: "signal" }
  | { readonly kind: "saved" }
  | { readonly kind: "lost"; readonly left: number }
  | { readonly kind: "over"; readonly score: number }

interface Wall {
  readonly a: Point
  readonly b: Point
  readonly radius: number
  readonly bounce: number
  readonly kick?: { readonly speed: number; readonly points: number; readonly event: "kicked" | "slung"; readonly index: number }
}

const chain = (points: ReadonlyArray<Point>, radius: number, bounce: number): ReadonlyArray<Wall> =>
  points.slice(1).map((b, i) => ({ a: points[i]!, b, radius, bounce }))

const WALLS: ReadonlyArray<Wall> = [
  ...RAILS.flatMap((rail) => chain(rail, 0, 0.42)),
  ...GUIDES.flatMap((guide) => chain(guide, GUIDE, 0.38)),
  ...BACKS.flatMap((back) => chain(back, GUIDE, 0.4)),
  ...KICKERS.map(({ from, kind, to }, index): Wall => ({
    a: from,
    b: to,
    radius: GUIDE,
    bounce: 0.6,
    kick: kind === "kicker"
      ? { speed: 62, points: 50, event: "kicked", index }
      : { speed: 40, points: 10, event: "slung", index }
  }))
]

const nearest = (x: number, y: number, a: Point, b: Point): Point => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
  return [a[0] + dx * t, a[1] + dy * t]
}

/** One game on the table. It knows rules and motion; it doesn't know it is being drawn. */
export class Game {
  readonly ball = { x: LANE.x, y: LANE.floor + BALL, vx: 0, vy: 0, spin: 0 }
  readonly flippers: Record<Side, { angle: number; speed: number; held: boolean }> = {
    left: { angle: FLIPPER.rest, speed: 0, held: false },
    right: { angle: FLIPPER.rest, speed: 0, held: false }
  }
  readonly lit = LETTERS.map(() => false)
  phase: Phase = "waiting"
  score = 0
  left = BALLS
  signals = 0
  /** How far back the plunger is, 0 to 1. */
  pull = 0
  private clock = 0
  private idle = 0
  private inPlay = 0
  private saved = false
  private readonly rest = new Map<string, number>()
  private events: Array<Event> = []

  constructor(private readonly random: () => number = Math.random) {}

  hold(side: Side, held: boolean) {
    const flipper = this.flippers[side]
    if (held && !flipper.held) this.events.push({ kind: "flipped", side })
    flipper.held = held
  }

  launch(strength: number) {
    if (this.phase === "over") this.restart()
    if (this.phase !== "waiting" || !this.inLane()) return
    this.ball.vy = 71 + 34 * Math.max(0, Math.min(1, strength)) + this.random() * 3
    this.phase = "playing"
    this.pull = 0
    this.events.push({ kind: "launched" })
  }

  restart() {
    Object.assign(this, { phase: "waiting", score: 0, left: BALLS, signals: 0, inPlay: 0, saved: false })
    this.lit.fill(false)
    this.serve()
  }

  /** Moves on by `dt` seconds, at `speed` times the usual pace, and returns what happened. */
  advance(dt: number, speed = 1): ReadonlyArray<Event> {
    this.clock += Math.min(dt, 0.05) * PACE * speed
    while (this.clock >= STEP) {
      this.clock -= STEP
      this.step()
    }
    const events = this.events
    this.events = []
    return events
  }

  private inLane() {
    return this.ball.x > LANE.left && this.ball.y < LANE.top
  }

  private serve() {
    Object.assign(this.ball, { x: LANE.x, y: LANE.floor + BALL, vx: 0, vy: 0 })
    this.idle = 0
  }

  private step() {
    for (const side of ["left", "right"] as const) {
      const flipper = this.flippers[side]
      const before = flipper.angle
      flipper.angle = flipper.held
        ? Math.min(FLIPPER.up, before + FLIP_UP * STEP)
        : Math.max(FLIPPER.rest, before - FLIP_DOWN * STEP)
      flipper.speed = (flipper.angle - before) / STEP
    }
    for (const [key, left] of this.rest) left > STEP ? this.rest.set(key, left - STEP) : this.rest.delete(key)
    if (this.phase !== "playing") return

    this.inPlay += STEP
    const { ball } = this
    ball.vy -= GRAVITY * STEP
    const slow = 1 - DRAG * STEP
    ball.vx *= slow
    ball.vy *= slow
    const speed = Math.hypot(ball.vx, ball.vy)
    if (speed > TOP_SPEED) {
      ball.vx *= TOP_SPEED / speed
      ball.vy *= TOP_SPEED / speed
    }
    const before: Point = [ball.x, ball.y]
    ball.x += ball.vx * STEP
    ball.y += ball.vy * STEP

    for (const wall of WALLS) this.hitWall(wall)
    BUMPERS.forEach((at, index) => this.hitBumper(at, index))
    this.hitGate(before)
    this.hitFlipper("left")
    this.hitFlipper("right")
    this.rollOver(before)
    this.settle(speed)
    if (ball.y < -1.4 && ball.x < LANE.left) this.lose()
  }

  /** Pushes the ball out of a contact and returns how fast it was going in, or `null` when it was leaving. */
  private bounce(from: Point, reach: number, bounce: number, moving: Point = [0, 0]): number | null {
    const { ball } = this
    const dx = ball.x - from[0]
    const dy = ball.y - from[1]
    const distance = Math.hypot(dx, dy)
    if (distance >= reach || distance === 0) return null
    const nx = dx / distance
    const ny = dy / distance
    ball.x = from[0] + nx * reach
    ball.y = from[1] + ny * reach
    const into = (ball.vx - moving[0]) * nx + (ball.vy - moving[1]) * ny
    if (into >= 0) return null
    const back = -into < 6 ? 0 : bounce // a slow ball rolls instead of buzzing
    ball.vx -= (1 + back) * into * nx
    ball.vy -= (1 + back) * into * ny
    return -into
  }

  private hitWall({ a, b, bounce, kick, radius }: Wall) {
    const at = nearest(this.ball.x, this.ball.y, a, b)
    const into = this.bounce(at, BALL + radius, bounce)
    if (into === null || kick === undefined || into < 7 || !this.ready(kick.event + kick.index, 0.12)) return
    // only the rubber's face kicks, not its ends
    const along = (this.ball.x - a[0]) * (b[0] - a[0]) + (this.ball.y - a[1]) * (b[1] - a[1])
    if (along <= 0 || along >= (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) return
    this.push(at, kick.speed)
    this.add(kick.points)
    this.events.push({ kind: kick.event, index: kick.index })
  }

  private hitBumper(at: Point, index: number) {
    if (this.bounce(at, BALL + BUMPER, 0.7) === null || !this.ready(`bumper${index}`, 0.06)) return
    this.push(at, 66)
    this.add(100)
    this.events.push({ kind: "bumped", index })
  }

  /** Throws the ball away from a point at `speed` at least, a little off true so no two hits are alike. */
  private push(from: Point, speed: number) {
    const { ball } = this
    const angle = Math.atan2(ball.y - from[1], ball.x - from[0]) + (this.random() - 0.5) * 0.24
    const nx = Math.cos(angle)
    const ny = Math.sin(angle)
    const out = ball.vx * nx + ball.vy * ny
    if (out >= speed) return
    ball.vx += (speed - out) * nx
    ball.vy += (speed - out) * ny
  }

  private hitGate(before: Point) {
    const [a, b] = GATE
    const side = ([x, y]: Point) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
    if (side(before) < 0) return // still on the lane's side: free to leave
    this.bounce(nearest(this.ball.x, this.ball.y, a, b), BALL, 0.3)
  }

  private hitFlipper(side: Side) {
    const { angle, speed } = this.flippers[side]
    const sign = side === "left" ? 1 : -1
    const pivot = PIVOTS[side]
    const tip: Point = [pivot[0] + Math.cos(angle) * FLIPPER.length * sign, pivot[1] + Math.sin(angle) * FLIPPER.length]
    const at = nearest(this.ball.x, this.ball.y, pivot, tip)
    const arm: Point = [at[0] - pivot[0], at[1] - pivot[1]]
    const along = Math.hypot(...arm) / FLIPPER.length
    const reach = BALL + FLIPPER.thick + (FLIPPER.thin - FLIPPER.thick) * along
    const spin = speed * sign
    this.bounce(at, reach, spin === 0 ? 0.32 : 0.5, [-arm[1] * spin, arm[0] * spin])
  }

  private rollOver([, before]: Point) {
    const { ball } = this
    ROLLOVERS.forEach(([x, y], index) => {
      if (Math.abs(ball.x - x) > 1.4 || (before - y) * (ball.y - y) > 0) return
      if (!this.ready(`rollover${index}`, 0.3)) return
      this.add(500)
      this.lit[index] = true
      this.events.push({ kind: "lit", index })
      if (this.lit.includes(false)) return
      this.lit.fill(false)
      this.signals += 1
      this.add(2500)
      this.events.push({ kind: "signal" })
    })
  }

  /** A ball that has nowhere to go gets a nudge, and one that fell short waits for another launch. */
  private settle(speed: number) {
    const { ball } = this
    if (this.inLane() && ball.y < LANE.floor + BALL + 0.05 && speed < 8) {
      this.serve()
      this.phase = "waiting"
      return
    }
    const cradled = this.flippers.left.held || this.flippers.right.held
    this.idle = speed < 3 && !cradled ? this.idle + STEP : 0
    if (this.idle < 0.9) return
    this.idle = 0
    ball.vx += (this.random() - 0.5) * 50
    ball.vy += 20 + this.random() * 25
  }

  private lose() {
    if (this.inPlay < GRACE && !this.saved) {
      this.saved = true
      this.serve()
      this.phase = "waiting"
      this.events.push({ kind: "saved" })
      return
    }
    this.saved = false
    this.inPlay = 0
    this.left -= 1
    this.serve()
    if (this.left > 0) {
      this.phase = "waiting"
      this.events.push({ kind: "lost", left: this.left })
    } else {
      this.phase = "over"
      this.events.push({ kind: "over", score: this.score })
    }
  }

  private add(points: number) {
    this.score = Math.min(99990, this.score + points * Math.min(3, 1 + this.signals))
  }

  private ready(key: string, seconds: number) {
    if (this.rest.has(key)) return false
    this.rest.set(key, seconds)
    return true
  }
}
