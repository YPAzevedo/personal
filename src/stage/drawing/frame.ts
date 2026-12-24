import type { Scene } from "#domain/Scene"
import type { Target } from "#domain/Target"
import type { Object3D } from "three"
import type { StageFact } from "../services/Stage.ts"

export interface Frame {
  readonly now: number
  readonly dt: number
  /** Nothing may move by itself. People can still move things. */
  readonly still: boolean
  /** Says that something which casts a shadow moved. Until then, shadows are not drawn again. */
  readonly castMoved: () => void
}

/** One thing in the room. It follows its own slice of the scene and knows no other part. */
export interface Part {
  readonly show?: (scene: Scene, before: Scene | null) => void
  readonly frame?: (frame: Frame) => void
}

export type Report = (fact: StageFact) => void

export interface Reach {
  /** What a pointer can hit. */
  readonly nodes: ReadonlyArray<Object3D>
  /** What the keyboard outline goes around, when that is smaller. */
  readonly frame?: ReadonlyArray<Object3D>
}

/** Which objects stand for a target. Parts fill it in; pins and the pointer read it. */
export interface Reachable {
  readonly set: (target: Target, reach: Reach) => void
  readonly get: (target: Target) => Reach | undefined
  /** The target under the pointer or the keyboard. */
  readonly isHot: (target: Target) => boolean
}

/** Moves `value` toward `goal`, at a rate that doesn't depend on the frame rate. */
export const approach = (value: number, goal: number, rate: number, dt: number) =>
  value + (goal - value) * Math.min(1, dt * rate)
