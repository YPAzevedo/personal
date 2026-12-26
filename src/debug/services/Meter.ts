import { Context, Effect, Layer, Queue, Schema, Stream } from "effect"

export const Reading = Schema.Struct({
  fps: Schema.Number,
  draws: Schema.Number,
  triangles: Schema.Number
})
export type Reading = typeof Reading.Type

const EVERY = 500 // ms between readings

/** Counts what the page draws. WebGL has no counter of its own, so its draw calls are wrapped, once. */
export class Meter extends Context.Service<Meter, {
  readonly readings: Stream.Stream<Reading>
}>()("goyago/debug/Meter") {
  static readonly layer = Layer.sync(Meter, () => {
    const count = { draws: 0, triangles: 0 }
    const { prototype } = WebGL2RenderingContext
    const { drawArrays, drawElements } = prototype
    prototype.drawArrays = function(mode, first, vertices) {
      count.draws++
      count.triangles += vertices / 3
      return drawArrays.call(this, mode, first, vertices)
    }
    prototype.drawElements = function(mode, vertices, type, offset) {
      count.draws++
      count.triangles += vertices / 3
      return drawElements.call(this, mode, vertices, type, offset)
    }
    return Meter.of({
      readings: Stream.callback<Reading>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const state = { request: 0, frames: 0, since: performance.now() }
            Object.assign(count, { draws: 0, triangles: 0 })
            const tick = (now: number) => {
              state.request = requestAnimationFrame(tick)
              state.frames++
              const passed = now - state.since
              if (passed < EVERY) return
              Queue.offerUnsafe(queue, {
                fps: Math.round((state.frames * 1000) / passed),
                draws: Math.round(count.draws / state.frames),
                triangles: Math.round(count.triangles / state.frames)
              })
              Object.assign(count, { draws: 0, triangles: 0 })
              Object.assign(state, { frames: 0, since: now })
            }
            state.request = requestAnimationFrame(tick)
            return state
          }),
          (state) => Effect.sync(() => cancelAnimationFrame(state.request))
        ).pipe(Effect.asVoid)
      )
    })
  })
}
