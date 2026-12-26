import { Duration, Effect, Layer, Schema } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import { Reader } from "./components/Reader.ts"
import { channelOf } from "./domain/Cartridge.ts"
import { type LampPart, nameOf, neighbour } from "./domain/Lamp.ts"
import { durationOf, isSeated, type Loading, nextPhase, timingFor } from "./domain/Loading.ts"
import {
  captionOf,
  cartridgeOf,
  frontOf,
  hintOf,
  initial,
  Mode,
  nothingHeld,
  type Pin,
  pinsOf,
  ringOf,
  Room,
  sceneOf
} from "./domain/Room.ts"
import { keyOf, Target } from "./domain/Target.ts"
import { Preferences } from "./preferences/Preferences.ts"
import { animation, Site } from "./site.ts"
import { DrawRoom, PinToTarget } from "./stage/mounts.ts"
import { Stage, stageFacts } from "./stage/services/Stage.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ...stageFacts,
  ClickedTarget: { target: Target },
  ClickedReadAsText: {},
  RequestedCloseReader: {},
  PressedLeft: {},
  PressedRight: {},
  PressedUp: {},
  PressedDown: {},
  ReleasedKey: { key: Schema.String },
  PressedTurnOver: {},
  PressedEscape: {},
  UsedKeys: {},
  UsedPointer: {},
  CompletedWaitForPhase: {},
  CompletedLoadPaused: { paused: Schema.Boolean },
  CompletedLoadPinballBest: { best: Schema.Number },
  ChangedReducedMotion: { reduced: Schema.Boolean }
})

export const WaitForPhase = Command.make(
  "WaitForPhase",
  { args: { millis: Schema.Number }, mode: "switch" },
  ({ millis }) => Effect.sleep(Duration.millis(millis)).pipe(Effect.as(AppMessage.CompletedWaitForPhase()))
)

export class LoadPaused extends Command.Service<LoadPaused>()("preferences/LoadPaused", { success: AppMessage }) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const preferences = yield* Preferences
    return () => Effect.map(preferences.paused, (paused) => AppMessage.CompletedLoadPaused({ paused }))
  }))
}

export class SavePaused extends Command.Service<SavePaused>()("preferences/SavePaused", {
  args: { paused: Schema.Boolean },
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const preferences = yield* Preferences
    return ({ paused }) => preferences.setPaused(paused)
  }))
}

export class LoadPinballBest extends Command.Service<LoadPinballBest>()("preferences/LoadPinballBest", {
  success: AppMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const preferences = yield* Preferences
    return () => Effect.map(preferences.pinballBest, (best) => AppMessage.CompletedLoadPinballBest({ best }))
  }))
}

export class SavePinballBest extends Command.Service<SavePinballBest>()("preferences/SavePinballBest", {
  args: { score: Schema.Number },
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const preferences = yield* Preferences
    return ({ score }) => preferences.setPinballBest(score)
  }))
}

export class FlipOnce extends Command.Service<FlipOnce>()("stage/FlipOnce", {
  args: { side: Schema.Literals(["left", "right"]) }
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const stage = yield* Stage
    return ({ side }) => stage.flip(side)
  }))
}

export class LaunchBall extends Command.Service<LaunchBall>()("stage/LaunchBall", {}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const stage = yield* Stage
    return () => stage.launchBall
  }))
}

export class PressScreen extends Command.Service<PressScreen>()("stage/PressScreen", {}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const stage = yield* Stage
    return () => stage.pressScreen
  }))
}

const PinRef = Html.ref("App.pin", "button")
/** Moves the keyboard to the pin of a target. */
export const focusOn = (target: Target) =>
  HtmlCommand.focus(PinRef.at(keyOf(target)), () => Component.noop, { preventScroll: true })

const AppDef = Html.component({
  name: "App",
  props: Schema.Struct({ site: Site }),
  model: Room,
  message: AppMessage
})

// ── putting a cartridge in, or taking it out ─────────────────────────────

