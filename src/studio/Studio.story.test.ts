import { expect, test } from "bun:test"
import { Story } from "effect/ui/testing"
import { site } from "#site"
import { StudioMessage as Message } from "./message.ts"
import { LoadShelf, SaveShelf, StudioNoDeps } from "./Studio.ts"

const shelf = { cartridges: site.cartridges, designs: site.designs }
const start = () => Story.start(StudioNoDeps, {}).resolve(LoadShelf, Message.CompletedLoad({ shelf, owner: "Someone" }))
const layers = ["designs", site.cartridges[0]!.design, "layers"]

test("a slider dragged across is undone in one step, and redone", () => {
  const app = start()
  for (const color of ["#111111", "#222222", "#333333"]) app.send(Message.Changed({ path: ["cartridges", 0, "color"], value: color }))
  expect(app.model.past).toHaveLength(1)
  app.send(Message.PressedUndo())
  expect(app.model.shelf).toEqual(shelf)
  app.send(Message.PressedRedo())
  expect(app.model.shelf!.cartridges[0]!.color).toBe("#333333")
})

test("an edit that would break the shelf isn't made", () => {
  const app = start().send(Message.Changed({ path: ["cartridges", 0, "color"], value: "blue-ish" }))
  expect(app.model.shelf).toEqual(shelf)
  expect(app.model.note).not.toBe("")
})

test("a moved layer stays picked, and a removed one leaves its group picked", () => {
  const app = start().send(Message.PickedLayer({ layer: [0] })).send(Message.Moved({ path: [...layers, 0], step: 1 }))
  expect(app.model.layer).toEqual([1])
  app.send(Message.Removed({ path: [...layers, 1] }))
  expect(app.model.layer).toEqual([])
  expect(app.model.shelf!.designs[layers[1]!]!.layers).toHaveLength(site.designs[layers[1]!]!.layers.length - 1)
})

test("a copied cartridge gets a name of its own, and comes to the bench", () => {
  const app = start().send(Message.Copied({ path: ["cartridges", 0] }))
  const { cartridges } = app.model.shelf!
  expect(app.model.cartridge).toBe(1)
  expect(cartridges[1]!.id).toBe(`${cartridges[0]!.id}-2`)
})

test("a copied design leaves the others alone, and renaming one takes its cartridges along", () => {
  const app = start().send(Message.CopiedDesign()).send(Message.RenamedDesign({ name: "mine" }))
  const { cartridges, designs } = app.model.shelf!
  expect(cartridges[0]!.design).toBe("mine")
  expect(designs["mine"]).toEqual(site.designs[site.cartridges[0]!.design]!)
  app.send(Message.RemovedDesign())
  expect(app.model.shelf!.designs).toEqual(site.designs)
})

test("every cartridge but the last can go, and something is always on the bench", () => {
  const app = start()
  for (const _ of shelf.cartridges) {
    app.send(Message.Removed({ path: ["cartridges", 0] }))
    expect(app.model.shelf!.cartridges[app.model.cartridge]).toBeDefined()
  }
  expect(app.model.shelf!.cartridges).toHaveLength(1)
})

test("saving remembers what is on disk", () => {
  const app = start().send(Message.AddedCartridge()).send(Message.PressedSave())
  const saved = app.model.shelf!
  app.resolve(SaveShelf, Message.CompletedSave({ shelf: saved }))
  expect(app.model.saved).toEqual(saved)
})
