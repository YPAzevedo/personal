import { Context, Effect, Layer, PubSub, Stream } from "effect"
import type { Scene } from "#domain/Scene"
import { Stage, type StageFact } from "../../stage/services/Stage.ts"

/** Works the app from outside, through the same door the room uses: facts go in, scenes come out. */
export class Remote extends Context.Service<Remote, {
  readonly scene: () => Scene | null
  readonly seen: (scene: Scene) => void
  readonly send: (facts: ReadonlyArray<StageFact>) => Effect.Effect<void>
  readonly sent: Stream.Stream<StageFact>
}>()("goyago/debug/Remote") {
  static readonly layer = Layer.effect(
    Remote,
    Effect.gen(function*() {
      const facts = yield* PubSub.unbounded<StageFact>()
      let scene: Scene | null = null
      return Remote.of({
        scene: () => scene,
        seen: (next) => {
          scene = next
        },
        send: (all) => Effect.asVoid(PubSub.publishAll(facts, all)),
        sent: Stream.fromPubSub(facts)
      })
    })
  )

  /** The real stage, with the remote's facts among its own. */
  static readonly stage = Layer.effect(
    Stage,
    Effect.gen(function*() {
      const stage = yield* Stage
      const remote = yield* Remote
      return Stage.of({
        ...stage,
        attach: (canvas, site, scenes) =>
          stage.attach(canvas, site, Stream.tap(scenes, (scene) => Effect.sync(() => remote.seen(scene)))).pipe(
            Stream.merge(remote.sent)
          )
      })
    })
  ).pipe(Layer.provide(Stage.layer))
}
