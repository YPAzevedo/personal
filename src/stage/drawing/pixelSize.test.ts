import { expect, test } from "bun:test"
import { pixelSize } from "./pixelSize.ts"

test("pixels grow with the window, so a phone and a desktop show the same kind of picture", () => {
  expect(pixelSize({ w: 390, h: 760 }, "desk", 220)).toBe(2)
  expect(pixelSize({ w: 1280, h: 800 }, "desk", 220)).toBe(4)
  expect(pixelSize({ w: 1920, h: 1080 }, "desk", 220)).toBe(5)
})

test("close-ups with something to read get finer pixels, and none are less than one", () => {
  const iphone = { w: 390 * 3, h: 760 * 3 }
  expect(pixelSize(iphone, "desk", 220)).toBe(5)
  expect(pixelSize(iphone, "play", 220)).toBe(2)
  expect(pixelSize({ w: 1920, h: 1080 }, "play", 220)).toBe(2)
  expect(pixelSize({ w: 1280, h: 800 }, "pinball", 220)).toBe(2)
  expect(pixelSize({ w: 200, h: 100 }, "desk", 220)).toBe(1)
})
