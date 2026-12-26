import { Effect, Layer, Schema } from "effect"
import { Command, Component, Mount } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { BOX_HOLDS, type Cartridge, Shelf } from "#domain/Cartridge"
import type { Design, Layer as LabelLayer } from "#domain/Design"
import { boxAt } from "./board.ts"
import { cartridgeFields, designFields, layerFields, newCartridge, newDesign, newLayer, newRow, rowFields } from "./fields.ts"
import { Path, StudioMessage } from "./message.ts"
import { form, typed } from "./parts/form.ts"
import { adder, type Entry, list } from "./parts/list.ts"
import { FlatLabel, Handling, OnScreen, Turntable } from "./parts/previews.ts"
import { Workshop } from "./services/Workshop.ts"
import { change, get, insert, move, type Path as TreePath, parentOf, placeOf, remove, set, sibling, type Tree, without } from "./tree.ts"

const Model = Schema.Struct({
  shelf: Schema.NullOr(Shelf),
  /** The shelf as it is on disk. */
  saved: Schema.NullOr(Shelf),
  past: Schema.Array(Shelf),
  future: Schema.Array(Shelf),
  /** What the last edit changed, so that dragging a slider is undone in one step. */
  editing: Schema.String,
  owner: Schema.String,
  /** Which cartridge is on the bench. */
  cartridge: Schema.Number,
  /** Which layer of its design is picked: `[2, "layers", 0]` is the first in the third. */
  layer: Path,
  note: Schema.String
})
type Model = typeof Model.Type

export class LoadShelf extends Command.Service<LoadShelf>()("studio/LoadShelf", { success: StudioMessage }) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const workshop = yield* Workshop
    return () =>
      workshop.open.pipe(
        Effect.map((opened) => StudioMessage.CompletedLoad(opened)),
        Effect.catch(({ reason }) => Effect.succeed(StudioMessage.FailedLoad({ reason })))
      )
  }))
}

export class SaveShelf extends Command.Service<SaveShelf>()("studio/SaveShelf", {
  args: { shelf: Shelf },
  success: StudioMessage,
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const workshop = yield* Workshop
    return ({ shelf }) =>
      workshop.save(shelf).pipe(
        Effect.as(StudioMessage.CompletedSave({ shelf })),
        Effect.catch(({ reason }) => Effect.succeed(StudioMessage.FailedSave({ reason })))
      )
  }))
}

const StudioDef = Html.component({ name: "Studio", model: Model, message: StudioMessage })

// ── what is on the bench ─────────────────────────────────────────────────

interface Bench {
  readonly shelf: Shelf
  readonly index: number
  readonly cartridge: Cartridge
  readonly design: Design
}

const benchOf = ({ cartridge: index, shelf }: Model): Bench | null => {
  const cartridge = shelf?.cartridges[index]
  const design = cartridge === undefined ? undefined : shelf?.designs[cartridge.design]
  return shelf === null || cartridge === undefined || design === undefined ? null : { shelf, index, cartridge, design }
}

/** The picked layer, unless an undo or another design took it away. */
const pickedIn = ({ design }: Bench, layer: TreePath) =>
  layer.length === 0 ? undefined : get(design.layers as unknown as Tree, layer) as unknown as LabelLayer | undefined

const layersPath = ({ cartridge }: Bench): TreePath => ["designs", cartridge.design, "layers"]
const isLayer = (path: TreePath) => path[0] === "designs" && (path.length === 2 || path.at(-2) === "layers")
/** Where a layer is in its design, given where it is on the shelf. The design itself is `[]`. */
const inDesign = (path: TreePath): TreePath => path.slice(3)
const isCartridge = (path: TreePath) => path[0] === "cartridges" && path.length === 2

/** A name nobody has yet: `silver`, then `silver 2`. */
export const freshName = (wanted: string, taken: ReadonlyArray<string>, join: string) => {
  const base = wanted.replace(/[ -]\d+$/, "")
  for (let n = 2, name = wanted;; name = `${base}${join}${n++}`) if (!taken.includes(name)) return name
}
const freshId = (wanted: string, { cartridges }: Shelf) =>
  freshName(wanted, cartridges.map(({ id }) => id), "-")

