import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { animation, type Site } from "../site.ts"
import { type Cartridge, channelOf } from "./Cartridge.ts"
import { LampColors, nameOf, palette } from "./Lamp.ts"
import { isSeated, Loading, timingFor } from "./Loading.ts"
import { Place, Program, type Scene } from "./Scene.ts"
import { type SwitchName, Target } from "./Target.ts"

/** The one thing the room is doing. */
export const Mode = UiSchema.TaggedEnum({
  Desk: {},
  Browsing: { front: Schema.Number, flipped: Schema.Boolean },
  Recoloring: {},
  Pinball: {},
  Loading: { loading: Loading }
})
export type Mode = typeof Mode.Type

export const Room = Schema.Struct({
  mode: Mode,
  slot: Schema.NullOr(Schema.String),
  inserted: Schema.Number,
  lamp: LampColors,
  paddle: Schema.Literals(["up", "still", "down"]),
  /** What the keyboard is holding down on the pinball machine. */
  held: Schema.Struct({ left: Schema.Boolean, right: Schema.Boolean, plunger: Schema.Boolean }),
  pinballBest: Schema.Number,
  /** The pinball machine found a signal, so the TV has something to show. */
  signalFound: Schema.Boolean,
  screenAction: Schema.NullOr(Schema.String),
  reading: Schema.Boolean,
  paused: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  /** The last input was a key, so show where the keyboard is. */
  usingKeys: Schema.Boolean,
  stage: Schema.Literals(["Starting", "Ready", "Unavailable"]),
  announcement: Schema.String
})
export type Room = typeof Room.Type

export const nothingHeld: Room["held"] = { left: false, right: false, plunger: false }

export const initial = (site: Site): Room => ({
  mode: Mode.Desk(),
  slot: null,
  inserted: 0,
  lamp: { wax: site.lampWax, liquid: site.lampLiquid },
  paddle: "still",
  held: nothingHeld,
  pinballBest: 0,
  signalFound: false,
  screenAction: null,
  reading: false,
  paused: false,
  reducedMotion: false,
  usingKeys: false,
  stage: "Starting",
  announcement: ""
})

export const cartridgeOf = (site: Site, id: string | null): Cartridge | undefined =>
  site.cartridges.find((cartridge) => cartridge.id === id)

/** The cartridges that float in the ring: all but the one in the slot. */
export const ringOf = (room: Room, site: Site): ReadonlyArray<Cartridge> =>
  site.cartridges.filter((cartridge) => cartridge.id !== room.slot)

export const frontOf = (room: Room, site: Site): Cartridge | undefined =>
  room.mode._tag === "Browsing" ? ringOf(room, site)[room.mode.front] : undefined

export const loadingOf = (room: Room): Loading | null => room.mode._tag === "Loading" ? room.mode.loading : null

const placeOf = (room: Room, site: Site, id: string): Place => {
  const loading = loadingOf(room)
  if (loading?.id === id) {
    return loading.phase === "PoweringOff" ? Place.Held() : loading.phase === "Raising" ? Place.Raised() : Place.Seated()
  }
  if (loading?.from === id) return Place.Boxed()
  if (room.slot === id) return Place.Seated()
  return room.mode._tag === "Browsing"
    ? Place.Ringed({ index: ringOf(room, site).findIndex((cartridge) => cartridge.id === id) })
    : Place.Boxed()
}

const screenOf = (room: Room): Scene["screen"] => {
  const loading = loadingOf(room)
  if (loading !== null && !isSeated(loading)) return { on: false, program: Program.Snow() }
  if (loading?.phase === "Booting" && loading.id !== null) {
    return { on: true, program: Program.Booting({ id: loading.id }) }
  }
  if (room.slot !== null) return { on: true, program: Program.Showing({ id: room.slot }) }
  return { on: true, program: room.signalFound ? Program.Broadcast({ best: room.pinballBest }) : Program.Snow() }
}

const shotOf = (room: Room): Scene["shot"] =>
  Mode.match(room.mode, {
    Desk: (): Scene["shot"] => room.slot === null ? "desk" : "play",
    Browsing: (): Scene["shot"] => "browse",
    Recoloring: (): Scene["shot"] => "lamp",
    Pinball: (): Scene["shot"] => "pinball",
    Loading: ({ loading }): Scene["shot"] => {
      if (isSeated(loading)) return room.slot === null ? "desk" : "play"
      return loading.timing.camera === "wide" || loading.from === null ? "desk" : "play"
    }
  })

/** What the 3D room should look like now. */
export const sceneOf = (room: Room, site: Site): Scene => {
  const loading = loadingOf(room)
  const { mode } = room
  const timing = loading?.timing ?? timingFor(animation.insert, -1, room.reducedMotion)
  return {
    shot: shotOf(room),
    places: Object.fromEntries(site.cartridges.map(({ id }) => [id, placeOf(room, site, id)])),
    ring: mode._tag === "Browsing"
      ? { count: ringOf(room, site).length, front: mode.front, flipped: mode.flipped }
      : null,
    screen: screenOf(room),
    slot: room.slot,
    paddle: room.paddle,
    lamp: room.lamp,
    recoloring: mode._tag === "Recoloring",
    pinball: { held: room.held, best: room.pinballBest },
    reading: room.reading,
    paused: room.paused,
    reducedMotion: room.reducedMotion,
    usingKeys: room.usingKeys,
    pace: {
      raise: timing.fly * 0.7,
      seat: timing.fly * 0.3,
      eject: timing.eject,
      power: loading !== null && isSeated(loading) ? timing.on : timing.off
    }
  }
}

