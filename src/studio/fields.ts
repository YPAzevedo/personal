import type { Cartridge, Row } from "#domain/Cartridge"
import { type Design, FontName, IconName, type Layer, SceneName, ShellName, whole } from "#domain/Design"

/** How a value is edited. */
export type Field =
  | { readonly kind: "text"; readonly label: string; readonly hint?: string }
  | { readonly kind: "number"; readonly label: string; readonly min: number; readonly max: number; readonly step: number }
  | { readonly kind: "choice"; readonly label: string; readonly options: ReadonlyArray<string> }
  /** `accent`: whether it may follow the accent of the cartridge. */
  | { readonly kind: "color"; readonly label: string; readonly accent: boolean }
  | { readonly kind: "colors"; readonly label: string }
  | { readonly kind: "box"; readonly label: string }
  | { readonly kind: "art"; readonly label: string }
  /** Something with fields of its own, that can also be left out. */
  | { readonly kind: "optional"; readonly label: string; readonly fields: Fields; readonly initial: Readonly<Record<string, string | number>> }
export type Fields = Readonly<Record<string, Field>>

/** A field for every part of `T` that isn't edited somewhere else. Leave one out and it doesn't compile. */
type FieldsOf<T, Elsewhere extends string = never> = { readonly [K in Exclude<keyof T, "_tag" | Elsewhere>]-?: Field }

const text = (label: string, hint?: string): Field => ({ kind: "text", label, ...(hint === undefined ? {} : { hint }) })
const number = (label: string, max: number, step = 1, min = 0): Field => ({ kind: "number", label, min, max, step })
const choice = (label: string, options: ReadonlyArray<string>): Field => ({ kind: "choice", label, options })
const color = (label: string, accent = true): Field => ({ kind: "color", label, accent })

const thickness = number("Thickness", 10, 0.1)
const round = number("Roundness", 100)
const common = { name: text("Name"), at: { kind: "box", label: "Place" }, turn: number("Turn", 180, 1, -180) } as const

export const layerFields: { readonly [Tag in Layer["_tag"]]: FieldsOf<Extract<Layer, { _tag: Tag }>, "layers"> } = {
  Group: common,
  Fill: { ...common, colors: { kind: "colors", label: "Colours" }, angle: number("Blend angle", 360), round },
  Stripes: {
    ...common,
    colors: { kind: "colors", label: "Colours" },
    direction: choice("Direction", ["across", "down"]),
    count: number("Stripes", 120, 1, 1),
    gap: number("Gap", 95)
  },
  Frame: { ...common, color: color("Colour"), thickness, round },
  Text: {
    ...common,
    text: text("Words", "{title} {tag} {owner} {maker} {channel} {line 1}"),
    font: choice("Font", FontName.literals),
    color: color("Colour"),
    align: choice("Align", ["left", "center", "right"]),
    letters: choice("Letters", ["typed", "upper", "lower"]),
    outline: { kind: "optional", label: "Outline", fields: { color: color("Colour"), thickness }, initial: { color: "#111114", thickness: 2 } }
  },
  Picture: { ...common, scene: choice("Picture", ["own", ...SceneName.literals]) },
  Sprite: { ...common, art: { kind: "art", label: "Drawing" }, line: color("Line"), fill: color("Fill") }
}

export const rowFields: { readonly [Tag in Row["_tag"]]: FieldsOf<Extract<Row, { _tag: Tag }>> } = {
  Paragraph: { text: text("Words") },
  Fact: { label: text("Label"), value: text("Value") },
  Item: { title: text("Title"), description: text("Description") }
}

export const cartridgeFields = (designs: ReadonlyArray<string>): FieldsOf<Cartridge, "id" | "rows"> => ({
  title: text("Title"),
  tag: text("Tagline"),
  color: color("Accent", false),
  design: choice("Design", designs),
  picture: choice("Picture", SceneName.literals),
  icon: choice("Icon", IconName.literals),
  kind: choice("On the TV", ["page", "game"])
})

export const designFields: FieldsOf<Design, "layers"> = { shell: choice("Plastic", ShellName.literals) }

/** What each kind of layer is when it is added. */
const at = [20, 30, 60, 40] as const
export const newLayer: { readonly [Tag in Layer["_tag"]]: Extract<Layer, { _tag: Tag }> } = {
  Text: { _tag: "Text", name: "Words", at: [10, 40, 80, 14], text: "{title}", font: "poster", color: "#ffffff", align: "left", letters: "upper", outline: null },
  Fill: { _tag: "Fill", name: "Colour", at, colors: ["accent"], angle: 0, round: 0 },
  Picture: { _tag: "Picture", name: "Picture", at, scene: "own" },
  Sprite: { _tag: "Sprite", name: "Sprite", at: [40, 40, 20, 20], art: "own", line: "#111114", fill: "#ffffff" },
  Stripes: { _tag: "Stripes", name: "Stripes", at, colors: ["accent", "#ffffff"], direction: "down", count: 6, gap: 0 },
  Frame: { _tag: "Frame", name: "Frame", at: [2, 3, 96, 94], color: "#ffffff", thickness: 1, round: 0 },
  Group: { _tag: "Group", name: "Group", at, layers: [] }
}

export const newRow: { readonly [Tag in Row["_tag"]]: Extract<Row, { _tag: Tag }> } = {
  Fact: { _tag: "Fact", label: "Label", value: "Value" },
  Item: { _tag: "Item", title: "Title", description: "What it is" },
  Paragraph: { _tag: "Paragraph", text: "A few words." }
}

export const newCartridge = (id: string, design: string): Cartridge => ({
  id,
  kind: "page",
  title: "New game",
  tag: "What it's about",
  color: "#4fb8f5",
  icon: "star",
  picture: "space",
  design,
  rows: [newRow.Paragraph]
})

export const newDesign: Design = {
  shell: "black",
  layers: [
    { ...newLayer.Fill, name: "Paper", at: whole, colors: ["#16161a"] },
    { ...newLayer.Picture, at: [4, 24, 92, 70] },
    { ...newLayer.Text, name: "Title", at: [5, 5, 90, 15], color: "accent" }
  ]
}