// ── editing ──────────────────────────────────────────────────────────────

/** Every edit comes through here. One that would leave the shelf broken is not made. */
const edit = (how: (shelf: Tree) => Tree, editing = "") =>
  StudioDef.update(($) => {
    const { future, past, shelf } = $.model
    if (shelf === null) return $.model
    const next = how(shelf as unknown as Tree)
    if (!Schema.is(Shelf)(next)) return $.evolve({ note: "That can't be done" })
    const goesOn = editing !== "" && editing === $.model.editing
    return $.evolve({
      shelf: next,
      past: goesOn ? past : [...past.slice(-199), shelf],
      future: goesOn && future.length === 0 ? future : [],
      editing,
      note: ""
    })
  })

const goBack = (from: "past" | "future") =>
  StudioDef.update(($) => {
    const to = from === "past" ? "future" : "past"
    const shelf = $.model[from].at(-1)
    if (shelf === undefined || $.model.shelf === null) return $.model
    return $.evolve({
      shelf,
      [from]: $.model[from].slice(0, -1),
      [to]: [...$.model[to], $.model.shelf],
      cartridge: Math.min($.model.cartridge, shelf.cartridges.length - 1),
      editing: ""
    })
  })

/** Keeps hold of the same cartridge or layer when the things around it move. */
const follow = (path: TreePath) =>
  StudioDef.update(($) =>
    isLayer(path) ? $.evolve({ layer: inDesign(path) }) : isCartridge(path) ? $.evolve({ cartridge: Math.max(0, placeOf(path)), layer: [] }) : $.model
  )

const takeOut = (path: TreePath) =>
  StudioDef.update(($) => {
    const { cartridge, shelf } = $.model
    if (isCartridge(path) && shelf?.cartridges.length === 1) return $.evolve({ note: "A shelf needs a cartridge" })
    const taken = edit((shelf) => remove(shelf, path))
    // a removed layer leaves the group it was in picked; a removed cartridge, the one before it
    if (isLayer(path)) return $.combine(taken, follow(parentOf(parentOf(path))))
    return isCartridge(path) && placeOf(path) <= cartridge
      ? $.combine(taken, follow(["cartridges", cartridge - 1]))
      : $.combine(taken)
  })

const duplicate = (path: TreePath) =>
  StudioDef.update(($) => {
    const { shelf } = $.model
    const value = shelf === null ? undefined : get(shelf as unknown as Tree, path)
    if (shelf === null || value === undefined) return $.model
    const copy = isCartridge(path) ? set(value, ["id"], freshId((value as unknown as Cartridge).id, shelf)) : value
    return $.combine(edit((shelf) => insert(shelf, sibling(path, 1), copy)), follow(sibling(path, 1)))
  })

/** Puts another design under a new name on the cartridge on the bench. */
const wear = (name: string, how: (shelf: Tree, from: string) => Tree) =>
  StudioDef.update(($) => {
    const bench = benchOf($.model)
    if (bench === null) return $.model
    const { cartridge, index } = bench
    return $.combine(edit((shelf) => set(how(shelf, cartridge.design), ["cartridges", index, "design"], name)))
  })

const wearersOf = (shelf: Shelf, design: string) => shelf.cartridges.filter((cartridge) => cartridge.design === design)

// ── view ─────────────────────────────────────────────────────────────────

const layerEntries = (h: Html.H<StudioMessage>, layers: ReadonlyArray<LabelLayer>, path: TreePath, picked: string): ReadonlyArray<Entry> =>
  layers.map((layer, i) => {
    const at = [...path, i]
    return {
      title: layer.name,
      note: layer._tag,
      pick: { message: StudioMessage.PickedLayer({ layer: inDesign(at) }), picked: JSON.stringify(inDesign(at)) === picked },
      ...(layer._tag === "Group"
        ? { body: list(h, [...at, "layers"], layerEntries(h, layer.layers, [...at, "layers"], picked), { frontFirst: true }) }
        : {})
    }
  })

