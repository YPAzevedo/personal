import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Design, Hex, IconName, SceneName } from "./Design.ts"

/** One entry on a cartridge's page. */
export const Row = UiSchema.TaggedEnum({
  Paragraph: { text: Schema.String },
  Fact: { label: Schema.String, value: Schema.String },
  Item: { title: Schema.String, description: Schema.String }
})
export type Row = typeof Row.Type

export const Cartridge = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["page", "game"]),
  title: Schema.String,
  tag: Schema.String,
  /** Its accent, wherever a design asks for one. */
  color: Hex,
  icon: IconName,
  picture: SceneName,
  /** The name of a design on the same shelf. */
  design: Schema.String,
  rows: Schema.Array(Row)
})
export type Cartridge = typeof Cartridge.Type

/** Every cartridge there is, and the designs they share. This is what the studio edits. */
export const Shelf = Schema.Struct({
  /** The first `BOX_HOLDS` are in the box on the desk. The others wait here. */
  cartridges: Schema.Array(Cartridge),
  designs: Schema.Record(Schema.String, Design)
}).check(
  Schema.makeFilter(({ cartridges, designs }) =>
    cartridges.length === 0
      ? "a shelf needs a cartridge"
      : new Set(cartridges.map(({ id }) => id)).size < cartridges.length
      ? "two cartridges have the same id"
      : cartridges.every(({ design }) => design in designs) || "a cartridge wears a design that isn't here"
  )
)
export type Shelf = typeof Shelf.Type

export const BOX_HOLDS = 6

/** What a design can say about whichever cartridge wears it, as `{title}` and so on. */
export const wordsOf = ({ rows, tag, title }: Cartridge, index: number, owner: string): Readonly<Record<string, string>> => {
  const lines = rows.map((row) =>
    Row.match(row, { Paragraph: ({ text }) => text, Fact: ({ label }) => label, Item: ({ title }) => title })
      .replace(/^\[|\]$/g, "")
  )
  return {
    title,
    tag,
    channel: channelOf(index),
    owner,
    maker: owner.split(" ")[0] ?? owner,
    "line 1": lines[0] ?? "",
    "line 2": lines[1] ?? "",
    "line 3": lines[2] ?? ""
  }
}

const EMAIL = /^[^\s@[\]]+@[^\s@[\]]+\.[^\s@[\]]+$/
const DOMAIN = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/

/** Where a value points, when it is an email or a web address. */
export const linkOf = (value: string): string | null =>
  EMAIL.test(value)
    ? `mailto:${value}`
    : /^https?:\/\/\S+$/i.test(value)
    ? value
    : DOMAIN.test(value)
    ? `https://${value}`
    : null

export const channelOf = (index: number) => String(index + 1).padStart(2, "0")
