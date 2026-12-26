import { Context, Layer } from "effect"
import type { Tuning } from "#domain/Tuning"
import { tuning } from "#site"

/** Where the room reads its tuning, every frame. On the site it never changes; the debug build has its own layer that can. */
export class Dials extends Context.Service<Dials, {
  readonly read: () => Tuning
}>()("goyago/stage/Dials") {
  static readonly layer = Layer.succeed(Dials, { read: () => tuning })
}