const button = (h: Html.H<StudioMessage>, label: string, message: StudioMessage, enabled = true) =>
  h.button.attrs({ type: "button", disabled: enabled ? undefined : "" }).on("click", message).children(label)

/** The browser asks before leaving for as long as this is on the page. */
const AskBeforeLeaving = Mount.make("AskBeforeLeaving", {}, () =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const ask = (event: Event) => event.preventDefault()
      addEventListener("beforeunload", ask)
      return ask
    }),
    (ask) => Effect.sync(() => removeEventListener("beforeunload", ask))
  ).pipe(Effect.as(Component.noop)))

const bar = StudioDef.fragment((h, model: Model) => {
  const dirty = JSON.stringify(model.shelf) !== JSON.stringify(model.saved)
  return h.header.class("bar").children(
    h.h1("Cartridge studio"),
    h.p.attr("role", "status").children(model.note),
    button(h, "Undo", StudioMessage.PressedUndo(), model.past.length > 0),
    button(h, "Redo", StudioMessage.PressedRedo(), model.future.length > 0),
    dirty
      ? h.button.key("save").class("save").attr("type", "button").onMount(AskBeforeLeaving())
        .on("click", StudioMessage.PressedSave()).children("Save")
      : h.button.key("saved").attrs({ type: "button", disabled: "" }).children("Saved"),
    h.a.attrs({ href: "/room", target: "room" }).children("Open the room")
  )
})

const cartridgePanel = StudioDef.fragment((h, bench: Bench) => {
  const { cartridge, index, shelf } = bench
  const path = ["cartridges", index]
  const rows = [...path, "rows"]
  return h.aside.class("panel").attr("aria-label", "Cartridges").children(
    h.h2("Cartridges"),
    list(h, ["cartridges"], shelf.cartridges.map((each, i) => ({
      title: each.title,
      note: i < BOX_HOLDS ? each.design : "not in the box",
      color: each.color,
      pick: { message: StudioMessage.PickedCartridge({ index: i }), picked: i === index }
    }))),
    h.div.class("adder").children(
      h.button.class("chip").attr("type", "button").on("click", StudioMessage.AddedCartridge()).children("+ New cartridge")
    ),
    h.p.class("aside").children(`The first ${BOX_HOLDS} are in the box on the desk.`),
    h.h2(cartridge.title),
    form(h, cartridgeFields(Object.keys(shelf.designs)), cartridge as unknown as Tree, path),
    h.h2("What it says"),
    list(h, rows, cartridge.rows.map((row, i) => ({
      title: row._tag,
      body: form(h, rowFields[row._tag], row as unknown as Tree, [...rows, i])
    }))),
    adder(h, rows, cartridge.rows.length, newRow)
  )
})

const preview = StudioDef.fragment((h, { bench, layer, owner }: { readonly bench: Bench; readonly layer: TreePath; readonly owner: string }) => {
  const { cartridge, design, index } = bench
  const dressed = { cartridge, design, index, owner }
  const box = layer.length === 0 ? null : boxAt(design.layers, layer)
  return h.section.class("bench").attr("aria-label", "Preview").children(
    h.div.class("board").onMount(Handling({ design, name: cartridge.design, layer })).children(
      h.canvas.attrs({ role: "img", "aria-label": `Label of ${cartridge.title}` }).onMount(FlatLabel(dressed)),
      box !== null && h.div.class("handle").style({ left: `${box[0]}%`, top: `${box[1]}%`, width: `${box[2]}%`, height: `${box[3]}%` })
        .children(h.i.attr("data-grip", "stretch"))
    ),
    h.div.class("pair").children(
      h.figure(
        h.canvas.class("turntable").attrs({ role: "img", "aria-label": `${cartridge.title}, in 3D` }).onMount(Turntable(dressed)),
        h.figcaption("Drag to turn")
      ),
      h.figure(
        h.canvas.class("tv").attrs({ role: "img", "aria-label": `${cartridge.title}, on the TV`, width: "320", height: "240" }).onMount(OnScreen(dressed)),
        h.figcaption("On the TV. Click for the next page")
      )
    )
  )
})

