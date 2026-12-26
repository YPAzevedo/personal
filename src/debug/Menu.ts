import { Effect, Layer, Schema, Stream } from "effect"
import { Command, Component, Mount, Subscription, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import { LampColors } from "#domain/Lamp"
import { Target } from "#domain/Target"
import { site, tuning } from "#site"
import { StageFact } from "../stage/services/Stage.ts"
import { type Action, actionsFor } from "./actions.ts"
import { asCode, type Changes, type Knob, type KnobId, knobIds, knobs, turned, valueOf, withChange } from "./knobs.ts"
import { Meter, Reading } from "./services/Meter.ts"
import { Remote } from "./services/Remote.ts"
import { Tweaks } from "./services/Tweaks.ts"

const Value = Schema.Union([Schema.Number, Schema.Boolean])
const Part = Schema.Literals(["wax", "liquid"])

export const MenuMessage = UiSchema.TaggedEnum({
  PressedToggle: {},
  PressedClose: {},
  TypedSearch: { value: Schema.String },
  SubmittedSearch: {},
  PressedArrow: { from: Schema.String, step: Schema.Number },
  TurnedKnob: { id: Schema.String, value: Value },
  ClickedAction: { id: Schema.String },
  PickedColor: { part: Part, value: Schema.String },
  ClickedCopy: {},
  ClickedReset: {},
  ClickedForget: {},
  CompletedLoadTweaks: { changes: Schema.Record(Schema.String, Value) },
  CompletedCopy: { copied: Schema.Boolean },
  UpdatedStatus: { reading: Reading, shot: Schema.String, lamp: LampColors }
})

const Model = Schema.Struct({
  open: Schema.Boolean,
  search: Schema.String,
  changes: Schema.Record(Schema.String, Value),
  status: Schema.NullOr(Schema.Struct({ reading: Reading, shot: Schema.String, lamp: LampColors })),
  note: Schema.String
})
type Model = typeof Model.Type

// ── what it can do to the app ────────────────────────────────────────────

export class LoadTweaks extends Command.Service<LoadTweaks>()("debug/LoadTweaks", { success: MenuMessage }) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const tweaks = yield* Tweaks
    return () => Effect.map(tweaks.get, (changes) => MenuMessage.CompletedLoadTweaks({ changes }))
  }))
}

export class SaveTweaks extends Command.Service<SaveTweaks>()("debug/SaveTweaks", {
  args: { changes: Schema.Record(Schema.String, Value) },
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const tweaks = yield* Tweaks
    return ({ changes }) => tweaks.set(changes)
  }))
}

const actions = actionsFor(site)

export class Act extends Command.Service<Act>()("debug/Act", { args: { id: Schema.String }, mode: "queue" }) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const remote = yield* Remote
    return ({ id }) =>
      Effect.suspend(() => {
        const scene = remote.scene()
        const action = actions.find((each) => each.id === id)
        return scene === null || action === undefined ? Effect.void : remote.send(action.facts(scene))
      })
  }))
}

export class Paint extends Command.Service<Paint>()("debug/Paint", {
  args: { part: Part, value: Schema.String },
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const remote = yield* Remote
    return ({ part, value }) => remote.send([StageFact.TappedTarget({ target: Target.Swatch({ part, value }) })])
  }))
}

/** Pages opened over the network without https have no clipboard, so the code is always in the console too. */
export const Copy = Command.make(
  "Copy",
  { args: { text: Schema.String } },
  ({ text }) =>
    Effect.sync(() => console.log(text)).pipe(
      Effect.andThen(Effect.tryPromise(() => navigator.clipboard.writeText(text))),
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
      Effect.map((copied) => MenuMessage.CompletedCopy({ copied }))
    )
)

export class ForgetAll extends Command.Service<ForgetAll>()("debug/ForgetAll", {}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const tweaks = yield* Tweaks
    return () => Effect.andThen(tweaks.forgetAll, Effect.sync(() => location.reload()))
  }))
}

const status = Subscription.make(
  "debug/status",
  Stream.unwrap(Effect.gen(function*() {
    const meter = yield* Meter
    const remote = yield* Remote
    return meter.readings.pipe(Stream.map((reading) => {
      const scene = remote.scene()
      return MenuMessage.UpdatedStatus({
        reading,
        shot: scene?.shot ?? "starting",
        lamp: scene?.lamp ?? { wax: site.lampWax, liquid: site.lampLiquid }
      })
    }))
  }))
)

/** While the keyboard is in the menu, its keys are the menu's: arrows turn a knob, not the ring. */
const KeepKeys = Mount.make("KeepKeys", {}, (element: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const listeners = new AbortController()
      let release: (() => void) | null = null
      const letGo = () => {
        release?.()
        release = null
      }
      element.addEventListener("focusin", () => {
        release ??= HtmlSubscription.holdModal(element)
      }, listeners)
      element.addEventListener("focusout", ({ relatedTarget }) => {
        if (!element.contains(relatedTarget as Node | null)) letGo()
      }, listeners)
      return () => {
        listeners.abort()
        letGo()
      }
    }),
    (stop) => Effect.sync(stop)
  ).pipe(Effect.as(Component.noop)))

