import type { Tuning } from "#domain/Tuning"

type Group = keyof Tuning
/** A knob is named after the value it turns, such as `lights.moon`. */
export type KnobId = { [G in Group]: `${G}.${Extract<keyof Tuning[G], string>}` }[Group]

export type Knob =
  | { readonly kind: "range"; readonly label: string; readonly min: number; readonly max: number; readonly step: number }
  | { readonly kind: "toggle"; readonly label: string }

const range = (label: string, max: number, step = 0.05, min = 0): Knob => ({ kind: "range", label, min, max, step })

/** One for every value in `Tuning`. Add a value there and the compiler asks for its knob here. */
export const knobs: Readonly<Record<KnobId, Knob>> = {
  "picture.pixels": { kind: "toggle", label: "Pixel art" },
  "picture.across": range("Pixels across", 600, 10, 80),
  "picture.dither": range("Dither", 0.3, 0.01),
  "picture.crt": range("CRT effect", 1),
  "picture.bloom": range("Bloom", 3),
  "picture.exposure": range("Exposure", 3),
  "lights.moon": range("Moon", 4),
  "lights.lamp": range("Lava lamp", 4),
  "lights.tv": range("TV glow", 4),
  "lights.poster": range("Poster light", 4),
  "lights.desk": range("Desk light", 4),
  "lights.sky": range("Fill light", 6, 0.1),
  "motion.wax": range("Lava speed", 10, 0.1),
  "motion.pinball": range("Pinball speed", 3),
  "motion.camera": range("Camera speed", 4),
  "motion.drift": range("Camera drift", 4)
}
export const knobIds = Object.keys(knobs) as ReadonlyArray<KnobId>

/** What was turned, and to what. Anything not here is as site.ts has it. */
export type Changes = Readonly<Record<string, number | boolean>>

const split = (id: KnobId) => id.split(".") as [Group, string]

export const valueOf = (tuning: Tuning, id: KnobId): number | boolean => {
  const [group, name] = split(id)
  return (tuning[group] as Readonly<Record<string, number | boolean>>)[name]!
}

/** The tuning with the changes made. Ignores what no longer has a knob, since changes are kept between visits. */
export const turned = (tuning: Tuning, changes: Changes): Tuning =>
  knobIds.reduce((so, id) => {
    const value = changes[id]
    if (value === undefined || typeof value !== typeof valueOf(tuning, id)) return so
    const [group, name] = split(id)
    return { ...so, [group]: { ...so[group], [name]: value } }
  }, tuning)

/** The changes with one more. A knob turned back to where it was is no change. */
export const withChange = (tuning: Tuning, changes: Changes, id: KnobId, value: number | boolean): Changes => {
  const { [id]: _, ...others } = changes
  return value === valueOf(tuning, id) ? others : { ...others, [id]: value }
}

/** The whole `tuning` value as code, ready to go over the one in site.ts. */
export const asCode = (tuning: Tuning): string => {
  const groups = Object.entries(tuning).map(([group, values]) => {
    const fields = Object.entries(values).map(([name, value]) => `${name}: ${value}`)
    return `  ${group}: { ${fields.join(", ")} }`
  })
  return `export const tuning: Tuning = {\n${groups.join(",\n")}\n}\n`
}