const startLoading = (id: string | null) =>
  AppDef.update(($) => {
    const { inserted, reducedMotion, slot } = $.model
    const loading: Loading = {
      id,
      from: slot,
      phase: "PoweringOff",
      timing: timingFor(animation.insert, id === null ? -1 : inserted, reducedMotion)
    }
    const cartridge = cartridgeOf($.props.site, id)
    return $.evolve({
      mode: Mode.Loading({ loading }),
      slot: null,
      screenAction: null,
      inserted: id === null ? inserted : inserted + 1,
      announcement: cartridge === undefined ? "Ejecting" : `Loading ${cartridge.title}`
    }).run(WaitForPhase.make({ millis: durationOf(loading) }), focusOn(Target.Switch({ name: "eject" })))
  })

const advanceLoading = AppDef.update("CompletedWaitForPhase", ($) => {
  if ($.model.mode._tag !== "Loading") return $.model
  const { loading } = $.model.mode
  const phase = nextPhase(loading)
  if (phase === null) {
    const cartridge = cartridgeOf($.props.site, loading.id)
    const next = cartridge === undefined
      ? Target.Switch({ name: "open" })
      : cartridge.kind === "game"
      ? Target.Screen()
      : Target.Switch({ name: "eject" })
    return $.evolve({
      mode: Mode.Desk(),
      announcement: cartridge === undefined ? "Cartridge back in the box" : `Now playing ${cartridge.title}`
    }).run(focusOn(next))
  }
  const next = { ...loading, phase }
  return $.evolve({ mode: Mode.Loading({ loading: next }), slot: isSeated(next) ? loading.id : null })
    .run(WaitForPhase.make({ millis: durationOf(next) }))
})

// ── browsing the box ─────────────────────────────────────────────────────

const openBox = AppDef.update(($) => {
  const first = ringOf($.model, $.props.site)[0]
  return $.model.mode._tag !== "Desk" || first === undefined
    ? $.model
    : $.evolve({ mode: Mode.Browsing({ front: 0, flipped: false }), paddle: "still" })
      .run(focusOn(Target.Cartridge({ id: first.id })))
})

const bringToFront = (index: number) =>
  AppDef.update(($) => {
    const ring = ringOf($.model, $.props.site)
    const front = Math.max(0, Math.min(ring.length - 1, index))
    const cartridge = ring[front]
    return $.model.mode._tag !== "Browsing" || $.model.mode.front === front || cartridge === undefined
      ? $.model
      : $.evolve({
        mode: Mode.Browsing({ front, flipped: false }),
        announcement: `${cartridge.title}, ${front + 1} of ${ring.length}`
      }).run(focusOn(Target.Cartridge({ id: cartridge.id })))
  })

const turnRing = (step: number) =>
  AppDef.update(($) => $.model.mode._tag === "Browsing" ? $.combine(bringToFront($.model.mode.front + step)) : $.model)

const turnOver = AppDef.update(($) => {
  const { mode } = $.model
  const front = frontOf($.model, $.props.site)
  return mode._tag !== "Browsing" || front === undefined
    ? $.model
    : $.evolve({
      mode: Mode.Browsing({ front: mode.front, flipped: !mode.flipped }),
      announcement: `Showing the ${mode.flipped ? "front" : "back"} of ${front.title}`
    })
})

// ── the lamp ─────────────────────────────────────────────────────────────

const recolor = (part: LampPart, value: string) =>
  AppDef.update(($) =>
    $.evolve({ lamp: { ...$.model.lamp, [part]: value }, announcement: `${nameOf(part, value)} ${part}` })
      .run(focusOn(Target.Swatch({ part, value })))
  )

const stepColor = (part: LampPart, step: number) =>
  AppDef.update(($) => $.combine(recolor(part, neighbour(part, $.model.lamp[part], step))))

// ── the pinball machine ──────────────────────────────────────────────────

const playPinball = AppDef.update(($) =>
  $.evolve({ mode: Mode.Pinball(), paddle: "still", announcement: "Lost Signal, pinball. Light S, O, S to find the signal" })
    .run(focusOn(Target.Plunger()))
)

const hold = (part: keyof Room["held"], held: boolean) =>
  AppDef.update(($) => $.model.held[part] === held ? $.model : $.evolve({ held: { ...$.model.held, [part]: held } }))