// ── what is in it ────────────────────────────────────────────────────────

type Item =
  | { readonly kind: "action"; readonly id: string; readonly group: string; readonly label: string; readonly action: Action }
  | { readonly kind: "knob"; readonly id: KnobId; readonly group: string; readonly label: string; readonly knob: Knob }
  | { readonly kind: "color"; readonly id: string; readonly group: string; readonly label: string; readonly part: typeof Part.Type }

const groupNames = { picture: "Picture", lights: "Lights", motion: "Motion" } as const
const items: ReadonlyArray<Item> = [
  ...actions.map((action): Item => ({ kind: "action", id: action.id, group: action.group, label: action.label, action })),
  ...knobIds.map((id): Item => ({
    kind: "knob",
    id,
    group: groupNames[id.split(".")[0] as keyof typeof groupNames],
    label: knobs[id].label,
    knob: knobs[id]
  })),
  { kind: "color", id: "wax", group: "Lava lamp colours", label: "Wax", part: "wax" },
  { kind: "color", id: "liquid", group: "Lava lamp colours", label: "Liquid", part: "liquid" }
]

/** The items that have every word of the search in their name or their group's. */
export const found = (search: string): ReadonlyArray<Item> => {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter(({ group, label }) => words.every((word) => `${group} ${label}`.toLowerCase().includes(word)))
}

const SEARCH = "search"
const InputRef = Html.ref("Menu.input", "input")
const ButtonRef = Html.ref("Menu.button", "button")
const focusOn = (id: string) =>
  actions.some((action) => action.id === id)
    ? HtmlCommand.focus(ButtonRef.at(id), () => Component.noop)
    : HtmlCommand.focus(InputRef.at(id), () => Component.noop)

const MenuDef = Html.component({ name: "DebugMenu", model: Model, message: MenuMessage })

const turn = (id: string, value: number | boolean) =>
  MenuDef.update(($) => {
    const changes = withChange(tuning, $.model.changes, id as KnobId, value)
    return $.evolve({ changes, note: "" }).run(SaveTweaks.make({ changes }))
  })

const close = MenuDef.update(($) => $.evolve({ open: false, status: null, note: "" }))

const settingOf = ({ changes }: Model, id: KnobId) => valueOf(turned(tuning, changes as Changes), id)

const row = MenuDef.fragment((h, { item, model }: { readonly item: Item; readonly model: Model }) => {
  const { id, label } = item
  const move = ({ key }: Html.KeyPayload) =>
    key === "ArrowDown" ? MenuMessage.PressedArrow({ from: id, step: 1 }) :
    key === "ArrowUp" ? MenuMessage.PressedArrow({ from: id, step: -1 }) :
    key === "Escape" ? MenuMessage.PressedClose() :
    undefined
  switch (item.kind) {
    case "action":
      return h.button.key(id).class("row act").ref(ButtonRef.at(id)).attr("type", "button")
        .on("click", MenuMessage.ClickedAction({ id })).on("keydown", move, { preventDefault: true })
        .children(label)
    case "color": {
      const color = model.status?.lamp[item.part] ?? "clear"
      return h.label.key(id).class("row").children(
        h.span(label),
        h.output(color),
        h.input.ref(InputRef.at(id)).attr("type", "color").value(color.startsWith("#") ? color : "#dfe6ee")
          .on("input", ({ value }) => MenuMessage.PickedColor({ part: item.part, value }))
          .on("keydown", move, { preventDefault: true })
      )
    }
    case "knob": {
      const value = settingOf(model, item.id)
      const { knob } = item
      const changed = model.changes[id] !== undefined
      return h.label.key(id).class(changed ? "row changed" : "row").children(
        h.span(label),
        knob.kind === "range" && h.output(String(value)),
        knob.kind === "toggle"
          ? h.input.ref(InputRef.at(id)).attr("type", "checkbox").checked(value === true)
            .on("change", ({ checked }) => MenuMessage.TurnedKnob({ id, value: checked }))
            .on("keydown", move, { preventDefault: true })
          : h.input.ref(InputRef.at(id))
            .attrs({ type: "range", min: String(knob.min), max: String(knob.max), step: String(knob.step) })
            .value(String(value))
            .on("input", ({ value }) => MenuMessage.TurnedKnob({ id, value: Number(value) }))
            .on("keydown", move, { preventDefault: true })
      )
    }
  }
})

