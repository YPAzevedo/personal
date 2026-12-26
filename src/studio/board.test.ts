import { expect, test } from "bun:test"
import type { Layer } from "#domain/Design"
import { boxAt, dragged, layerAt } from "./board.ts"

const fill = (name: string, at: Layer["at"]): Layer => ({ _tag: "Fill", name, at, colors: ["accent"], angle: 0, round: 0 })
const layers: ReadonlyArray<Layer> = [
  fill("back", [0, 0, 100, 100]),
  { _tag: "Group", name: "outer", at: [50, 50, 50, 50], layers: [
    { _tag: "Group", name: "inner", at: [50, 50, 50, 50], layers: [fill("dot", [50, 50, 50, 50])] }
  ] }
]
const dot = [1, "layers", 0, "layers", 0]

test("boxes nest: half of a half of a half", () => {
  expect(boxAt(layers, dot)).toEqual([87.5, 87.5, 12.5, 12.5])
  expect(boxAt(layers, [9])).toBeNull()
})

test("a point finds the frontmost and deepest layer", () => {
  expect(layerAt(layers, 95, 95)).toEqual(dot)
  expect(layerAt(layers, 60, 60)).toEqual([1])
  expect(layerAt(layers, 10, 10)).toEqual([0])
})

test("a drag follows the pointer however deep the layer is", () => {
  const inside = boxAt(layers, [1, "layers", 0])!
  const at = dragged([50, 50, 50, 50], "move", -5, 0, inside)
  expect(boxAt([{ ...layers[1]!, layers: [{ _tag: "Group", name: "inner", at: [50, 50, 50, 50], layers: [fill("dot", at)] }] } as Layer], [0, "layers", 0, "layers", 0])![0]).toBeCloseTo(82.5)
  expect(dragged([0, 0, 10, 10], "stretch", -50, -50, [0, 0, 100, 100])).toEqual([0, 0, 1, 1])
})
