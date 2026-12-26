import type { LampColors } from "#domain/Lamp"
import { Target } from "#domain/Target"
import type { Tuning } from "#domain/Tuning"
import type { Site } from "#site"
import { Color, type Scene as World, type Vector4 } from "three"
import type { Part, Reachable } from "../frame.ts"
import { approach } from "../frame.ts"
import { fuse } from "../models/fuse.ts"
import type { Kit } from "../models/kit.js"
import { LAMP, LAVA_HT, LAVA_R } from "../models/lamp-size.js"
import { buildLamp } from "../models/lamp.js"
import { MOODS } from "../moods.js"

/** Each blob of wax: seconds for a trip up and down, and its size. Warm wax is in no hurry. */
const blobs = [[20, 0.088], [26, 0.074], [32, 0.1], [22, 0.064], [28, 0.082], [34, 0.07], [25, 0.056]] as const
const slender = LAVA_R / LAVA_HT
const liquidColor = (liquid: string) => liquid === "clear" ? "#cfd6dc" : liquid

export const makeLamp = (kit: Kit, world: World, options: {
  readonly site: Site
  readonly tuning: () => Tuning
  readonly reachable: Reachable
}): Part => {
  const { reachable, site, tuning } = options
  const mood = MOODS[site.mood]
  const model = buildLamp(kit, mood)
  fuse(model.object)
  world.add(model.object)
  reachable.set(Target.Lamp(), { nodes: model.parts })
  reachable.set(Target.LeaveLamp(), { nodes: model.parts })

  const heat = new Color(mood.heat)
  const colorsOf = ({ liquid, wax }: LampColors) => ({
    wax: new Color(wax),
    liquid: new Color(liquidColor(liquid)),
    clear: liquid === "clear" ? 1 : 0
  })
  let goal = colorsOf({ wax: site.lampWax, liquid: site.lampLiquid })
  const now = { wax: goal.wax.clone(), liquid: goal.liquid.clone(), clear: goal.clear }
  let seconds = performance.now() / 1000
  let speed = 1

  return {
    show: (scene) => {
      goal = colorsOf(scene.lamp)
      speed = scene.paused ? 0 : scene.reducedMotion ? 0.35 : 1
    },
    frame: ({ dt }) => {
      const { lights, motion } = tuning()
      seconds += dt * speed * motion.wax
      now.wax.lerp(goal.wax, Math.min(1, dt * 4))
      now.liquid.lerp(goal.liquid, Math.min(1, dt * 4))
      now.clear = approach(now.clear, goal.clear, 4, dt)

      const { rise, x, y } = stir(model.lavaB, seconds)
      const pulse = 0.5 + 0.5 * Math.sin(seconds * 0.45)
      const { clear, glow, heat: heatOf, liquid, wax } = model.lava.uniforms
      wax.value.copy(now.wax)
      liquid.value.copy(now.liquid)
      heatOf.value.copy(heat)
      clear.value = now.clear
      glow.value = 1 + 0.18 * pulse

      const { halo, heatLight, lampLight } = model
      lampLight.color.copy(now.wax).lerp(now.liquid, 0.3 * (1 - now.clear)).lerp(heat, 0.12)
      lampLight.intensity = (1.1 + 1.5 * rise + 0.35 * pulse) * lights.lamp
      lampLight.position.set(LAMP.x + x * LAVA_R * LAMP.s, (0.17 + y * 0.2) * LAMP.s, LAMP.z + 0.03)
      heatLight.color.copy(heat)
      heatLight.intensity = (0.3 + 0.25 * (1 - rise) + 0.08 * pulse) * lights.lamp
      halo.material.color.copy(lampLight.color)
      halo.material.opacity = (0.18 + 0.22 * rise + 0.06 * pulse) * lights.lamp
      halo.position.y = (0.2 + y * 0.22) * LAMP.s
      halo.scale.setScalar((0.62 + 0.22 * rise) * LAMP.s)
    }
  }
}

/** Moves the wax, and says where it is on average so the light can follow it. */
const stir = (at: ReadonlyArray<Vector4>, t: number) => {
  let rise = 0
  let x = 0
  let y = 0
  let mass = 0
  blobs.forEach(([period, size], i) => {
    const phase = (t * Math.PI * 2) / period + i * 2.4
    const u = 0.5 - 0.5 * Math.cos(phase)
    const up = u * u * (3 - 2 * u)
    const speed = Math.abs(3 * u * (1 - u) * Math.sin(phase))
    const by = 0.02 + 0.93 * up
    const bx = Math.sin(t * 0.18 + i * 2.3) * 0.38 * slender
    at[i]?.set(bx, by, size * (0.9 + 0.2 * Math.sin(t * 0.4 + i)), 0.86 + Math.min(0.4, speed * 0.8))
    rise += up
    x += bx * size
    y += by * size
    mass += size
  })
  at[7]?.set(0, -0.03, 0.11 + 0.012 * Math.sin(t * 0.3), 0.6) // the pool at the bottom
  at[8]?.set(0, 1.02, 0.065, 0.6) // what sticks under the cap
  return { rise: rise / blobs.length, x: x / mass, y: y / mass }
}
