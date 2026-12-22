import { expect, test } from "bun:test"
import { type Loading, nextPhase, timingFor, type TimingRules } from "./Loading.ts"

const rules: TimingRules = {
  defaults: { off: 100, eject: 200, fly: 300, boot: 400, on: 500, camera: "stay" },
  overrides: { 0: { boot: 900 }, 3: { fly: 50 } }
}
const walk = (loading: Loading): ReadonlyArray<string> => {
  const phase = nextPhase(loading)
  return phase === null ? [loading.phase] : [loading.phase, ...walk({ ...loading, phase })]
}

test("overrides apply to the cartridge they name, and only what they name", () => {
  expect(timingFor(rules, 0, false)).toEqual({ ...rules.defaults, boot: 900 })
  expect(timingFor(rules, 1, false)).toEqual(rules.defaults)
  expect(timingFor(rules, 3, false).fly).toBe(50)
})

test("a boot time of 0 skips the boot screen", () => {
  const timing = { ...rules.defaults, boot: 0 }
  expect(walk({ id: "a", from: null, phase: "PoweringOff", timing })).toEqual(["PoweringOff", "Raising", "Seating", "PoweringOn"])
})

test("ejecting has nothing to raise, seat or boot", () => {
  expect(walk({ id: null, from: "a", phase: "PoweringOff", timing: rules.defaults })).toEqual(["PoweringOff", "PoweringOn"])
})
