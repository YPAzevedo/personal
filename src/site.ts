// Who you are, how the room looks and how things move. The cartridges are in content/shelf.json: `bun run studio` edits them.
import { Schema } from "effect"
import shelfFile from "./content/shelf.json"
import { BOX_HOLDS, Cartridge, Shelf } from "./domain/Cartridge.ts"
import { Design } from "./domain/Design.ts"
import type { TimingRules } from "./domain/Loading.ts"
import type { Tuning } from "./domain/Tuning.ts"

export const Site = Schema.Struct({
  name: Schema.String,
  role: Schema.String,
  mood: Schema.Literals(["midnight", "ember", "noir"]),
  /** Any value from `palette` in domain/Lamp.ts, or your own colour. */
  lampWax: Schema.String,
  lampLiquid: Schema.String,
  cartridges: Schema.Array(Cartridge),
  designs: Schema.Record(Schema.String, Design)
})
export type Site = typeof Site.Type

const shelf = Schema.decodeUnknownSync(Shelf)(shelfFile)

export const site: Site = {
  name: "Yago Azevedo",
  role: "[Your role] · [Your city]",
  mood: "midnight",
  lampWax: "#ffd21f",
  lampLiquid: "clear",
  cartridges: shelf.cartridges.slice(0, BOX_HOLDS),
  designs: shelf.designs
}

/**
 * How the room looks and moves. What each one does is written in domain/Tuning.ts.
 * `bun run debug` has a menu that changes them live and copies the result for pasting here.
 */
export const tuning: Tuning = {
  picture: { pixels: true, across: 300, dither: 0.09, crt: 0.85, bloom: 1, exposure: 1 },
  lights: { moon: 1, lamp: 1, tv: 1, poster: 1, desk: 1, sky: 1 },
  motion: { wax: 1, pinball: 1, camera: 1, drift: 1 }
}

export const animation: {
  readonly insert: TimingRules
  readonly browse: Readonly<Record<"floatIn" | "stagger" | "returnTime" | "radius" | "height" | "cameraMove", number>>
} = {
  insert: {
    // Used for every cartridge insert. Times are in milliseconds.
    //   off:   TV switching off       eject: old cartridge going back to the box
    //   fly:   cartridge flying in    boot:  loading screen (0 = skip it)
    //   on:    TV switching on        camera: 'wide' pulls back to watch the flight, 'stay' keeps the current view
    defaults: { off: 160, eject: 420, fly: 520, boot: 0, on: 240, camera: 'stay' },
    // Per insert, counted from 0 (0 = first cartridge played, 1 = second, ...).
    // Only list what changes; everything else comes from defaults.
    overrides: {
      0: { off: 380, eject: 700, fly: 1150, boot: 1700, on: 450, camera: 'wide' }
    }
  },
  browse: {
    floatIn: 950,    // how long each cartridge takes to travel out of the box
    stagger: 120,    // gap between cartridges as they follow each other out
    returnTime: 650, // how long they take to file back into the box
    radius: 0.2,     // size of the floating ring, in metres
    height: 0.2,     // how high above the desk the ring floats, in metres
    cameraMove: 0.5  // 0 = camera stays put, 1 = camera moves right up to the ring (phones add 0.35)
  }
}
