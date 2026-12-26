import { expect, test } from "bun:test"
import { tuning } from "#site"
import { asCode, knobIds, knobs, turned, valueOf, withChange } from "./knobs.ts"

test("every knob can reach the value it starts from", () => {
  for (const id of knobIds) {
    const knob = knobs[id]
    const value = valueOf(tuning, id)
    if (knob.kind === "toggle") expect(value).toBeBoolean()
    else {
      expect(value).toBeGreaterThanOrEqual(knob.min)
      expect(value).toBeLessThanOrEqual(knob.max)
      const steps = ((value as number) - knob.min) / knob.step
      expect(steps).toBeCloseTo(Math.round(steps), 6)
    }
  }
})

test("turning a knob changes that value alone, and never site.ts", () => {
  const before = structuredClone(tuning)
  const next = turned(tuning, withChange(tuning, {}, "lights.moon", 2))
  expect(next).toEqual({ ...tuning, lights: { ...tuning.lights, moon: 2 } })
  expect(tuning).toEqual(before)
})

test("a knob turned back is no longer a change", () => {
  const changes = withChange(tuning, {}, "motion.wax", 3)
  expect(withChange(tuning, changes, "motion.wax", tuning.motion.wax)).toEqual({})
})

test("changes saved for a knob that is gone, or of another type, are ignored", () => {
  expect(turned(tuning, { "lights.sun": 3, "picture.pixels": 1 })).toEqual(tuning)
})

test("the copied code is the whole tuning", () => {
  const next = turned(tuning, { "picture.dither": 0.2 })
  const literal = asCode(next).replace("export const tuning: Tuning =", "return")
  expect(new Function(literal)()).toEqual(next)
})
