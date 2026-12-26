import { Context, Effect, Layer, Option, Schema } from "effect"
import { KeyValueStore } from "effect/persistence"

const PAUSED = "ambient-paused"
const BEST = "pinball-best"

/**
 * What a visitor chose, kept between visits. A browser that refuses storage
 * (a private window) only forgets the choice, so failures are logged, not raised.
 */
export class Preferences extends Context.Service<Preferences, {
  readonly paused: Effect.Effect<boolean>
  readonly setPaused: (paused: boolean) => Effect.Effect<void>
  readonly pinballBest: Effect.Effect<number>
  readonly setPinballBest: (score: number) => Effect.Effect<void>
}>()("goyago/preferences/Preferences") {
  static readonly layer = Layer.effect(
    Preferences,
    Effect.gen(function*() {
      const keyValues = yield* KeyValueStore.KeyValueStore
      const store = KeyValueStore.toSchemaStore(keyValues, Schema.Boolean)
      const scores = KeyValueStore.toSchemaStore(keyValues, Schema.Number)
      const setPaused = Effect.fn("Preferences.setPaused")(
        function*(paused: boolean) {
          yield* store.set(PAUSED, paused)
        },
        Effect.catch((error) => Effect.logDebug("Preference not saved", error))
      )
      const setPinballBest = Effect.fn("Preferences.setPinballBest")(
        function*(score: number) {
          yield* scores.set(BEST, score)
        },
        Effect.catch((error) => Effect.logDebug("Score not saved", error))
      )
      return Preferences.of({
        paused: store.get(PAUSED).pipe(
          Effect.map(Option.getOrElse(() => false)),
          Effect.catch((error) => Effect.logDebug("Preference not read", error).pipe(Effect.as(false)))
        ),
        setPaused,
        pinballBest: scores.get(BEST).pipe(
          Effect.map(Option.getOrElse(() => 0)),
          Effect.catch((error) => Effect.logDebug("Score not read", error).pipe(Effect.as(0)))
        ),
        setPinballBest
      })
    })
  )
}
