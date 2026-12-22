import { describe, expect, test } from "bun:test"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { AppMessage, AppNoDeps, FlipOnce, focusOn, LaunchBall, LoadPaused, LoadPinballBest, SavePaused, SavePinballBest, WaitForPhase } from "./App.ts"
import { pinsOf, ringOf, sceneOf } from "./domain/Room.ts"
import { Target } from "./domain/Target.ts"
import { site } from "./site.ts"

const start = () =>
  Story.start(AppNoDeps, { site })
    .resolve(LoadPaused, AppMessage.CompletedLoadPaused({ paused: false }))
    .resolve(LoadPinballBest, AppMessage.CompletedLoadPinballBest({ best: 1200 }))
    .send(AppMessage.StartedStage())
type App = ReturnType<typeof start>

/** Lets the keyboard move to wherever the app sent it. */
const settleFocus = (app: App) => {
  const moves = app.pending.filter(({ command }) => command.name === HtmlCommand.Focus.name)
  for (const _ of moves) app.resolve(HtmlCommand.Focus, { found: true })
}
const send = (app: App, message: typeof AppMessage.Type) => {
  app.send(message)
  settleFocus(app)
  return app
}
const tap = (app: App, target: Target) => send(app, AppMessage.TappedTarget({ target }))
const open = (app: App) => tap(app, Target.Box())
const play = (app: App, id: string) => tap(app, Target.Cartridge({ id })).keepPending(WaitForPhase)

/** Lets every phase pass, and returns the places the cartridge went through. */
const finish = (app: App, id: string) => {
  const places: Array<string> = []
  for (let step = 0; app.model.mode._tag === "Loading"; step++) {
    if (step > 9) throw new Error("the cartridge never arrived")
    places.push(sceneOf(app.model, site).places[id]!._tag)
    app.resolve(WaitForPhase, AppMessage.CompletedWaitForPhase())
  }
  settleFocus(app)
  return places
}

describe("the ring", () => {
  test("the box opens into a ring with the first cartridge in front", () => {
    const app = open(start())
    expect(sceneOf(app.model, site).ring).toMatchObject({ count: site.cartridges.length, front: 0 })
  })

  test("a tap beside the front cartridge turns the ring and plays nothing", () => {
    const app = send(open(start()), AppMessage.TappedBesideFront({ step: 1 }))
    expect(app.model.mode).toMatchObject({ _tag: "Browsing", front: 1 })
  })

  test("it stops at both ends", () => {
    const app = send(open(start()), AppMessage.PressedLeft())
    expect(app.model.mode).toMatchObject({ front: 0 })
    for (const _ of site.cartridges) send(app, AppMessage.PressedRight())
    expect(app.model.mode).toMatchObject({ front: site.cartridges.length - 1 })
  })

  test("turning the ring turns a flipped cartridge back to its front", () => {
    const app = send(open(start()), AppMessage.FlickedFront())
    expect(app.model.mode).toMatchObject({ flipped: true })
    send(app, AppMessage.TurnedRing({ front: 2 }))
    expect(app.model.mode).toMatchObject({ front: 2, flipped: false })
  })
})

describe("playing a cartridge", () => {
  test("goes up, into the slot, then onto the screen", () => {
    const app = play(open(start()), "about")
    expect(finish(app, "about").filter((place, i, all) => place !== all[i - 1])).toEqual(["Held", "Raised", "Seated"])
    expect(sceneOf(app.model, site).screen).toMatchObject({ on: true, program: { _tag: "Showing", id: "about" } })
  })

  test("swapping puts the old one back and leaves it out of the ring until then", () => {
    const app = play(open(start()), "about")
    finish(app, "about")
    open(app)
    expect(ringOf(app.model, site).map(({ id }) => id)).not.toContain("about")
    play(app, "projects")
    expect(sceneOf(app.model, site).places.about?._tag).toBe("Boxed")
    finish(app, "projects")
    expect(app.model.slot).toBe("projects")
  })

  test("nothing interrupts a cartridge on its way in", () => {
    const app = play(open(start()), "about")
    const before = app.model.mode
    send(tap(app, Target.Lamp()), AppMessage.TappedNothing())
    expect(app.model.mode).toEqual(before)
  })
})