const finishPinball = (score: number) =>
  AppDef.update(($) => {
    const isBest = score > $.model.pinballBest
    const said = $.evolve({
      pinballBest: Math.max(score, $.model.pinballBest),
      announcement: `Game over. ${score} points${isBest ? ", a new best" : ""}`
    })
    return isBest ? said.run(SavePinballBest.make({ score })) : said
  })

/** What a key was doing, undone when it comes up. */
const releases: Readonly<Record<string, keyof Room["held"]>> = {
  ArrowLeft: "left",
  a: "left",
  ArrowRight: "right",
  d: "right",
  ArrowDown: "plunger",
  s: "plunger"
}
const releaseKey = (key: string) =>
  AppDef.update(($) => {
    const part = releases[key.length === 1 ? key.toLowerCase() : key]
    return $.model.mode._tag !== "Pinball" ? $.evolve({ paddle: "still" }) : part === undefined ? $.model : $.combine(hold(part, false))
  })

// ── back to the desk, and the switches ───────────────────────────────────

const leave = AppDef.update(($) =>
  Mode.match($.model.mode, {
    Desk: () => $.set($.model),
    Loading: () => $.set($.model),
    Browsing: () => $.evolve({ mode: Mode.Desk() }).run(focusOn(Target.Box())),
    Recoloring: () => $.evolve({ mode: Mode.Desk() }).run(focusOn(Target.Lamp())),
    Pinball: () => $.evolve({ mode: Mode.Desk(), held: nothingHeld }).run(focusOn(Target.Pinball()))
  })
)

const togglePaused = AppDef.update(($) => {
  const paused = !$.model.paused
  return $.evolve({ paused, announcement: paused ? "Motion paused" : "Motion playing" }).run(SavePaused.make({ paused }))
})

const press = (target: Target) =>
  AppDef.update(($) => {
    if ($.model.mode._tag === "Loading") return $.model
    return Target.match(target, {
      Box: () => $.combine(openBox),
      PutBack: () => $.combine(leave),
      LeaveLamp: () => $.combine(leave),
      LeavePinball: () => $.combine(leave),
      Pinball: () => $.combine(playPinball),
      Plunger: () => $.run(LaunchBall.make()),
      Flipper: ({ side }) => $.run(FlipOnce.make({ side })),
      TurnOver: () => $.combine(turnOver),
      Cartridge: ({ id }) =>
        frontOf($.model, $.props.site)?.id === id
          ? $.combine(startLoading(id))
          : $.combine(bringToFront(ringOf($.model, $.props.site).findIndex((cartridge) => cartridge.id === id))),
      Lamp: () =>
        $.model.mode._tag === "Recoloring"
          ? $.combine(stepColor("wax", 1))
          : $.evolve({ mode: Mode.Recoloring(), paddle: "still" })
            .run(focusOn(Target.Swatch({ part: "wax", value: $.model.lamp.wax }))),
      Swatch: ({ part, value }) => $.combine(recolor(part, value)),
      Screen: () => $.run(PressScreen.make()),
      Switch: ({ name }) => {
        switch (name) {
          case "open":
            return $.combine(openBox)
          case "eject":
            return $.model.slot === null ? $.set($.model) : $.combine(startLoading(null))
          case "motion":
            return $.combine(togglePaused)
          case "read":
            return $.evolve({ reading: true })
        }
      }
    })
  })

const arrow = (step: number, part: LampPart, paddle: Room["paddle"]) =>
  AppDef.update(($) =>
    Mode.match($.model.mode, {
      Browsing: () => part === "wax" ? $.combine(turnRing(step)) : $.set($.model),
      Recoloring: () => $.combine(stepColor(part, step)),
      Desk: () => $.evolve({ paddle }),
      Pinball: () => paddle === "up" ? $.set($.model) : $.combine(hold(paddle === "down" ? "plunger" : step < 0 ? "left" : "right", true)),
      Loading: () => $.set($.model)
    })
  )

// ── view ─────────────────────────────────────────────────────────────────

const dot = <M>(h: Html.H<M>, color: string) =>
  h.span.class("dot").style({ background: color, boxShadow: `0 0 8px ${color}` })

