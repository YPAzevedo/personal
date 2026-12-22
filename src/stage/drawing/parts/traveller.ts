import type { Object3D, Quaternion, Vector3 } from "three"
import { ease } from "../canvas.js"
import type { Frame } from "../frame.ts"

export interface Pose {
  readonly p: Vector3
  readonly q: Quaternion
  readonly scale?: number
}

export interface Trip {
  readonly ms: number
  readonly delay?: number
  readonly arc?: number
  readonly spin?: number
  readonly easeIn?: boolean
  /** Leaves and arrives from above, by this much: over the rim of the box. */
  readonly lift?: readonly [number, number]
}

/** Takes an object to a pose, then keeps it there. The pose may itself be moving. */
export class Traveller {
  private pose: (() => Pose) | null = null
  private trip: Trip & { readonly t0: number; readonly p0: Vector3; readonly q0: Quaternion } | null = null

  constructor(private readonly object: Object3D) {}

  get travelling() {
    return this.trip !== null
  }

  go(pose: () => Pose, trip: Trip, now: number) {
    this.pose = pose
    this.trip = trip.ms > 0
      ? { ...trip, t0: now + (trip.delay ?? 0), p0: this.object.position.clone(), q0: this.object.quaternion.clone() }
      : null
  }

  frame({ dt, now }: Pick<Frame, "dt" | "now">) {
    if (this.pose === null) return
    const { object, trip } = this
    const goal = this.pose()
    const scale = goal.scale ?? 1
    if (trip === null) {
      object.position.copy(goal.p)
      object.quaternion.copy(goal.q)
      object.scale.setScalar(scale)
      return
    }
    const k = Math.max(0, Math.min(1, (now - trip.t0) / trip.ms))
    const e = trip.easeIn === true ? k * k : ease(k)
    if (trip.lift === undefined) {
      object.position.lerpVectors(trip.p0, goal.p, e)
      object.position.y += (trip.arc ?? 0) * Math.sin(Math.PI * e)
    } else {
      const u = 1 - e
      const up = trip.p0.clone().setY(trip.p0.y + trip.lift[0])
      const over = goal.p.clone().setY(goal.p.y + trip.lift[1])
      object.position.copy(trip.p0).multiplyScalar(u * u * u)
        .addScaledVector(up, 3 * u * u * e).addScaledVector(over, 3 * u * e * e).addScaledVector(goal.p, e * e * e)
    }
    object.quaternion.slerpQuaternions(trip.q0, goal.q, e)
    if (trip.spin !== undefined) object.rotateY(Math.sin(Math.PI * e) * trip.spin)
    object.scale.setScalar(object.scale.x + (scale - object.scale.x) * Math.min(1, dt * 8))
    if (k >= 1) this.trip = null
  }
}
