import type { Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import type { Tuning } from "#domain/Tuning"
import type { Scene as World } from "three"
import { StageFact } from "../../services/Stage.ts"
import { approach, type Part, type Reachable, type Report } from "../frame.ts"
import { fuse } from "../models/fuse.ts"
import type { Kit } from "../models/kit.js"
import { buildPinball, onField } from "../models/pinball.js"
import { type Event, Game } from "../pinball/Game.ts"
import { BALL, LANE, type Side } from "../pinball/layout.ts"
import { createBeeper } from "../screen/beep.js"

const FULL_PULL = 0.85 // seconds of holding for the hardest launch
const SIDES: ReadonlyArray<Side> = ["left", "right"]

export interface Pinball extends Part {
  readonly repaint: () => void
  /** True while a ball is moving, when every press belongs to the flippers. */
  readonly busy: () => boolean
  /** A finger went down on this half of the screen. */
  readonly press: (finger: number, side: Side) => void
  readonly lift: (finger: number) => void
  readonly flip: (side: Side) => void
  readonly launch: () => void
}

export const makePinball = (kit: Kit, world: World, options: {
  readonly tuning: () => Tuning
  readonly reachable: Reachable
  readonly report: Report
}): Pinball => {
  const { reachable, report, tuning } = options
  const model = buildPinball(kit)
  // the flippers and bumpers move, but each moves as one
  const loose = [
    ...SIDES.map((side) => model.flippers[side]!.group),
    ...model.bumpers.map(({ group }: (typeof model.bumpers)[number]) => group),
    ...model.kickers,
    model.plunger,
    model.ball
  ]
  for (const each of loose) fuse(each)
  fuse(model.object, loose)
  world.add(model.object)
  reachable.set(Target.Pinball(), { nodes: model.parts })
  reachable.set(Target.Plunger(), { nodes: model.parts, frame: [model.knob] })
  reachable.set(Target.LeavePinball(), { nodes: model.parts })
  for (const side of SIDES) reachable.set(Target.Flipper({ side }), { nodes: [model.flippers[side]!.blade] })

  const game = new Game()
  const beep = createBeeper()
  const fingers = new Map<number, Side | "plunger">()
  const taps: Record<Side, number> = { left: 0, right: 0 }
  const glow = new Map<string, number>()
  let keys: Scene["pinball"]["held"] = { left: false, right: false, plunger: false }
  let active = false
  let best = 0
  let pull = 0
  let counted = -1
  let carrier = 0

  const flash = (key: string, amount = 1) => glow.set(key, amount)
  const letGo = () => {
    if (pull > 0) game.launch(pull)
    pull = 0
  }

  const onEvent = (event: Event) => {
    switch (event.kind) {
      case "launched":
        return beep(180)
      case "flipped":
        return beep(95)
      case "bumped":
        flash(`bumper${event.index}`)
        return beep(520 + event.index * 110)
      case "kicked":
      case "slung":
        flash(`kicker${event.index}`)
        return beep(event.kind === "kicked" ? 330 : 270)
      case "lit":
        return beep(880)
      case "saved":
        return report(StageFact.AnnouncedOnScreen({ text: "Ball saved. Launch again" }))
      case "signal":
        carrier = 3
        for (const [i, note] of [660, 880, 1100, 1320].entries()) setTimeout(() => beep(note), i * 90)
        return report(StageFact.FoundSignal())
      case "lost":
        beep(120)
        return report(StageFact.AnnouncedOnScreen({
          text: `Ball lost. ${game.score} points, ${event.left} ${event.left === 1 ? "ball" : "balls"} left`
        }))
      case "over":
        beep(80)
        return report(StageFact.FinishedPinball({ score: event.score }))
    }
  }

  const drive = (dt: number) => {
    const wants = (side: Side) => keys[side] || taps[side] > 0 || [...fingers.values()].includes(side)
    for (const side of SIDES) {
      taps[side] = Math.max(0, taps[side] - dt)
      game.hold(side, wants(side))
    }
    const pulling = keys.plunger || [...fingers.values()].includes("plunger")
    if (pulling && game.phase !== "playing") pull = Math.min(1, pull + dt / FULL_PULL)
    else if (!pulling) letGo()
    for (const event of game.advance(dt, tuning().motion.pinball)) onEvent(event)
  }

  const isMoving = () =>
    game.phase === "playing" || pull > 0 || SIDES.some((side) => game.flippers[side].speed !== 0) ||
    [...glow.values()].some((amount) => amount > 0)
  let moved = false

  const paint = (still: boolean, now: number, dt: number) => {
    const { ball, flippers, lit, phase, score } = game
    model.ball.position.set(...onField([ball.x, ball.y - (phase === "playing" ? 0 : pull * 1.1)], BALL))
    model.plunger.position.z = onField([LANE.x, 0])[2] + pull * 1.1
    for (const side of SIDES) {
      const { angle } = flippers[side]
      model.flippers[side]!.group.rotation.y = side === "left" ? angle : Math.PI - angle
    }
    const cool = (key: string) => {
      const next = Math.max(0, (glow.get(key) ?? 0) - dt * 5)
      glow.set(key, next)
      return next
    }
    model.bumpers.forEach(({ glow: lamp, group }: (typeof model.bumpers)[number], i: number) => {
      const hit = cool(`bumper${i}`)
      group.scale.set(1 + hit * 0.07, 1 - hit * 0.1, 1 + hit * 0.07)
      const idle = active && !still ? 0.35 + 0.25 * Math.sin(now / 420 + i * 2.1) : 0.25
      lamp.emissiveIntensity = idle + hit * 3.2
    })
    model.kickers.forEach((mesh: (typeof model.kickers)[number], i: number) => mesh.scale.setY(1 + cool(`kicker${i}`) * 0.12))
    model.letters.forEach(({ material, wire }: (typeof model.letters)[number], i: number) => {
      const asked = active && !still && phase !== "over" && Math.sin(now / 260 - i * 0.9) > 0.55 ? 0.35 : 0.06
      material.emissiveIntensity = approach(material.emissiveIntensity, lit[i] === true || carrier > 0 ? 1.7 : asked, 14, dt)
      wire.visible = true
    })
    carrier = Math.max(0, carrier - dt)
    const blink = carrier > 0 && Math.floor(now / 110) % 2 === 0
    model.carrier.emissiveIntensity = blink ? 3.4 : game.signals > 0 ? 1.4 : 0.15
    model.pips.forEach((lamp: (typeof model.pips)[number], i: number) => {
      lamp.emissiveIntensity = i < game.left && phase !== "over" ? 1.5 : 0.1
    })
    const shown = phase === "over" || (score === 0 && !active) ? Math.max(best, score) : score
    if (shown !== counted) {
      counted = shown
      model.count(shown)
    }
  }

  return {
    repaint: () => {
      model.repaint()
      counted = -1
    },
    busy: () => active && game.phase === "playing",
    press: (finger, side) => {
      beep(0)
      fingers.set(finger, game.phase === "playing" ? side : "plunger")
    },
    lift: (finger) => void fingers.delete(finger),
    flip: (side) => {
      taps[side] = 0.18
    },
    launch: () => game.launch(0.45 + Math.random() * 0.35),
    show: (scene) => {
      keys = scene.pinball.held
      best = scene.pinball.best
      if (active && scene.shot !== "pinball") {
        fingers.clear()
        pull = 0
      }
      active = scene.shot === "pinball"
    },
    // the ball waits where it is while nobody is at the table
    frame: ({ castMoved, dt, now, still }) => {
      if (active) drive(dt)
      const moving = active && isMoving()
      if (moving || moved) castMoved() // once more after it stops, for where it stopped
      moved = moving
      paint(still, now, dt)
    }
  }
}

