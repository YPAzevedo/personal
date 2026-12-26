import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { IconName, type Box } from "#domain/Design"
import { ICON } from "../../stage/drawing/art/icons.js"
import type { Field, Fields } from "../fields.ts"
import { StudioMessage } from "../message.ts"
import type { Path, Tree } from "../tree.ts"

type H = Html.H<StudioMessage>
type Editor<K extends Field["kind"]> = (h: H, field: Extract<Field, { kind: K }>, value: Tree | undefined, path: Path) => View.Content<StudioMessage>

const changed = (path: Path, value: Tree) => StudioMessage.Changed({ path, value })
const PLACE = ["Left", "Top", "Width", "Height"]
/** What a click on a pixel makes of it. */
const NEXT: Readonly<Record<string, string>> = { ".": "o", o: "w", w: "." }

const row = (h: H, label: string, ...children: ReadonlyArray<View.Content<StudioMessage>>) =>
  h.label.class("field").children(h.span(label), ...children)

/**
 * A box to type in that only counts once you leave it or press Enter, for values that mean nothing half typed.
 * The browser keeps what is being typed; a new value from anywhere else brings a new box.
 */
export const typed = (h: H, value: string, label: string, done: (value: string) => StudioMessage, type: "text" | "number" = "text") =>
  h.input.key(`${label}: ${value}`).attrs({ type, value, "aria-label": label, title: label, spellcheck: "false", step: "0.5" })
    .on("change", ({ value }) => done(value))

const select = (h: H, options: ReadonlyArray<string>, value: string, pick: (value: string) => StudioMessage) =>
  h.select.value(value).on("change", ({ value }) => pick(value)).children(
    options.map((option) => h.option.key(option).attr("value", option).children(option))
  )

/** A picker for the colour, and its name for what a picker can't say: `accent`, or two more digits for how solid it is. */
const swatch = (h: H, value: string, label: string, path: Path, accent = true) =>
  h.span.class("swatch").children(
    h.input.attrs({ type: "color", "aria-label": `${label}, picker` })
      .value(value.startsWith("#") ? value.slice(0, 7) : "#888888")
      .on("input", ({ value: next }) => changed(path, next + (value.startsWith("#") ? value.slice(7) : ""))),
    typed(h, value, label, (next) => changed(path, next.trim())),
    accent && h.button.class(value === "accent" ? "chip on" : "chip").attrs({ type: "button", "aria-pressed": `${value === "accent"}` })
      .on("click", changed(path, value === "accent" ? "#ffffff" : "accent")).children("accent")
  )

const EDITORS: { readonly [K in Field["kind"]]: Editor<K> } = {
  text: (h, { hint, label }, value, path) =>
    row(h, label, h.input.attrs({ type: "text", title: hint }).value(String(value ?? ""))
      .on("input", ({ value }) => changed(path, value))),

  number: (h, { label, max, min, step }, value, path) =>
    row(
      h,
      label,
      h.span.class("slider").children(
        h.input.attrs({ type: "range", min: `${min}`, max: `${max}`, step: `${step}` }).value(`${value ?? 0}`)
          .on("input", ({ value }) => changed(path, Number(value))),
        h.output(`${value ?? 0}`)
      )
    ),

  choice: (h, { label, options }, value, path) =>
    row(h, label, select(h, options, String(value), (next) => changed(path, next))),

  color: (h, { accent, label }, value, path) =>
    h.div.class("field").children(h.span(label), swatch(h, String(value), label, path, accent)),

  colors: (h, { label }, value, path) => {
    const colors = (value ?? []) as ReadonlyArray<string>
    return h.div.class("field tall").children(
      h.span(label),
      h.div.class("stack").children(
        colors.map((color, i) =>
          h.div.key(`${i}`).class("line").children(
            swatch(h, color, `${label} ${i + 1}`, [...path, i]),
            colors.length > 1 && h.button.class("chip").attrs({ type: "button", "aria-label": `Remove colour ${i + 1}` })
              .on("click", StudioMessage.Removed({ path: [...path, i] })).children("×")
          )
        ),
        h.button.class("chip").attr("type", "button")
          .on("click", StudioMessage.Added({ path: [...path, colors.length], value: colors.at(-1) ?? "accent" }))
          .children("Add a colour")
      )
    )
  },

  box: (h, { label }, value, path) => {
    const box = value as unknown as Box
    return h.div.class("field").children(
      h.span(label),
      h.span.class("four").children(PLACE.map((side, i) =>
        typed(h, `${box[i]}`, side, (next) => changed([...path, i], Number(next) || 0), "number")
      ))
    )
  },

  art: (h, { label }, value, path) => {
    const drawn = Array.isArray(value)
    const rows = drawn ? value as ReadonlyArray<string> : []
    const start = (name: string) => name === "drawn" ? changed(path, [...ICON[value === "own" || drawn ? "star" : value as IconName]]) : changed(path, name)
    return h.div.class("field tall").children(
      h.span(label),
      h.div.class("stack").children(
        select(h, ["own", ...IconName.literals, "drawn"], drawn ? "drawn" : String(value), start),
        drawn && h.div.class("pixels").style({ gridTemplateColumns: `repeat(${rows[0]?.length ?? 1}, 1fr)` }).children(
          rows.flatMap((line, y) =>
            [...line].map((pixel, x) =>
              h.button.key(`${x},${y}`).class(`pixel ${pixel === "." ? "none" : pixel}`)
                .attrs({ type: "button", "aria-label": `Row ${y + 1}, column ${x + 1}, ${pixel === "o" ? "line" : pixel === "w" ? "fill" : "empty"}` })
                .on("click", changed([...path, y], line.slice(0, x) + (NEXT[pixel] ?? ".") + line.slice(x + 1)))
            )
          )
        )
      )
    )
  },

  optional: (h, { fields, initial, label }, value, path) => {
    const on = value !== null && value !== undefined
    return h.div.class("optional").children(
      row(h, label, h.input.attr("type", "checkbox").checked(on).on("change", ({ checked }) => changed(path, checked ? initial : null))),
      on && form(h, fields, value, path)
    )
  }
}

/** The editors for a value's fields. A field can have fields, and gets them from here too. */
export const form = (h: H, fields: Fields, value: Tree, path: Path): View.Content<StudioMessage> =>
  h.div.class("form").children(
    Object.entries(fields).map(([key, field]) =>
      h.div.key(key).children(
        (EDITORS[field.kind] as Editor<Field["kind"]>)(h, field, (value as Readonly<Record<string, Tree>>)[key], [...path, key])
      )
    )
  )
