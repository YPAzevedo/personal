import { type Box, type Layer, whole, within } from "#domain/Design"
import type { Path } from "./tree.ts"

const childrenOf = (layer: Layer) => layer._tag === "Group" ? layer.layers : []

/** Where a layer is on the label, however deep it is. `path` starts at the design's layers: `[2, "layers", 0]`. */
export const boxAt = (layers: ReadonlyArray<Layer>, path: Path, inside: Box = whole): Box | null => {
  const [index, , ...rest] = path
  const layer = layers[Number(index)]
  if (layer === undefined) return null
  const box = within(layer.at, inside)
  return rest.length === 0 ? box : boxAt(childrenOf(layer), rest, box)
}

/** The layer under a point, in percent of the label: the frontmost, and the deepest in it. */
export const layerAt = (layers: ReadonlyArray<Layer>, x: number, y: number, inside: Box = whole): Path | null => {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]!
    const box = within(layer.at, inside)
    const [left, top, width, height] = box
    if (x < left || y < top || x > left + width || y > top + height) continue
    const deeper = layerAt(childrenOf(layer), x, y, box)
    return deeper === null ? [i] : [i, "layers", ...deeper]
  }
  return null
}

/** Whether a drag moves a layer or stretches it from its lower right corner. */
export type Grip = "move" | "stretch"

const tidy = (value: number) => Math.round(value * 10) / 10

/** A layer's own box after a drag of `dx`, `dy` percent of the label. `inside` is its parent's box. */
export const dragged = (at: Box, grip: Grip, dx: number, dy: number, [, , width, height]: Box): Box => {
  const [x, y, w, h] = at
  const [right, down] = [(dx * 100) / width, (dy * 100) / height]
  return grip === "move"
    ? [tidy(x + right), tidy(y + down), w, h]
    : [x, y, tidy(Math.max(1, w + right)), tidy(Math.max(1, h + down))]
}
