import { type Cartridge, channelOf, Row } from "#domain/Cartridge"
import type { Design } from "#domain/Design"
import { hexMix } from "./canvas.js"

/** A cartridge as the model and the screen want it: dressed, in capitals, with short lines and a channel. */
export const drawableOf = (cartridge: Cartridge, index: number, design: Design) => {
  let items = 0
  return {
    ...cartridge,
    cartridge,
    index,
    design,
    title: cartridge.title.toUpperCase().slice(0, 18),
    tag: cartridge.tag.toUpperCase().slice(0, 24),
    ch: channelOf(index),
    deep: hexMix(cartridge.color, "#0d0e14", 0.8),
    rows: cartridge.rows.map((row) =>
      Row.match(row, {
        Paragraph: ({ text }) => ({ t: "p" as const, text }),
        Fact: ({ label, value }) => ({ t: "kv" as const, k: label.toUpperCase().slice(0, 9), v: value }),
        Item: ({ description, title }) => ({ t: "item" as const, tag: `1-${++items}`, title, desc: description })
      })
    )
  }
}
export type Drawable = ReturnType<typeof drawableOf>
