import { expect, test } from "bun:test"
import { Sharpness } from "./Sharpness.ts"

const run = (sharpness: Sharpness, costOf: (ratio: number) => number, frames = 1000) => {
  for (let i = 0; i < frames; i++) sharpness.measure(costOf(sharpness.ratio))
}

test("a fast device stays sharp", () => {
  const sharpness = new Sharpness(1.75)
  run(sharpness, () => 16.7)
  expect(sharpness.sharp).toBe(true)
})

test("a device that can't keep up draws fewer pixels until it can", () => {
  const sharpness = new Sharpness(1.75)
  run(sharpness, (ratio) => 12 * ratio * ratio)
  expect(sharpness.ratio).toBeLessThan(1.4)
  expect(12 * sharpness.ratio ** 2).toBeLessThan(1000 / 45)
})

test("a phone held to 30 frames a second gets its sharpness back", () => {
  const sharpness = new Sharpness(1.75)
  run(sharpness, () => 33.3)
  expect(sharpness.sharp).toBe(true)
})

test("coming back to the tab isn't mistaken for a slow device", () => {
  const sharpness = new Sharpness(1.75)
  run(sharpness, () => 4000)
  expect(sharpness.sharp).toBe(true)
})
