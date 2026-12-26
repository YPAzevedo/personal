import type { Light, Object3D, SpotLight } from "three"

/**
 * Shadows are the dearest thing in the room and almost never change, so each light
 * keeps the one it has until something that casts a shadow moves.
 */
export class Shadows {
  private readonly lights: ReadonlyArray<SpotLight>
  private readonly stale: Set<SpotLight>

  constructor(world: Object3D) {
    const lights: Array<SpotLight> = []
    world.traverse((object) => {
      const light = object as Light & SpotLight
      if (light.isSpotLight && light.castShadow) lights.push(light)
    })
    for (const { shadow } of lights) shadow.autoUpdate = false
    this.lights = lights
    this.stale = new Set(lights)
  }

  readonly disturb = () => {
    for (const light of this.lights) this.stale.add(light)
  }

  /** Call once everything has moved. A light that is off waits until it is on. */
  frame() {
    for (const light of this.stale) {
      if (light.intensity < 0.001) continue
      light.shadow.needsUpdate = true
      this.stale.delete(light)
    }
  }
}
