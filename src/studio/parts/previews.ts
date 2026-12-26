import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { Cartridge } from "#domain/Cartridge"
import { type Box, Design, whole } from "#domain/Design"
import { LETTERING, paintLabel } from "../../stage/drawing/art/paint.ts"
import { pix } from "../../stage/drawing/canvas.js"
import { drawableOf } from "../../stage/drawing/drawable.ts"
import { labelSize } from "../../stage/drawing/models/shells.ts"
import { programFor } from "../../stage/drawing/screen/programs.js"
import { boxAt, dragged, type Grip, layerAt } from "../board.ts"
import { Path, StudioMessage } from "../message.ts"
import { get, type Tree } from "../tree.ts"
import { makeTurntable } from "./turntable.ts"

/** A cartridge, dressed. Every preview shows one of these. */
const Dressed = { cartridge: Cartridge, design: Design, index: Schema.Number, owner: Schema.String }
const SHARP = 3 // the label is painted at three times the size it has in the room

const lettering = Effect.promise(() => Promise.all(LETTERING.map((font) => document.fonts.load(font))).catch(() => []))

/** The label, flat, exactly as the cartridge will have it. */
export const FlatLabel = Mount.make("FlatLabel", { args: Dressed }, (canvas: HTMLCanvasElement, _args, changes) =>
  lettering.pipe(
    Effect.andThen(Stream.runForEach(changes, (dressed) =>
      Effect.sync(() => {
        const { h, w } = labelSize(dressed.design.shell, 320)
        Object.assign(canvas, { width: w * SHARP, height: h * SHARP })
        const g = canvas.getContext("2d")!
        g.scale(SHARP, SHARP)
        paintLabel(g, w, h, dressed)
      }))),
    Effect.forkScoped,
    Effect.as(Component.noop)
  ))

/** The cartridge itself, turning, until someone takes hold of it. */
export const Turntable = Mount.make("Turntable", { args: Dressed }, (canvas: HTMLCanvasElement, _args, changes) =>
  Effect.gen(function*() {
    yield* lettering
    const table = yield* Effect.acquireRelease(Effect.sync(() => makeTurntable(canvas)), (table) => Effect.sync(table.dispose))
    yield* Stream.runForEach(changes, ({ cartridge, design, index, owner }) =>
      Effect.sync(() => table.put(drawableOf(cartridge, index, design), owner)))
  }).pipe(
    Effect.catchCause((cause) => Effect.logWarning("No 3D preview", cause)),
    Effect.forkScoped,
    Effect.as(Component.noop)
  ))

/** What it puts on the TV. A click is a press of the screen. */
export const OnScreen = Mount.make("OnScreen", { args: Dressed }, (canvas: HTMLCanvasElement, _args, changes) =>
  Effect.gen(function*() {
    yield* lettering
    const g = canvas.getContext("2d")!
    const env = { still: () => false, now: () => performance.now(), owner: () => "", say: () => {}, beep: () => {} }
    const state = { request: 0, program: null as ReturnType<typeof programFor> | null }
    const press = () => state.program?.press?.(performance.now())
    const draw = () => {
      state.request = requestAnimationFrame(draw)
      state.program?.draw(g, pix(g), performance.now())
    }
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        canvas.addEventListener("click", press)
        draw()
      }),
      () =>
        Effect.sync(() => {
          canvas.removeEventListener("click", press)
          cancelAnimationFrame(state.request)
        })
    )
    yield* Stream.runForEach(changes, ({ cartridge, design, index }) =>
      Effect.sync(() => {
        state.program = programFor(drawableOf(cartridge, index, design), env)
      }))
  }).pipe(Effect.forkScoped, Effect.as(Component.noop)))

/** Picks, moves and stretches layers right on the label. */
export const Handling = Mount.makeStream(
  "Handling",
  { args: { design: Design, name: Schema.String, layer: Path } },
  (board: HTMLElement, first, changes) =>
    Stream.callback<StudioMessage>(Effect.fnUntraced(function*(messages) {
      let now = first
      let drag: Drag | null = null
      const send = (message: StudioMessage) => Queue.offerUnsafe(messages, message)

      const spot = ({ clientX, clientY }: PointerEvent) => {
        const { height, left, top, width } = board.getBoundingClientRect()
        return { x: ((clientX - left) / width) * 100, y: ((clientY - top) / height) * 100 }
      }
      const take = (layer: typeof Path.Type, grip: Grip, from: { readonly x: number; readonly y: number }) => {
        const { layers } = now.design
        const at = get(layers as unknown as Tree, [...layer, "at"]) as unknown as Box | undefined
        if (at === undefined) return
        drag = { layer, grip, from, at, inside: boxAt(layers, layer.slice(0, -2)) ?? whole, moved: false }
      }

      const listeners = yield* Effect.acquireRelease(
        Effect.sync(() => new AbortController()),
        (listeners) => Effect.sync(() => listeners.abort())
      )
      board.addEventListener("pointerdown", (event) => {
        const from = spot(event)
        const { layers } = now.design
        board.setPointerCapture(event.pointerId)
        if ((event.target as HTMLElement).dataset["grip"] === "stretch") return take(now.layer, "stretch", from)
        // what is picked already is moved, whatever is on top of it
        if (covers(boxAt(layers, now.layer), from)) return take(now.layer, "move", from)
        const layer = layerAt(layers, from.x, from.y)
        if (layer === null) return
        send(StudioMessage.PickedLayer({ layer }))
        // a background is under everything, so only a second press takes hold of it
        if (!isWhole(boxAt(layers, layer))) take(layer, "move", from)
      }, listeners)
      board.addEventListener("pointermove", (event) => {
        if (drag === null) return
        const { x, y } = spot(event)
        const [dx, dy] = [x - drag.from.x, y - drag.from.y]
        if (!drag.moved && Math.hypot(dx, dy) < SLOP) return
        drag.moved = true
        const value = dragged(drag.at, drag.grip, dx, dy, drag.inside)
        send(StudioMessage.Changed({ path: ["designs", now.name, "layers", ...drag.layer, "at"], value }))
      }, listeners)
      board.addEventListener("pointerup", (event) => {
        const { x, y } = spot(event)
        const clicked = drag !== null && !drag.moved && drag.grip === "move"
        const layer = clicked ? layerAt(now.design.layers, x, y) : null
        drag = null
        if (layer !== null) send(StudioMessage.PickedLayer({ layer }))
      }, listeners)

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          now = next
        }))
    }))
)

const SLOP = 0.6 // percent of the label a press may wander and still be a click

interface Drag {
  readonly layer: typeof Path.Type
  readonly grip: Grip
  readonly from: { readonly x: number; readonly y: number }
  readonly at: Box
  readonly inside: Box
  moved: boolean
}

const covers = (box: Box | null, { x, y }: { readonly x: number; readonly y: number }) =>
  box !== null && x >= box[0] && y >= box[1] && x <= box[0] + box[2] && y <= box[1] + box[3]
const isWhole = (box: Box | null) => box !== null && box[2] >= 98 && box[3] >= 98
