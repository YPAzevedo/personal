import type { Scene } from "#domain/Scene"
import type { PerspectiveCamera } from "three"
import type { Part } from "../frame.ts"
import { shotFor } from "../shots.ts"

/** How much the camera drifts and follows the pointer in each shot. */
const sway: Record<Scene["shot"], number> = { desk: 1, browse: 0.35, lamp: 0.3, play: 0.25, pinball: 0 }

export const makeCamera = (camera: PerspectiveCamera, options: {
  readonly pointer: () => { readonly x: number; readonly y: number }
  readonly steady: () => boolean
}): Part => {
  const { look, pos } = shotFor("desk", camera)
  let shot: Scene["shot"] = "desk"
  let cut = false
  return {
    show: (scene) => {
      shot = scene.shot
      cut = scene.reducedMotion
    },
    frame: ({ dt, now, still }) => {
      const goal = shotFor(shot, camera)
      if (!still) {
        const amount = shot === "play" && options.steady() ? 0 : sway[shot]
        const pointer = options.pointer()
        goal.pos.x += (pointer.x * 0.07 + Math.sin(now / 5000) * 0.02) * amount
        goal.pos.y += pointer.y * 0.04 * amount
      }
      const k = cut ? 1 : 1 - Math.exp(-dt * 2.4)
      pos.lerp(goal.pos, k)
      look.lerp(goal.look, k)
      camera.position.copy(pos)
      camera.lookAt(look)
      camera.updateMatrixWorld()
    }
  }
}
