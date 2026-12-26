import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import { Site } from "#site"
import { Stage, StageFact } from "./services/Stage.ts"

/** Draws the scene on a canvas for as long as the canvas lives. */
export const DrawRoom = Mount.makeStream(
  "DrawRoom",
  { args: { site: Site, scene: Scene } },
  (canvas: HTMLCanvasElement, { site }, changes) =>
    Stream.unwrap(Effect.map(Stage, (stage) => stage.attach(canvas, site, Stream.map(changes, ({ scene }) => scene)))).pipe(
      Stream.catchTag("StageUnavailable", (error) =>
        Stream.fromEffect(
          Effect.logWarning("The 3D room can't start", error).pipe(
            Effect.as(StageFact.FailedStartStage({ reason: String(error.cause) }))
          )
        ))
    )
)

/** Lays an element over an object in the room. */
export const PinToTarget = Mount.make(
  "PinToTarget",
  {
    args: {
      target: Target,
      disabled: Schema.Boolean,
      strip: Schema.NullOr(Schema.Tuple([Schema.Number, Schema.Number]))
    }
  },
  (element: HTMLElement, _args, changes) =>
    Effect.gen(function*() {
      const stage = yield* Stage
      yield* Stream.runForEach(changes, (options) => stage.pin(element, options)).pipe(Effect.forkScoped)
      return Component.noop
    })
)
