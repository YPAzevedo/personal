import { expect, test } from "bun:test"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { AppMessage, AppNoDeps, LoadPaused, LoadPinballBest, WaitForPhase } from "../App.ts"
import { sceneOf } from "../domain/Room.ts"
import { site } from "../site.ts"
import { actionsFor } from "./actions.ts"

const start = () =>
  Story.start(AppNoDeps, { site })
    .resolve(LoadPaused, AppMessage.CompletedLoadPaused({ paused: false }))
    .resolve(LoadPinballBest, AppMessage.CompletedLoadPinballBest({ best: 0 }))
    .send(AppMessage.StartedStage())
type App = ReturnType<typeof start>

const settle = (app: App) => {
  for (const { command } of app.pending) {
    if (command.name === HtmlCommand.Focus.name) app.resolve(HtmlCommand.Focus, { found: true })
  }
}
const act = (app: App, id: string) => {
  const action = actionsFor(site).find((each) => each.id === id)!
  for (const fact of action.facts(sceneOf(app.model, site))) {
    app.send(fact)
    settle(app)
  }
  while (app.model.mode._tag === "Loading") app.resolve(WaitForPhase, AppMessage.CompletedWaitForPhase())
  settle(app)
}

test("each place can be reached from any other", () => {
  const app = start()
  const shots = { box: "browse", lamp: "lamp", pinball: "pinball", desk: "desk" }
  for (const from of Object.keys(shots)) {
    for (const [id, shot] of Object.entries(shots)) {
      act(app, from)
      act(app, id)
      expect(sceneOf(app.model, site).shot as string).toBe(shot)
    }
  }
})

test("any cartridge plays, whatever was in the slot", () => {
  const app = start()
  for (const [i, { id }] of [...site.cartridges, ...[...site.cartridges].reverse()].entries()) {
    if (i % 3 === 0) act(app, "pinball")
    act(app, `play-${id}`)
    expect(app.model).toMatchObject({ slot: id, mode: { _tag: "Desk" } })
  }
  act(app, "eject")
  expect(app.model.slot).toBeNull()
})