const designPanel = StudioDef.fragment((h, { bench, layer }: { readonly bench: Bench; readonly layer: TreePath }) => {
  const { cartridge, design, shelf } = bench
  const path = layersPath(bench)
  const others = wearersOf(shelf, cartridge.design).filter((each) => each !== cartridge)
  const picked = pickedIn(bench, layer)
  // new layers go into the picked group, or beside the picked layer
  const home = picked?._tag === "Group" ? [...path, ...layer, "layers"] : [...path, ...parentOf(layer)]
  const end = (get(shelf as unknown as Tree, home) as ReadonlyArray<Tree>).length
  return h.aside.class("panel").attr("aria-label", "Design").children(
    h.h2("Design"),
    h.label.class("field").children(
      h.span("Name"),
      typed(h, cartridge.design, "Design name", (name) => StudioMessage.RenamedDesign({ name }))
    ),
    form(h, designFields, design as unknown as Tree, ["designs", cartridge.design]),
    others.length > 0 && h.p.class("aside").children(`${others.map(({ title }) => title).join(", ")} will change too. Copy it to change this one alone.`),
    h.div.class("adder").children(
      h.button.class("chip").attr("type", "button").on("click", StudioMessage.CopiedDesign()).children("Copy design"),
      h.button.class("chip").attrs({ type: "button", disabled: others.length > 0 || Object.keys(shelf.designs).length < 2 ? "" : undefined })
        .on("click", StudioMessage.RemovedDesign()).children("Remove design")
    ),
    h.h2("Layers"),
    list(h, path, layerEntries(h, design.layers, path, JSON.stringify(layer)), { frontFirst: true }),
    adder(h, home, end, newLayer as unknown as Parameters<typeof adder>[3]),
    picked !== undefined && h.div.key(JSON.stringify(layer)).children(
      h.h2(picked.name),
      form(h, layerFields[picked._tag], picked as unknown as Tree, [...path, ...layer])
    )
  )
})