export const MenuNoDeps = MenuDef.make({
  init: ($) => $.set({ open: false, search: "", changes: {}, status: null, note: "" }).run(LoadTweaks.make()),
  update: {
    PressedToggle: ($) => $.model.open ? $.combine(close) : $.evolve({ open: true, search: "" }).run(focusOn(SEARCH)),
    PressedClose: ($) => $.combine(close),
    TypedSearch: ($, { value }) => $.evolve({ search: value }),
    SubmittedSearch: ($) => {
      const first = found($.model.search)[0]
      if (first === undefined || $.model.search.trim() === "") return $.model
      return first.kind === "action"
        ? $.run(Act.make({ id: first.id }))
        : first.kind === "knob" && first.knob.kind === "toggle"
        ? $.combine(turn(first.id, settingOf($.model, first.id) !== true))
        : $.run(focusOn(first.id))
    },
    PressedArrow: ($, { from, step }) => {
      const stops = [SEARCH, ...found($.model.search).map(({ id }) => id)]
      const next = stops[stops.indexOf(from) + step]
      return next === undefined ? $.model : $.run(focusOn(next))
    },
    TurnedKnob: ($, { id, value }) => $.combine(turn(id, value)),
    ClickedAction: ($, { id }) => $.run(Act.make({ id })),
    PickedColor: ($, { part, value }) => $.run(Paint.make({ part, value })),
    ClickedCopy: ($) => $.run(Copy.make({ text: asCode(turned(tuning, $.model.changes)) })),
    ClickedReset: ($) => $.evolve({ changes: {}, note: "Back to site.ts" }).run(SaveTweaks.make({ changes: {} })),
    ClickedForget: ($) => $.run(ForgetAll.make()),
    CompletedLoadTweaks: ($, { changes }) => $.evolve({ changes }),
    CompletedCopy: ($, { copied }) =>
      $.evolve({ note: copied ? "Copied. Paste over tuning in site.ts" : "Can't copy here. It's in the console" }),
    UpdatedStatus: ($, { lamp, reading, shot }) => $.model.open ? $.evolve({ status: { lamp, reading, shot } }) : $.model
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.shortcuts([
      { key: "k", mod: true, whileTyping: true, whileModal: true, message: MenuMessage.PressedToggle() }
    ]),
    model.open && status
  ],
  view: (h, model) => {
    if (!model.open) {
      return h.button.class("debug-open").attrs({ type: "button", "aria-label": "Open the debug menu" })
        .on("click", MenuMessage.PressedToggle()).children("debug")
    }
    const shown = found(model.search)
    const groups = [...new Set(shown.map(({ group }) => group))]
    const changed = Object.keys(model.changes).length
    const { status: now } = model
    return h.section.class("debug").attr("aria-label", "Debug menu").onMount(KeepKeys()).children(
      h.header(
        h.form.on("submit", MenuMessage.SubmittedSearch()).children(
          h.input.ref(InputRef.at(SEARCH))
            .attrs({ type: "text", placeholder: "Find a control or an action", "aria-label": "Find", autocomplete: "off", spellcheck: "false", enterkeyhint: "go" })
            .value(model.search)
            .on("input", ({ value }) => MenuMessage.TypedSearch({ value }))
            .on("keydown", ({ key }) =>
              key === "ArrowDown" ? MenuMessage.PressedArrow({ from: SEARCH, step: 1 }) :
              key === "Escape" ? MenuMessage.PressedClose() :
              undefined, { preventDefault: true })
        ),
        h.button.attrs({ type: "button", "aria-label": "Close" }).on("click", MenuMessage.PressedClose()).children("×")
      ),
      h.p.class("status").children(
        now === null
          ? "measuring"
          : `${now.reading.fps} fps · ${now.reading.draws} draws · ${(now.reading.triangles / 1000).toFixed(0)}k triangles · ${now.shot}`
      ),
      h.div.class("rows").children(
        groups.map((group) =>
          h.fieldset.key(group).children(
            h.legend(group),
            shown.filter((item) => item.group === group).map((item) => row(h, { item, model }))
          )
        ),
        shown.length === 0 && h.p.class("none").children("Nothing by that name")
      ),
      h.footer(
        model.note !== "" && h.p.attr("role", "status").children(model.note),
        h.button.attr("type", "button").on("click", MenuMessage.ClickedCopy()).children("Copy tuning"),
        h.button.attrs({ type: "button", disabled: changed === 0 ? "" : undefined })
          .on("click", MenuMessage.ClickedReset()).children(changed === 0 ? "Reset" : `Reset ${changed}`),
        h.button.attr("type", "button").on("click", MenuMessage.ClickedForget()).children("Clear saved data")
      )
    )
  }
})

export const Menu = MenuNoDeps.pipe(
  Component.provide(Layer.mergeAll(LoadTweaks.layer, SaveTweaks.layer, Act.layer, Paint.layer, ForgetAll.layer))
)
