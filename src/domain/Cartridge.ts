import { Schema } from "effect"
import { UiSchema } from "effect/ui"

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
  style: Schema.Literals(["pocket", "blackbox", "textlabel", "picture", "silver", "designer"]),
  color: Schema.String,
  icon: Schema.Literals(["person", "flag", "sword", "chest", "heart", "star", "joystick", "note"]),
  title: Schema.String,
  tag: Schema.String,
  rows: Schema.Array(Row)
})
export type Cartridge = typeof Cartridge.Type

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