export const StudioNoDeps = StudioDef.make({
  init: ($) =>
    $.set({ shelf: null, saved: null, past: [], future: [], editing: "", owner: "", cartridge: 0, layer: [], note: "Opening" })
      .run(LoadShelf.make()),
  update: {
    Changed: ($, { path, value }) => $.combine(edit((shelf) => set(shelf, path, value as Tree), JSON.stringify(path))),
    Added: ($, { path, value }) => $.combine(edit((shelf) => insert(shelf, path, value as Tree)), follow(path)),
    Copied: ($, { path }) => $.combine(duplicate(path)),
    Moved: ($, { path, step }) => $.combine(edit((shelf) => move(shelf, path, step)), follow(sibling(path, step))),
    Removed: ($, { path }) => $.combine(takeOut(path)),

    PickedCartridge: ($, { index }) => $.evolve({ cartridge: index, layer: [], editing: "" }),
    PickedLayer: ($, { layer }) => $.evolve({ layer, editing: "" }),
    Nudged: ($, { dx, dy }) => {
      const bench = benchOf($.model)
      if (bench === null || $.model.layer.length === 0) return $.model
      const path = [...layersPath(bench), ...$.model.layer, "at"]
      const by = [dx, dy, 0, 0]
      return $.combine(edit((shelf) => change(shelf, path, (at) => (at as ReadonlyArray<number>).map((value, i) => value + by[i]!)), `nudge${JSON.stringify(path)}`))
    },
    PressedDelete: ($) => {
      const bench = benchOf($.model)
      return bench === null || $.model.layer.length === 0 ? $.model : $.combine(takeOut([...layersPath(bench), ...$.model.layer]))
    },

    AddedCartridge: ($) => {
      const bench = benchOf($.model)
      if (bench === null) return $.model
      const { cartridges } = bench.shelf
      const made = newCartridge(freshId("new-game", bench.shelf), bench.cartridge.design)
      return $.combine(
        edit((shelf) => insert(shelf, ["cartridges", cartridges.length], made as unknown as Tree)),
        follow(["cartridges", cartridges.length])
      )
    },
    CopiedDesign: ($) => {
      const bench = benchOf($.model)
      if (bench === null) return $.model
      const name = freshName(bench.cartridge.design, Object.keys(bench.shelf.designs), " ")
      return $.combine(wear(name, (shelf, from) => set(shelf, ["designs", name], get(shelf, ["designs", from]) ?? newDesign as unknown as Tree)))
    },
    RenamedDesign: ($, { name: typed }) => {
      const bench = benchOf($.model)
      const name = typed.trim()
      if (bench === null || name === bench.cartridge.design) return $.model
      if (name === "" || name in bench.shelf.designs) return $.evolve({ note: "Another design has that name" })
      const from = bench.cartridge.design
      return $.combine(edit((shelf) =>
        change(
          change(shelf, ["designs"], (designs) =>
            Object.fromEntries(Object.entries(designs as Readonly<Record<string, Tree>>).map(([key, design]) => [key === from ? name : key, design]))),
          ["cartridges"],
          (cartridges) => (cartridges as ReadonlyArray<Tree>).map((each) => get(each, ["design"]) === from ? set(each, ["design"], name) : each)
        )
      ))
    },
    RemovedDesign: ($) => {
      const bench = benchOf($.model)
      const other = bench === null ? undefined : Object.keys(bench.shelf.designs).find((name) => name !== bench.cartridge.design)
      return other === undefined
        ? $.model
        : $.combine(
          wear(other, (shelf, from) => change(shelf, ["designs"], (designs) => without(designs as { readonly [key: string]: Tree }, from))),
          StudioDef.update(($) => $.evolve({ layer: [] }))
        )
    },

    PressedUndo: ($) => $.combine(goBack("past")),
    PressedRedo: ($) => $.combine(goBack("future")),
    PressedSave: ($) => $.model.shelf === null ? $.model : $.evolve({ note: "Saving" }).run(SaveShelf.make({ shelf: $.model.shelf })),
    CompletedLoad: ($, { owner, shelf }) => $.evolve({ shelf, saved: shelf, owner, note: "" }),
    FailedLoad: ($, { reason }) => $.evolve({ note: `Can't open the shelf. ${reason}` }),
    CompletedSave: ($, { shelf }) => $.evolve({ saved: shelf, note: "Saved to content/shelf.json" }),
    FailedSave: ($, { reason }) => $.evolve({ note: `Not saved. ${reason}` })
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.shortcuts([
      { key: "s", mod: true, whileTyping: true, message: StudioMessage.PressedSave() },
      { key: "z", mod: true, shift: true, message: StudioMessage.PressedRedo() },
      { key: "z", mod: true, message: StudioMessage.PressedUndo() },
      ...(model.layer.length === 0 ? [] : [
        { key: "ArrowLeft", repeat: true, message: StudioMessage.Nudged({ dx: -1, dy: 0 }) },
        { key: "ArrowRight", repeat: true, message: StudioMessage.Nudged({ dx: 1, dy: 0 }) },
        { key: "ArrowUp", repeat: true, message: StudioMessage.Nudged({ dx: 0, dy: -1 }) },
        { key: "ArrowDown", repeat: true, message: StudioMessage.Nudged({ dx: 0, dy: 1 }) },
        { key: "Delete", message: StudioMessage.PressedDelete() },
        { key: "Backspace", message: StudioMessage.PressedDelete() },
        { key: "Escape", message: StudioMessage.PickedLayer({ layer: [] }) }
      ])
    ])
  ],
  view: (h, model) => {
    const now = benchOf(model)
    const layer = now === null || pickedIn(now, model.layer) === undefined ? [] : model.layer
    return h.main.class("studio").children(
      bar(h, model),
      now !== null && cartridgePanel(h, now),
      now !== null && preview(h, { bench: now, layer, owner: model.owner }),
      now !== null && designPanel(h, { bench: now, layer })
    )
  }
})

export const Studio = StudioNoDeps.pipe(Component.provide(Layer.mergeAll(LoadShelf.layer, SaveShelf.layer)))
