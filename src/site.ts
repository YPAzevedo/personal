// Everything you would normally want to change: who you are, what is on the cartridges, and how things move.
import { Schema } from "effect"
import { Cartridge, Row } from "./domain/Cartridge.ts"
import type { TimingRules } from "./domain/Loading.ts"
import type { Tuning } from "./domain/Tuning.ts"

export const Site = Schema.Struct({
  name: Schema.String,
  role: Schema.String,
  mood: Schema.Literals(["midnight", "ember", "noir"]),
  /** Any value from `palette` in domain/Lamp.ts, or your own colour. */
  lampWax: Schema.String,
  lampLiquid: Schema.String,
  /** Up to six, which is what fits in the box. */
  cartridges: Schema.Array(Cartridge)
})
export type Site = typeof Site.Type

export const site: Site = {
  name: "Yago Azevedo",
  role: "[Your role] · [Your city]",
  mood: "midnight",
  lampWax: "#ffd21f",
  lampLiquid: "clear",
  cartridges: [
    {
      id: "about",
      kind: "page",
      style: "pocket",
      color: "#e8634f",
      icon: "person",
      title: "About me",
      tag: "Player profile",
      rows: [
        Row.Fact({ label: "Name", value: "Yago Azevedo" }),
        Row.Fact({ label: "Class", value: "[YOUR ROLE]" }),
        Row.Fact({ label: "Base", value: "[YOUR CITY]" }),
        Row.Fact({ label: "Special", value: "[WHAT YOU DO BEST]" }),
        Row.Paragraph({ text: "[A few lines about who you are, what you make and what you want to do next.]" })
      ]
    },
    {
      id: "projects",
      kind: "page",
      style: "blackbox",
      color: "#5b97ee",
      icon: "flag",
      title: "Projects",
      tag: "Build series",
      rows: [
        Row.Item({ title: "[PROJECT NAME]", description: "[What it is + your part in it]" }),
        Row.Item({ title: "[PROJECT NAME]", description: "[What it is + your part in it]" }),
        Row.Item({ title: "[PROJECT NAME]", description: "[What it is + your part in it]" })
      ]
    },
    {
      id: "quest",
      kind: "page",
      style: "silver",
      color: "#e8b04a",
      icon: "sword",
      title: "Quest log",
      tag: "Work history",
      rows: [
        Row.Item({ title: "[ROLE] @ [COMPANY]", description: "[YEAR]-NOW. [What you shipped there]" }),
        Row.Item({ title: "[ROLE] @ [COMPANY]", description: "[YEAR]-[YEAR]. [What you shipped there]" }),
        Row.Item({ title: "[ROLE] @ [COMPANY]", description: "[YEAR]-[YEAR]. [What you shipped there]" })
      ]
    },
    {
      id: "inventory",
      kind: "page",
      style: "designer",
      color: "#3d8f7a",
      icon: "chest",
      title: "Inventory",
      tag: "Skills & tools",
      rows: [
        Row.Fact({ label: "Skills", value: "[Skill], [Skill], [Skill], [Skill]" }),
        Row.Fact({ label: "Tools", value: "[Tool], [Tool], [Tool]" }),
        Row.Paragraph({ text: "[A line on how you like to work.]" })
      ]
    },
    {
      id: "contact",
      kind: "page",
      style: "picture",
      color: "#e27aa0",
      icon: "heart",
      title: "Contact",
      tag: "Get in touch",
      rows: [
        Row.Fact({ label: "Email", value: "[YOU@EMAIL.COM]" }),
        Row.Fact({ label: "Web", value: "[YOURSITE.COM]" }),
        Row.Fact({ label: "Social", value: "[@YOURHANDLE]" }),
        Row.Paragraph({ text: "[One line on what you would love to hear about.]" })
      ]
    },
    {
      id: "deuce",
      kind: "game",
      style: "textlabel",
      color: "#ff8a3d",
      icon: "joystick",
      title: "Deuce",
      tag: "Paddle duel",
      rows: [
        Row.Item({ title: "One player vs the CPU", description: "" }),
        Row.Item({ title: "First to 7 points wins", description: "" }),
        Row.Item({ title: "Smash through the center wall", description: "" })
      ]
    }
  ]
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
