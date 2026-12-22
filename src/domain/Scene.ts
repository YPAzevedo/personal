import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { LampColors } from "./Lamp.ts"

/** Where a cartridge belongs. The drawing decides how it gets there. */
export const Place = UiSchema.TaggedEnum({
  Boxed: {},
  Ringed: { index: Schema.Number },
  Held: {},
  Raised: {},
  Seated: {}
})
export type Place = typeof Place.Type

export const Program = UiSchema.TaggedEnum({
  Snow: {},
  Booting: { id: Schema.String },
  Showing: { id: Schema.String },
  /** What the pinball machine found: a station nobody tuned in to. */
  Broadcast: { best: Schema.Number }
})
export type Program = typeof Program.Type

/** Everything the 3D room shows, as data. Drawing the same scene twice changes nothing. */
export const Scene = Schema.Struct({
  shot: Schema.Literals(["desk", "browse", "lamp", "play", "pinball"]),
  places: Schema.Record(Schema.String, Place),
  ring: Schema.NullOr(Schema.Struct({ count: Schema.Number, front: Schema.Number, flipped: Schema.Boolean })),
  screen: Schema.Struct({ on: Schema.Boolean, program: Program }),
  slot: Schema.NullOr(Schema.String),
  paddle: Schema.Literals(["up", "still", "down"]),
  lamp: LampColors,
  recoloring: Schema.Boolean,
  pinball: Schema.Struct({
    held: Schema.Struct({ left: Schema.Boolean, right: Schema.Boolean, plunger: Schema.Boolean }),
    best: Schema.Number
  }),
  reading: Schema.Boolean,
  paused: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  usingKeys: Schema.Boolean,
  pace: Schema.Struct({
    raise: Schema.Number,
    seat: Schema.Number,
    eject: Schema.Number,
    power: Schema.Number
  })
})
export type Scene = typeof Scene.Type