const signal = AppDef.fragment((h, model: Room) => {
  const { site } = h.props
  const playing = cartridgeOf(site, model.slot)
  const loading = model.mode._tag === "Loading"
  return h.div.class("signal corner").attr("aria-hidden", "true").children(
    h.div(
      dot(h, loading ? "#e8b04a" : playing?.color ?? "#4a5068"),
      loading ? "LOADING" : playing !== undefined ? "ON AIR" : model.signalFound ? "SIGNAL FOUND" : "NO SIGNAL"
    ),
    h.div(`CH ${playing === undefined ? model.signalFound ? "??" : "--" : channelOf(site.cartridges.indexOf(playing))}`)
  )
})

const pinButton = AppDef.fragment((h, { disabled = false, label, pressed, strip, target }: Pin) => {
  const key = keyOf(target)
  return h.button.key(key).class("spot").ref(PinRef.at(key))
    .attrs({
      type: "button",
      "aria-label": label,
      "aria-pressed": pressed === undefined ? undefined : `${pressed}`,
      "aria-disabled": disabled ? "true" : undefined
    })
    .onMount(PinToTarget({ target, disabled, strip: strip ?? null }))
    .on("click", AppMessage.ClickedTarget({ target }))
})

// The lettering in the corners repeats two switches for the pointer, so it is
// hidden from assistive technology, which already has the switches.
const footer = AppDef.fragment((h, model: Room) => {
  const { cartridges } = h.props.site
  const playing = cartridgeOf(h.props.site, model.slot)
  const link = (name: "open" | "eject") =>
    h.button.class("link").attrs({ type: "button", tabindex: "-1" })
      .on("click", AppMessage.ClickedTarget({ target: Target.Switch({ name }) }))
  return h.div.class("footer").attr("aria-hidden", "true").children(
    link("open").children("Open the box ", h.span.class("count").children(channelOf(cartridges.length - 1))),
    link("eject").class(playing === undefined ? "link off" : "link").children(dot(h, playing?.color ?? "#5c6378"), "Eject")
  )
})

const caption = AppDef.fragment((h, model: Room) => {
  const shown = captionOf(model, h.props.site)
  return shown !== null && h.div.attr("aria-hidden", "true").children(
    h.div.class("cap").children(dot(h, shown.color), h.strong(shown.title), h.small(shown.detail)),
    h.p.class("cap-hint").children(shown.hint)
  )
})

const notice = AppDef.fragment((h, model: Room) =>
  model.stage === "Starting"
    ? h.p.class("notice pulse").children("WARMING UP THE TUBE")
    : model.stage === "Unavailable" && h.div.class("notice").children(
      h.p("The 3D room can't run in this browser."),
      h.button.class("link").attr("type", "button").on("click", AppMessage.ClickedReadAsText()).children("Read everything as text")
    )
)

