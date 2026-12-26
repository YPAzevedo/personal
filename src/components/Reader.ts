import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { linkOf, Row } from "#domain/Cartridge"
import { Site } from "#site"

const ReaderMessage = UiSchema.TaggedEnum({ ClickedClose: {}, CancelledDialog: {}, ClosedDialog: {} })

export const ReaderEvents = UiSchema.TaggedEnum({ RequestedClose: {} })

const lineOf = <M>(h: Html.H<M>, row: Row) =>
  Row.match(row, {
    Paragraph: ({ text }) => h.p(text),
    Item: ({ description, title }) => h.p(h.strong(title), description !== "" && ` ${description}`),
    Fact: ({ label, value }) => {
      const link = linkOf(value)
      return h.p(h.strong(label), " ", link === null ? value : h.a.attr("href", link).children(value))
    }
  })

/** Everything on the cartridges as plain, selectable text. */
export const Reader = Html.component({
  name: "Reader",
  props: Schema.Struct({ open: Schema.Boolean, site: Site }),
  model: Schema.Null,
  message: ReaderMessage,
  events: ReaderEvents
}).make({
  init: () => null,
  update: ($, message) =>
    ReaderMessage.match(message, {
      ClickedClose: () => $.emit(ReaderEvents.RequestedClose()),
      CancelledDialog: () => $.emit(ReaderEvents.RequestedClose()),
      ClosedDialog: () => $.props.open ? $.emit(ReaderEvents.RequestedClose()) : $.model
    }),
  view: (h) => {
    const { open, site } = h.props
    const title = h.id("title")
    return h.dialog.class("reader").attr("aria-labelledby", title).modal(open)
      .on("cancel", ReaderMessage.CancelledDialog())
      .on("close", ReaderMessage.ClosedDialog())
      .children(
        h.div(
          h.div.class("top").children(
            h.h2.id(title).children(site.name),
            h.button.class("link").on("click", ReaderMessage.ClickedClose()).children("Close")
          ),
          h.p.class("role").children(site.role),
          site.cartridges.map((cartridge) =>
            h.section.key(cartridge.id).children(
              h.h3(cartridge.title),
              cartridge.rows.map((row) => lineOf(h, row))
            )
          )
        )
      )
  }
})
