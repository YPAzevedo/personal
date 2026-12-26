import { Schema } from "effect"

/** How long each part of putting a cartridge in takes, in milliseconds. */
export const Timing = Schema.Struct({
  off: Schema.Number,
  eject: Schema.Number,
  fly: Schema.Number,
  boot: Schema.Number,
  on: Schema.Number,
  camera: Schema.Literals(["wide", "stay"])
})
export type Timing = typeof Timing.Type

export const Phase = Schema.Literals(["PoweringOff", "Raising", "Seating", "Booting", "PoweringOn"])
export type Phase = typeof Phase.Type

/** A cartridge on its way in (`id`), out (`from`), or both when swapping. */
export const Loading = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  from: Schema.NullOr(Schema.String),
  phase: Phase,
  timing: Timing
})
export type Loading = typeof Loading.Type

const instant: Timing = { off: 0, eject: 0, fly: 0, boot: 0, on: 140, camera: "stay" }

export interface TimingRules {
  readonly defaults: Timing
  readonly overrides: Readonly<Record<string, Partial<Timing>>>
}

/** The timing of the nth cartridge played, or nothing but a quick fade when less motion is wanted. */
export const timingFor = (rules: TimingRules, nth: number, reducedMotion: boolean): Timing =>
  reducedMotion ? instant : { ...rules.defaults, ...rules.overrides[String(nth)] }

export const durationOf = ({ from, phase, timing }: Loading): number => {
  switch (phase) {
    case "PoweringOff":
      return Math.max(timing.off, from === null ? 0 : timing.eject * 0.5)
    case "Raising":
      return timing.fly * 0.7
    case "Seating":
      return timing.fly * 0.3 + 40
    case "Booting":
      return timing.boot
    case "PoweringOn":
      return timing.on
  }
}

const order: ReadonlyArray<Phase> = ["PoweringOff", "Raising", "Seating", "Booting", "PoweringOn"]

const skipped = (loading: Loading, phase: Phase): boolean =>
  ((phase === "Raising" || phase === "Seating") && loading.id === null) ||
  (phase === "Booting" && (loading.id === null || loading.timing.boot === 0)) ||
  (phase === "PoweringOn" && loading.id !== null && loading.timing.boot > 0)

/** The phase after this one, or `null` when the cartridge is ready. */
export const nextPhase = (loading: Loading): Phase | null =>
  order.slice(order.indexOf(loading.phase) + 1).find((phase) => !skipped(loading, phase)) ?? null

/** True once the cartridge that is on its way in sits in the slot. */
export const isSeated = ({ phase }: Loading): boolean => phase === "Booting" || phase === "PoweringOn"
