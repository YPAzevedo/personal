import { describe, expect, test } from "bun:test"
import { type Event, Game } from "./Game.ts"
import { ARCH, BUMPERS, CENTRE, FIELD, PIVOTS } from "./layout.ts"

const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const FRAME = 1 / 60
const run = (game: Game, seconds: number, each: () => void = () => {}): ReadonlyArray<Event> => {
  const events: Array<Event> = []
  for (let t = 0; t < seconds; t += FRAME) {
    each()
    events.push(...game.advance(FRAME))
  }
  return events
}

describe("launching", () => {
  test("even the weakest launch leaves the lane", () => {
    const game = new Game(dice(3))
    game.launch(0)
    run(game, 1.2)
    expect(game.phase).toBe("playing")
    expect(game.ball.x).toBeLessThan(19.3)
  })

  test("nothing launches a ball that is already in play", () => {
    const game = new Game(dice(3))
    game.launch(1)
    run(game, 0.5)
    const { vy } = game.ball
    game.launch(1)
    expect(game.ball.vy).toBe(vy)
  })
})

test("a flipper throws a ball resting on it back up the table", () => {
  const game = new Game(dice(5))
  game.phase = "playing"
  Object.assign(game.ball, { x: PIVOTS.left[0] + 2.6, y: 4.2, vx: 0, vy: 0 })
  run(game, 0.05)
  game.hold("left", true)
  let top = 0
  run(game, 1, () => {
    top = Math.max(top, game.ball.y)
  })
  expect(top).toBeGreaterThan(15)
})

test("a bumper scores and pushes the ball away", () => {
  const game = new Game(dice(5))
  game.phase = "playing"
  const [x, y] = BUMPERS[2]!
  Object.assign(game.ball, { x, y: y + 4, vx: 0, vy: -20 })
  const events = run(game, 0.3)
  expect(events).toContainEqual({ kind: "bumped", index: 2 })
  expect(game.score).toBeGreaterThanOrEqual(100)
})

test("thirty games: the ball stays on the table, never sticks, and every game ends", () => {
  const random = dice(11)
  for (let i = 0; i < 30; i++) {
    const game = new Game(random)
    const held = { left: 0, right: 0 }
    let seconds = 0
    while (game.phase !== "over" && seconds < 600) {
      if (game.phase === "waiting") game.launch(random())
      for (const side of ["left", "right"] as const) {
        const { x, y } = game.ball
        const mine = side === "left" ? x < CENTRE : x >= CENTRE && x < 19
        if (mine && y < 4.9 && y > 1.8 && held[side] <= 0 && random() < 0.6) held[side] = 0.16
        held[side] -= FRAME
        game.hold(side, held[side] > 0)
      }
      game.advance(FRAME)
      const { x, y } = game.ball
      expect(x > -0.1 && x < FIELD.width + 0.1 && y > -3 && y < ARCH.y + ARCH.radius).toBe(true)
      seconds += FRAME
    }
    expect(game.phase).toBe("over")
  }
}, 30_000) // thirty whole games take a while on a busy machine
