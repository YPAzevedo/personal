import { Context, Effect, Layer, Schema } from "effect"
import { Shelf } from "#domain/Cartridge"

export class WorkshopError extends Schema.TaggedError<WorkshopError>()("WorkshopError", { reason: Schema.String }) {}

/** What the studio's server sends: the shelf as it is on disk, and who makes these games. */
export const Opened = Schema.Struct({ shelf: Shelf, owner: Schema.String })

/** Where the shelf is kept between sessions: `content/shelf.json`, through the studio's server. */
export class Workshop extends Context.Service<Workshop, {
  readonly open: Effect.Effect<typeof Opened.Type, WorkshopError>
  readonly save: (shelf: Shelf) => Effect.Effect<void, WorkshopError>
}>()("goyago/studio/Workshop") {
  static readonly layer = Layer.sync(Workshop, () => {
    const ask = (init?: RequestInit) =>
      Effect.tryPromise({
        try: async () => {
          const response = await fetch("/shelf", init)
          if (!response.ok) throw new Error(await response.text())
          return response
        },
        catch: (cause) => new WorkshopError({ reason: cause instanceof Error ? cause.message : String(cause) })
      })
    return Workshop.of({
      open: ask().pipe(
        Effect.flatMap((response) => Effect.promise(() => response.json())),
        Effect.flatMap(Schema.decodeUnknownEffect(Opened)),
        Effect.catchTag("SchemaError", (error) => Effect.fail(new WorkshopError({ reason: error.message })))
      ),
      save: (shelf) => Effect.asVoid(ask({ method: "PUT", body: JSON.stringify(shelf) }))
    })
  })
}
