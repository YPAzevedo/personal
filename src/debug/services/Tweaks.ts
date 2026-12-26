import { Context, Effect, Layer, Option, Schema } from "effect"
import { KeyValueStore } from "effect/persistence"
import { tuning } from "#site"
import { Dials } from "../../stage/services/Dials.ts"
import { type Changes, turned } from "../knobs.ts"

const KEY = "debug-tweaks"

/** What the menu has changed, kept between reloads. */
export class Tweaks extends Context.Service<Tweaks, {
  readonly get: Effect.Effect<Changes>
  readonly set: (changes: Changes) => Effect.Effect<void>
  /** The tuning with the changes made. */
  readonly read: Dials["Service"]["read"]
  /** Clears everything the site and the menu keep in this browser. */
  readonly forgetAll: Effect.Effect<void>
}>()("goyago/debug/Tweaks") {
  static readonly layer = Layer.effect(
    Tweaks,
    Effect.gen(function*() {
      const keyValues = yield* KeyValueStore.KeyValueStore
      const store = KeyValueStore.toSchemaStore(
        keyValues,
        Schema.Record(Schema.String, Schema.Union([Schema.Number, Schema.Boolean]))
      )
      let changes: Changes = yield* store.get(KEY).pipe(
        Effect.map(Option.getOrElse(() => ({}))),
        Effect.catch((error) => Effect.logWarning("Tweaks not read", error).pipe(Effect.as({})))
      )
      let now = turned(tuning, changes)
      return Tweaks.of({
        get: Effect.sync(() => changes),
        read: () => now,
        set: (next) =>
          Effect.suspend(() => {
            changes = next
            now = turned(tuning, next)
            return store.set(KEY, next)
          }).pipe(Effect.catch((error) => Effect.logWarning("Tweaks not saved", error))),
        forgetAll: keyValues.clear.pipe(Effect.catch((error) => Effect.logWarning("Nothing forgotten", error)))
      })
    })
  )

  /** The room's dials, turned by the menu. */
  static readonly dials = Layer.effect(Dials, Effect.map(Tweaks, ({ read }) => ({ read })))
}