/** A pressable thing, as assistive technology and the pointer both see it. */
export interface Pin {
  readonly target: Target
  readonly label: string
  readonly pressed?: boolean
  readonly disabled?: boolean
  /** Shares its object with another pin: reached by keyboard only, over this slice of its height. */
  readonly strip?: readonly [number, number]
}

const switchPins = (room: Room, count: number): ReadonlyArray<Pin> => {
  const pin = (name: SwitchName, label: string, disabled = false): Pin => ({ target: Target.Switch({ name }), label, disabled })
  return [
    pin("eject", "Eject cartridge", room.slot === null),
    pin("motion", room.paused ? "Play motion" : "Pause motion"),
    pin("read", "Read everything as text"),
    pin("open", `Open the box, ${count} cartridges`)
  ]
}

const deskPins = (room: Room, site: Site): ReadonlyArray<Pin> => {
  const [eject, motion, read, open] = switchPins(room, site.cartridges.length)
  const screen: Pin | null = room.screenAction === null ? null : { target: Target.Screen(), label: room.screenAction }
  const lamp: Pin = { target: Target.Lamp(), label: "Lava lamp, change its colours" }
  const box: Pin = { target: Target.Box(), label: "Cardboard box of cartridges, open" }
  const pinball: Pin = { target: Target.Pinball(), label: "Pinball machine, play" }
  return [open, screen, box, pinball, eject, motion, read, lamp].filter((pin) => pin !== null && pin !== undefined)
}

const browsePins = (room: Room, site: Site, front: number, flipped: boolean): ReadonlyArray<Pin> => [
  ...ringOf(room, site).map((cartridge, index): Pin => ({
    target: Target.Cartridge({ id: cartridge.id }),
    label: index === front ? `Play ${cartridge.title}` : `Bring ${cartridge.title} to the front`
  })),
  { target: Target.TurnOver(), label: flipped ? "See the front" : "Turn over to see the back", strip: [0.78, 1] },
  { target: Target.PutBack(), label: "Put the cartridges back", strip: [0, 1] }
]

const lampPins = (room: Room): ReadonlyArray<Pin> => [
  ...(["wax", "liquid"] as const).flatMap((part) =>
    palette[part].map(({ name, value }): Pin => ({
      target: Target.Swatch({ part, value }),
      label: `${name} ${part}`,
      pressed: room.lamp[part] === value
    }))
  ),
  { target: Target.Lamp(), label: "Next wax colour" },
  { target: Target.LeaveLamp(), label: "Done, back to the desk", strip: [0.8, 1] }
]

const pinballPins: ReadonlyArray<Pin> = [
  { target: Target.Plunger(), label: "Launch the ball", strip: [0, 1] },
  { target: Target.Flipper({ side: "left" }), label: "Left flipper", strip: [0, 1] },
  { target: Target.Flipper({ side: "right" }), label: "Right flipper", strip: [0, 1] },
  { target: Target.LeavePinball(), label: "Done, back to the desk", strip: [0.92, 1] }
]

/** Everything that can be pressed now, in reading order. */
export const pinsOf = (room: Room, site: Site): ReadonlyArray<Pin> =>
  Mode.match(room.mode, {
    Desk: () => deskPins(room, site),
    Browsing: ({ flipped, front }) => browsePins(room, site, front, flipped),
    Recoloring: () => lampPins(room),
    Pinball: () => pinballPins,
    Loading: () => deskPins(room, site).map((pin) => ({ ...pin, disabled: true }))
  })

export interface Caption {
  readonly title: string
  readonly detail: string
  readonly color: string
  readonly hint: string
}

export const captionOf = (room: Room, site: Site): Caption | null => {
  const front = frontOf(room, site)
  if (front !== undefined && room.mode._tag === "Browsing") {
    return {
      title: front.title,
      detail: `${channelOf(room.mode.front)} / ${channelOf(ringOf(room, site).length - 1)}`,
      color: front.color,
      hint: "Tap to play · swipe or use the arrows to turn · swipe up for the back · tap the desk to put them back"
    }
  }
  if (room.mode._tag === "Pinball") {
    return {
      title: "Lost Signal",
      detail: `BEST ${String(room.pinballBest).padStart(5, "0")}`,
      color: "#f2662b",
      hint: "Hold and let go to launch · press the left or right side, or use the arrows, to flip · tap the desk to go back"
    }
  }
  return room.mode._tag === "Recoloring"
    ? {
      title: nameOf("wax", room.lamp.wax),
      detail: `IN ${nameOf("liquid", room.lamp.liquid).toUpperCase()}`,
      color: room.lamp.wax,
      hint: "Tap a wax drop or a glass bead, or use the arrows · tap the desk to go back"
    }
    : null
}

export const hintOf = (room: Room, site: Site): string | null => {
  const playing = cartridgeOf(site, room.slot)
  return Mode.match(room.mode, {
    Browsing: (): string | null => null,
    Recoloring: () => null,
    Pinball: () => null,
    Loading: () => "Loading cartridge...",
    Desk: () =>
      playing === undefined
        ? "Click the box to pick a cartridge, the lamp to recolour it, or the pinball to play"
        : playing.kind === "game"
        ? "Move over the screen or use W / S. Click to serve"
        : `Now playing: ${playing.title}`
  })
}