test("every pin has its own label in each mode", () => {
  for (const app of [start(), open(start()), tap(start(), Target.Lamp())]) {
    const labels = pinsOf(app.model, site).map(({ label }) => label)
    expect(labels.every((label) => label !== "")).toBe(true)
    expect(new Set(labels).size).toBe(labels.length)
  }
})

test("choosing a swatch recolours only that part of the lamp", () => {
  const app = tap(start(), Target.Lamp())
  const { liquid } = app.model.lamp
  tap(app, Target.Swatch({ part: "wax", value: "#ff4fa0" }))
  expect(app.model.lamp).toEqual({ wax: "#ff4fa0", liquid })
})

test("the motion switch saves what it sets", () => {
  const app = tap(start(), Target.Switch({ name: "motion" }))
  expect(app.model.paused).toBe(true)
  app.expectExact(SavePaused.make({ paused: true }))
})

test("the outline is only for people using keys", () => {
  const app = open(start())
  expect(app.model.usingKeys).toBe(false)
  expect(app.subscriptions).not.toBeEmpty() // reading them throws when two share a key
  send(app, AppMessage.UsedKeys())
  expect(app.model.usingKeys).toBe(true)
})

test("the keyboard follows: into the ring, along it, and back to the box", () => {
  const steps = [
    [AppMessage.TappedTarget({ target: Target.Box() }), Target.Cartridge({ id: "about" })],
    [AppMessage.PressedRight(), Target.Cartridge({ id: "projects" })],
    [AppMessage.PressedEscape(), Target.Box()]
  ] as const
  const app = start()
  for (const [message, target] of steps) {
    app.send(message).expectExact(HtmlCommand.Focus)
    // keyed refs are made anew each time, so compare them as plain data
    expect(JSON.stringify(app.pending[0]?.command.args)).toBe(JSON.stringify(focusOn(target).args))
    settleFocus(app)
  }
})

describe("the pinball machine", () => {
  const sit = () => tap(start(), Target.Pinball())

  test("arrows hold the flippers, and only the key that comes up lets go", () => {
    const app = sit()
    send(send(app, AppMessage.PressedLeft()), AppMessage.PressedRight())
    expect(app.model.held).toEqual({ left: true, right: true, plunger: false })
    send(app, AppMessage.ReleasedKey({ key: "ArrowLeft" }))
    expect(sceneOf(app.model, site).pinball.held).toEqual({ left: false, right: true, plunger: false })
  })

  test("leaving lets go of everything", () => {
    const app = send(sit(), AppMessage.PressedDown())
    expect(app.model.held.plunger).toBe(true)
    send(app, AppMessage.PressedEscape())
    expect(app.model.mode._tag).toBe("Desk")
    expect(app.model.held.plunger).toBe(false)
  })

  test("a better score is kept, a worse one isn't", () => {
    const app = sit().send(AppMessage.FinishedPinball({ score: 900 }))
    expect(app.model.pinballBest).toBe(1200)
    app.send(AppMessage.FinishedPinball({ score: 4500 })).expectExact(SavePinballBest.make({ score: 4500 }))
    expect(app.model.pinballBest).toBe(4500)
  })

  test("a found signal takes over the empty TV, but not a cartridge", () => {
    const app = send(sit(), AppMessage.FoundSignal())
    expect(sceneOf(app.model, site).screen.program).toMatchObject({ _tag: "Broadcast", best: 1200 })
    send(app, AppMessage.PressedEscape())
    play(open(app), "about")
    finish(app, "about")
    expect(sceneOf(app.model, site).screen.program).toMatchObject({ _tag: "Showing", id: "about" })
  })

  test("its buttons work with a single press", () => {
    const app = sit().send(AppMessage.ClickedTarget({ target: Target.Plunger() }))
    app.expectExact(LaunchBall)
    const other = sit().send(AppMessage.ClickedTarget({ target: Target.Flipper({ side: "left" }) }))
    other.expectExact(FlipOnce.make({ side: "left" }))
  })
})
