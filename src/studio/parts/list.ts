import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { StudioMessage } from "../message.ts"
import type { Path } from "../tree.ts"

type H = Html.H<StudioMessage>
type Body = View.Content<StudioMessage>

export interface Entry {
  readonly title: string
  readonly note?: string
  readonly color?: string
  /** What a click on the title does. Without one, the entry is always open. */
  readonly pick?: { readonly message: StudioMessage; readonly picked: boolean }
  /** What is in it: a form, or another list. */
  readonly body?: Body
}

const tool = (h: H, sign: string, label: string, message: StudioMessage, enabled = true) =>
  h.button.class("tool").attrs({ type: "button", "aria-label": label, title: label, disabled: enabled ? undefined : "" })
    .on("click", message).children(sign)

/**
 * Things in an order that can be rearranged: cartridges, rows and layers. A group's layers are a list
 * inside an entry of a list, so this draws the whole tree by drawing itself.
 */
export const list = (h: H, path: Path, entries: ReadonlyArray<Entry>, options: { readonly frontFirst?: boolean } = {}): View.Content<StudioMessage> => {
  const { frontFirst = false } = options
  const rows = entries.map(({ body, color, note, pick, title }, i) => {
    const at = [...path, i]
    const up = frontFirst ? 1 : -1
    const can = (step: number) => entries[i + step] !== undefined
    const name = [
      color !== undefined && h.i.class("dot").style({ background: color }),
      h.span(title),
      note !== undefined && h.small(note)
    ]
    return h.li.key(`${i}`).children(
      h.div.class(pick?.picked === true ? "entry picked" : "entry").children(
        pick === undefined
          ? h.div.class("name").children(name)
          : h.button.class("name").attrs({ type: "button", "aria-pressed": `${pick.picked}` }).on("click", pick.message).children(name),
        h.span.class("tools").children(
          tool(h, "↑", `Move ${title} up`, StudioMessage.Moved({ path: at, step: up }), can(up)),
          tool(h, "↓", `Move ${title} down`, StudioMessage.Moved({ path: at, step: -up }), can(-up)),
          tool(h, "⧉", `Copy ${title}`, StudioMessage.Copied({ path: at })),
          tool(h, "×", `Remove ${title}`, StudioMessage.Removed({ path: at }))
        )
      ),
      body
    )
  })
  return h.ol.class("list").children(frontFirst ? rows.toReversed() : rows)
}

/** Buttons that add one of each kind of thing at the end of a list. */
export const adder = (h: H, path: Path, end: number, kinds: Readonly<Record<string, Parameters<typeof StudioMessage.Added>[0]["value"]>>) =>
  h.div.class("adder").children(
    Object.entries(kinds).map(([kind, value]) =>
      h.button.key(kind).class("chip").attr("type", "button")
        .on("click", StudioMessage.Added({ path: [...path, end], value })).children(`+ ${kind}`)
    )
  )
