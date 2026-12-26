import { expect, test } from "bun:test"
import { Schema } from "effect"
import { type Cartridge, Shelf, wordsOf } from "#domain/Cartridge"
import type { Layer } from "#domain/Design"
import { print } from "./print.ts"
import file from "./shelf.json"

const shelf = Schema.decodeUnknownSync(Shelf)(file)

test("the file is written as the studio writes it, so saving an unchanged shelf changes nothing", async () => {
  expect(await Bun.file(new URL("./shelf.json", import.meta.url)).text()).toBe(`${print(file)}\n`)
  expect(shelf as unknown).toEqual(file)
})

test("designs only use words a cartridge has", () => {
  const known = Object.keys(wordsOf(shelf.cartridges[0] as Cartridge, 0, "Someone"))
  const check = (layers: ReadonlyArray<Layer>): void =>
    layers.forEach((layer) => {
      if (layer._tag === "Group") check(layer.layers)
      if (layer._tag === "Text") for (const [, word] of layer.text.matchAll(/\{([^}]+)\}/g)) expect(known).toContain(word!)
    })
  Object.values(shelf.designs).forEach(({ layers }) => check(layers))
})

test("a shelf with a mistake in it doesn't open", () => {
  const [first] = shelf.cartridges
  const is = Schema.is(Shelf)
  expect(is(shelf)).toBe(true)
  expect(is({ ...shelf, cartridges: [] })).toBe(false)
  expect(is({ ...shelf, cartridges: [first, first] })).toBe(false)
  expect(is({ ...shelf, cartridges: [{ ...first, design: "nobody's" }] })).toBe(false)
  expect(is({ ...shelf, cartridges: [{ ...first, color: "accent" }] })).toBe(false)
})