export const AppNoDeps = AppDef.make({
  init: ($) => $.set(initial($.props.site)).run(LoadPaused.make(), LoadPinballBest.make()),
  update: {
    StartedStage: ($) => $.evolve({ stage: "Ready" }),
    FailedStartStage: ($) => $.evolve({ stage: "Unavailable" }),
    ClickedTarget: ($, { target }) => $.combine(press(target)),
    TappedTarget: ($, { target }) => $.combine(press(target)),
    TappedBesideFront: ($, { step }) => $.combine(turnRing(step)),
    TappedNothing: ($) => $.combine(leave),
    TurnedRing: ($, { front }) => $.combine(bringToFront(front)),
    FlickedFront: ($) => $.combine(turnOver),
    ChangedScreenAction: ($, { action }) => $.evolve({ screenAction: action }),
    AnnouncedOnScreen: ($, { text }) => $.evolve({ announcement: text }),
    ClickedReadAsText: ($) => $.evolve({ reading: true }),
    RequestedCloseReader: ($) => $.evolve({ reading: false }),
    PressedLeft: ($) => $.combine(arrow(-1, "wax", "still")),
    PressedRight: ($) => $.combine(arrow(1, "wax", "still")),
    PressedUp: ($) => $.combine(arrow(-1, "liquid", "up")),
    PressedDown: ($) => $.combine(arrow(1, "liquid", "down")),
    ReleasedKey: ($, { key }) => $.combine(releaseKey(key)),
    FoundSignal: ($) => $.evolve({ signalFound: true, announcement: "Signal found. Something is on the TV" }),
    FinishedPinball: ($, { score }) => $.combine(finishPinball(score)),
    PressedTurnOver: ($) => $.combine(turnOver),
    PressedEscape: ($) => $.combine(leave),
    UsedKeys: ($) => $.evolve({ usingKeys: true }),
    UsedPointer: ($) => $.evolve({ usingKeys: false }),
    CompletedWaitForPhase: advanceLoading,
    CompletedLoadPaused: ($, { paused }) => $.evolve({ paused }),
    CompletedLoadPinballBest: ($, { best }) => $.evolve({ pinballBest: best }),
    ChangedReducedMotion: ($, { reduced }) => $.evolve({ reducedMotion: reduced })
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onMediaQuery(
      "(prefers-reduced-motion: reduce)",
      (reduced) => AppMessage.ChangedReducedMotion({ reduced })
    ),
    HtmlSubscription.shortcuts([
      { key: "ArrowLeft", message: AppMessage.PressedLeft() },
      { key: "ArrowRight", message: AppMessage.PressedRight() },
      { key: "ArrowUp", message: AppMessage.PressedUp() },
      { key: "ArrowDown", message: AppMessage.PressedDown() },
      { key: "a", message: AppMessage.PressedLeft() },
      { key: "d", message: AppMessage.PressedRight() },
      { key: "w", message: AppMessage.PressedUp() },
      { key: "s", message: AppMessage.PressedDown() },
      { key: "f", message: AppMessage.PressedTurnOver() },
      { key: "Escape", message: AppMessage.PressedEscape() }
    ]),
    model.usingKeys
      ? HtmlSubscription.onDocument("pointerup", AppMessage.UsedPointer())
      : HtmlSubscription.onDocument("keydown", AppMessage.UsedKeys(), { capture: true }),
    (model.paddle !== "still" || Object.values(model.held).some(Boolean)) &&
    HtmlSubscription.onDocument("keyup", ({ key }) => AppMessage.ReleasedKey({ key }))
  ],
  view: (h, model) => {
    const { site } = h.props
    const playing = cartridgeOf(site, model.slot)
    const hint = hintOf(model, site)
    return h.main.class("stage").attr("data-keys", model.usingKeys ? "on" : "off").children(
      h.canvas.attr("aria-hidden", "true").onMount(DrawRoom({ site, scene: sceneOf(model, site) })),
      h.header.class("header").children(
        h.div(h.h1(site.name), h.p.class("corner").children(site.role)),
        signal(h, model)
      ),
      hint !== null && h.p.class("hint").attr("aria-hidden", "true").children(hint),
      h.p.class("sr").children(
        "A dark desk with an old TV, a game console, a lava lamp and a cardboard box of cartridges. ",
        "Each cartridge is a page. Pick one to see it on the TV, or read everything as text."
      ),
      model.stage === "Ready" && h.div.attrs({ role: "group", "aria-label": "Things in the room" }).children(
        pinsOf(model, site).map((pin) => pinButton(h, pin))
      ),
      model.stage === "Ready" && (model.mode._tag === "Desk" || model.mode._tag === "Loading") && footer(h, model),
      caption(h, model),
      notice(h, model),
      h.p.class("sr").attr("role", "status").children(model.announcement),
      Reader(h, {
        props: { open: model.reading, site },
        onEmit: { RequestedClose: () => AppMessage.RequestedCloseReader() }
      }),
      playing !== undefined && model.mode._tag !== "Loading" &&
        h.p.class("sr").children(`On the TV: ${playing.title}. Use “Read everything as text” to read it.`)
    )
  }
})

/** Needs a `Stage` and somewhere to keep preferences. The entry provides both. */
export const App = AppNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(LoadPaused.layer, SavePaused.layer, PressScreen.layer, LoadPinballBest.layer, SavePinballBest.layer, FlipOnce.layer, LaunchBall.layer).pipe(
      Layer.provide(Preferences.layer)
    )
  )
)
