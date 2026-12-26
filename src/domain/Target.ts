import { Schema } from "effect"
import { UiSchema } from "effect/ui"

export const SwitchName = Schema.Literals(["open", "eject", "motion", "read"])
export type SwitchName = typeof SwitchName.Type

/** Everything in the room that can be pressed. */
export const Target = UiSchema.TaggedEnum({
  Box: {},
  PutBack: {},
  Cartridge: { id: Schema.String },
  TurnOver: {},
  Switch: { name: SwitchName },
  Screen: {},
  Lamp: {},
  Swatch: { part: Schema.Literals(["wax", "liquid"]), value: Schema.String },
  LeaveLamp: {},
  Pinball: {},
  Plunger: {},
  Flipper: { side: Schema.Literals(["left", "right"]) },
  LeavePinball: {}
})
export type Target = typeof Target.Type

export const keyOf = (target: Target): string =>
  Target.match(target, {
    Box: () => "box",
    PutBack: () => "put-back",
    Cartridge: ({ id }) => `cartridge-${id}`,
    TurnOver: () => "turn-over",
    Switch: ({ name }) => `switch-${name}`,
    Screen: () => "screen",
    Lamp: () => "lamp",
    Swatch: ({ part, value }) => `${part}-${value}`,
    LeaveLamp: () => "leave-lamp",
    Pinball: () => "pinball",
    Plunger: () => "plunger",
    Flipper: ({ side }) => `flipper-${side}`,
    LeavePinball: () => "leave-pinball"
  })
