import { Schema } from "effect"

/** Left, top, width and height, as percentages of whatever holds it. */
export const Box = Schema.Tuple([Schema.Number, Schema.Number, Schema.Number, Schema.Number])
export type Box = typeof Box.Type
export const whole: Box = [0, 0, 100, 100]

export const Hex = Schema.String.check(Schema.isPattern(/^#[0-9a-fA-F]{6}$/))

/** `#rrggbb`, `#rrggbbaa`, or `accent`: the colour of whichever cartridge wears the design. */
export const Color = Schema.String.check(Schema.isPattern(/^(accent|#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?)$/))

export const IconName = Schema.Literals(["person", "flag", "sword", "chest", "heart", "star", "joystick", "note"])
export type IconName = typeof IconName.Type
export const SceneName = Schema.Literals(["overworld", "dungeon", "castle", "treasure", "signal", "space"])
export type SceneName = typeof SceneName.Type
export const FontName = Schema.Literals(["poster", "poster light", "poster italic", "poster light italic", "arcade", "rounded", "plain", "typewriter"])
export type FontName = typeof FontName.Type

const layer = <Tag extends string, Fields extends Schema.Struct.Fields>(tag: Tag, fields: Fields) =>
  Schema.TaggedStruct(tag, {
    name: Schema.String,
    at: Box,
    /** Degrees, clockwise. */
    turn: Schema.optionalKey(Schema.Number),
    ...fields
  })

/** One colour, or several that blend from one side to the other. Round 0 is a rectangle and 100 an ellipse. */
export const Fill = layer("Fill", { colors: Schema.Array(Color), angle: Schema.Number, round: Schema.Number })
export const Stripes = layer("Stripes", {
  colors: Schema.Array(Color),
  direction: Schema.Literals(["across", "down"]),
  /** How many stripes there are. The colours repeat. */
  count: Schema.Number,
  /** How much of each stripe is left empty, in percent. */
  gap: Schema.Number
})
/** Thickness, here and in Text, is a percentage of the label's width. */
export const Frame = layer("Frame", { color: Color, thickness: Schema.Number, round: Schema.Number })
/** As large as its box allows. `{title}` and the other names in `words` are filled in from the cartridge. */
export const Text = layer("Text", {
  text: Schema.String,
  font: FontName,
  color: Color,
  align: Schema.Literals(["left", "center", "right"]),
  letters: Schema.Literals(["typed", "upper", "lower"]),
  outline: Schema.NullOr(Schema.Struct({ color: Color, thickness: Schema.Number }))
})
/** Painted art. `own` is the cartridge's own picture. */
export const Picture = layer("Picture", { scene: Schema.Union([Schema.Literal("own"), SceneName]) })
/** Pixel art: the cartridge's `own` icon, another one, or rows drawn by hand with `o` for line, `w` for fill and `.` for nothing. */
export const Sprite = layer("Sprite", {
  art: Schema.Union([Schema.Literal("own"), IconName, Schema.Array(Schema.String)]),
  line: Color,
  fill: Color
})
/** A layer made of layers. They are placed inside it exactly as it is placed inside its own parent. */
export interface Group {
  readonly _tag: "Group"
  readonly name: string
  readonly at: Box
  readonly turn?: number
  readonly layers: ReadonlyArray<Layer>
}
export const Group = layer("Group", {
  layers: Schema.Array(Schema.suspend((): Schema.Codec<Layer> => Layer))
})

export type Layer =
  | typeof Fill.Type
  | typeof Stripes.Type
  | typeof Frame.Type
  | typeof Text.Type
  | typeof Picture.Type
  | typeof Sprite.Type
  | Group
export const Layer: Schema.Codec<Layer> = Schema.Union([Fill, Stripes, Frame, Text, Picture, Sprite, Group])

export const ShellName = Schema.Literals(["pocket", "grey", "black"])
export type ShellName = typeof ShellName.Type

/** What a cartridge wears: its plastic, and the layers of its label from back to front. */
export const Design = Schema.Struct({ shell: ShellName, layers: Schema.Array(Layer) })
export type Design = typeof Design.Type

/** The box a layer takes up in its parent's parent. Boxes nest, so this works at any depth. */
export const within = ([x, y, w, h]: Box, [left, top, width, height]: Box): Box => [
  left + (x * width) / 100,
  top + (y * height) / 100,
  (w * width) / 100,
  (h * height) / 100
]
