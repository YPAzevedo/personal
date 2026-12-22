import { Array as Arr, Option, Schema } from "effect"

export const LampColors = Schema.Struct({ wax: Schema.String, liquid: Schema.String })
export type LampColors = typeof LampColors.Type
export type LampPart = keyof LampColors

/** What each part of the lamp can be: a name to say, and a value to paint with. */
export const palette = {
  wax: [
    { name: "Sun yellow", value: "#ffd21f" },
    { name: "Tangerine", value: "#ff7a1a" },
    { name: "Lava red", value: "#ff2e2e" },
    { name: "Hot pink", value: "#ff4fa3" },
    { name: "Violet", value: "#9b5cff" },
    { name: "Ice blue", value: "#3fb8ff" },
    { name: "Lime", value: "#8cff3a" },
    { name: "Pearl", value: "#f2efe6" }
  ],
  liquid: [
    { name: "Clear", value: "clear" },
    { name: "Blue", value: "#1c49c9" },
    { name: "Purple", value: "#5a1d8a" },
    { name: "Red", value: "#9e1022" },
    { name: "Teal", value: "#0e6f6a" },
    { name: "Amber", value: "#c77a0a" }
  ]
} as const satisfies Record<LampPart, ReadonlyArray<{ readonly name: string; readonly value: string }>>

const swatches = (part: LampPart): ReadonlyArray<{ readonly name: string; readonly value: string }> => palette[part]

export const nameOf = (part: LampPart, value: string): string =>
  Arr.findFirst(swatches(part), (swatch) => swatch.value === value).pipe(
    Option.match({ onNone: () => "Custom", onSome: (swatch) => swatch.name })
  )

/** The colour `step` places along, wrapping at both ends. */
export const neighbour = (part: LampPart, value: string, step: number): string => {
  const list = swatches(part)
  const index = list.findIndex((swatch) => swatch.value === value)
  return list[(index + step + list.length) % list.length]?.value ?? value
}
