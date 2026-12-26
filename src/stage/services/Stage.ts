import { Context, Effect, Layer, Option, Queue, type Scope, Schema, Stream } from "effect"
import { UiSchema } from "effect/ui"
import type { Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import type { Site } from "#site"
import type { Drawing } from "../drawing/Drawing.ts"
import { Dials } from "./Dials.ts"

/** What the room reports: facts only. What they mean is for `update` to decide. */
export const stageFacts = {
  StartedStage: {},
  FailedStartStage: { reason: Schema.String },
  TappedTarget: { target: Target },
  TappedBesideFront: { step: Schema.Number },
  TappedNothing: {},
  TurnedRing: { front: Schema.Number },
  FlickedFront: {},
  ChangedScreenAction: { action: Schema.NullOr(Schema.String) },
  AnnouncedOnScreen: { text: Schema.String },
  FoundSignal: {},
  FinishedPinball: { score: Schema.Number }
}
export const StageFact = UiSchema.TaggedEnum(stageFacts)
export type StageFact = typeof StageFact.Type

export class StageUnavailable extends Schema.TaggedError<StageUnavailable>()("StageUnavailable", {
  cause: Schema.Defect()
}) {}

/** Three.js and the models are most of the site, so they load on their own while the page is already usable. */
const loadDrawing = Effect.tryPromise({
  try: () => import("../drawing/Drawing.ts"),
  catch: (cause) => new StageUnavailable({ cause })
})

export interface PinOptions {
  readonly target: Target
  readonly disabled: boolean
  readonly strip: readonly [number, number] | null
}

/** The 3D room. It lives as long as its canvas, and the pins as long as their elements. */
export class Stage extends Context.Service<Stage, {
  readonly attach: (
    canvas: HTMLCanvasElement,
    site: Site,
    scenes: Stream.Stream<Scene>
  ) => Stream.Stream<StageFact, StageUnavailable>
  /** Keeps an element exactly over an object, and makes that object pressable. */
  readonly pin: (element: HTMLElement, options: PinOptions) => Effect.Effect<void, never, Scope.Scope>
  readonly pressScreen: Effect.Effect<void>
  /** One press of a flipper, for whoever can't hold it down. */
  readonly flip: (side: "left" | "right") => Effect.Effect<void>
  readonly launchBall: Effect.Effect<void>
}>()("goyago/stage/Stage") {
  static readonly layer = Layer.effect(Stage, Effect.gen(function*() {
    const { read } = yield* Dials
    const pins = new Map<HTMLElement, PinOptions>()
    let drawing: Drawing | null = null

    return Stage.of({
      attach: (canvas, site, scenes) =>
        Stream.callback<StageFact, StageUnavailable>(Effect.fnUntraced(function*(facts) {
          const report = (fact: StageFact) => Queue.offerUnsafe(facts, fact)
          const { Drawing, loadLettering } = yield* loadDrawing
          // painting everything twice is worse than a short wait, but a slow font must not hold up the room
          const lettering = loadLettering()
          const inTime = yield* Effect.promise(() => lettering.catch(() => {})).pipe(Effect.timeoutOption("700 millis"))
          const late = Option.isNone(inTime) ? lettering : null
          const room = yield* Effect.acquireRelease(
            Effect.try({
              try: () => new Drawing(canvas, site, read, pins, report, late),
              catch: (cause) => new StageUnavailable({ cause })
            }),
            (room) =>
              Effect.sync(() => {
                drawing = null
                room.dispose()
              })
          )
          drawing = room
          report(StageFact.StartedStage())
          yield* Stream.runForEach(scenes, (scene) => Effect.sync(() => room.show(scene)))
        })),
      pin: (element, options) =>
        Effect.acquireRelease(
          Effect.sync(() => void pins.set(element, options)),
          () => Effect.sync(() => pins.delete(element))
        ),
      pressScreen: Effect.sync(() => drawing?.pressScreen()),
      flip: (side) => Effect.sync(() => drawing?.pinball.flip(side)),
      launchBall: Effect.sync(() => drawing?.pinball.launch())
    })
  }))
}
