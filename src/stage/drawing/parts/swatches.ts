import { type LampColors, type LampPart, palette } from "#domain/Lamp"
import { Target } from "#domain/Target"
import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type PerspectiveCamera,
  Plane,
  Raycaster,
  RingGeometry,
  type Scene as World,
  SphereGeometry,
  Vector3
} from "three"
import { approach, type Frame, type Part, type Reachable } from "../frame.ts"
import type { Kit } from "../models/kit.js"
import { LAMP } from "../models/lamp-size.js"
import { shotFor } from "../shots.ts"

const origin = new Vector3(LAMP.x, 0.17 * LAMP.s, LAMP.z)
const white = new Color("#ffffff")
const AHEAD = 0.06 // metres in front of the lamp's middle
const unit = (value: number) => Math.max(0, Math.min(1, value))

/** Marks the chosen drop. */
const makeRing = () =>
  new Mesh(
    new RingGeometry(1.5, 1.66, 48),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: AdditiveBlending })
  )

/** A swatch shows its own colour, whatever light falls on it, so the colour is mostly emitted and never tone mapped. */
const waxy = (value: string) =>
  new MeshStandardMaterial({ color: new Color(value).multiplyScalar(0.15), emissive: value, roughness: 0.4, toneMapped: false })

const glass = (value: string, kit: Kit) => {
  const clear = value === "clear"
  return new MeshPhysicalMaterial({
    color: new Color(clear ? "#dfe6ee" : value).multiplyScalar(0.2),
    emissive: clear ? 0x9fb0c8 : value,
    envMap: kit.env,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: clear ? 0.4 : 0.85,
    toneMapped: false,
    depthWrite: false
  })
}

/** The lamp's colours, floating by the lamp against the dark wall: wax as drops, liquids as glass beads. */
export const makeSwatches = (
  kit: Kit,
  world: World,
  options: { readonly camera: PerspectiveCamera; readonly reachable: Reachable; readonly size: () => { w: number; h: number } }
): Part => {
  const { camera, reachable, size } = options
  const group = new Group()
  const ball = new SphereGeometry(1, 40, 24)
  const reach = new SphereGeometry(1.7, 10, 8)
  const ghost = new MeshBasicMaterial({ visible: false })
  const rings: Record<LampPart, Mesh> = {
    wax: makeRing(),
    liquid: makeRing()
  }
  group.add(rings.wax, rings.liquid)
  group.visible = false
  world.add(group)

  const parts: ReadonlyArray<LampPart> = ["wax", "liquid"]
  const drops = parts.flatMap((part) =>
    palette[part].map(({ value }, index, all) => {
      const target = Target.Swatch({ part, value })
      const holder = new Group()
      const skin = part === "wax"
        ? waxy(value)
        : glass(value, kit)
      const body = new Mesh(ball, skin)
      const touch = new Mesh(reach, ghost)
      const core = part === "wax" ? null : new MeshStandardMaterial({ emissiveIntensity: 0.9, roughness: 0.45 })
      if (core === null) body.scale.y = 0.86
      else {
        const bead = new Mesh(ball, core)
        bead.scale.set(0.36, 0.32, 0.36)
        body.renderOrder = 2
        holder.add(bead)
      }
      holder.add(body, touch)
      group.add(holder)
      reachable.set(target, { nodes: [touch], frame: [body] })
      return {
        part, value, index, count: all.length, target, holder, skin, core,
        order: (part === "wax" ? 0 : palette.wax.length) + index,
        home: new Vector3(), radius: 0.01, chosen: 0, hot: 0
      }
    })
  )
  type Drop = (typeof drops)[number]

  let colors: LampColors = { wax: "", liquid: "" }
  let open = false
  let reduced = false
  let since = -1e9
  let laidOut = ""

  /** Where a drop goes on screen, which the lamp is in the middle of: rows to its left, or columns on a phone. */
  const spotOf = ({ count, index, part }: Drop, w: number, h: number) => {
    if (w < h) {
      const gap = Math.min(38, h * 0.047)
      const from = part === "wax" ? 0 : (palette.wax.length - count) / 2
      return { x: w / 2 - (part === "wax" ? 138 : 88), y: h * 0.15 + (from + index) * gap }
    }
    const gap = Math.min(42, (w / 2 - 110) / 7)
    const from = part === "wax" ? 0 : (palette.wax.length - count) / 2
    return { x: w / 2 - 80 - (palette.wax.length - 1 - from - index) * gap, y: h * 0.31 + (part === "wax" ? 0 : 54) }
  }

  // finds the place in the room that will appear at each spot once the camera arrives
  const layOut = () => {
    const { h, w } = size()
    laidOut = `${w}x${h}`
    const goal = shotFor("lamp", camera)
    const view = camera.clone()
    view.position.copy(goal.pos)
    view.lookAt(goal.look)
    view.updateMatrixWorld()
    const ray = new Raycaster()
    const pixel = (Math.tan((view.fov * Math.PI) / 360) * 2) / h
    const beside = new Plane(new Vector3(0, 0, 1), -(LAMP.z + AHEAD))
    for (const drop of drops) {
      const { x, y } = spotOf(drop, w, h)
      ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, view)
      if (ray.ray.intersectPlane(beside, drop.home) === null) continue
      drop.radius = (w < h ? 12 : 13.5) * pixel * drop.home.distanceTo(view.position)
    }
  }

  const progress = ({ order }: Drop, now: number) => {
    const elapsed = now - since
    if (open) return reduced ? 1 : unit((elapsed - 250 - order * 38) / 760)
    return reduced ? 0 : 1 - unit((elapsed - (drops.length - 1 - order) * 18) / 420)
  }

  const float = (drop: Drop, { dt, now, still }: Frame): boolean => {
    const { core, holder, home, order, radius, skin } = drop
    const u = progress(drop, now)
    holder.visible = u > 0
    if (u === 0) return false
    const t = now / 1000
    const e = open ? 1 - Math.pow(1 - u, 3) : u * u
    const isChosen = colors[drop.part] === drop.value
    drop.chosen = approach(drop.chosen, isChosen ? 1 : 0, 9, dt)
    drop.hot = approach(drop.hot, reachable.isHot(drop.target) ? 1 : 0, 9, dt)
    const bob = still ? 0 : Math.sin(t * 1.3 + order * 1.7) * radius * 0.14
    holder.position.lerpVectors(origin, home, e)
    holder.position.y += Math.sin(Math.PI * e) * 0.07 + bob * e
    holder.scale.setScalar(radius * (0.15 + 0.85 * e) * (1 + 0.28 * drop.chosen + 0.12 * drop.hot))
    if (!still) holder.rotation.y = t * 0.4 + order
    if (core === null) skin.emissiveIntensity = 0.95 + 0.1 * drop.chosen + 0.15 * drop.hot
    else {
      core.color.set(colors.wax)
      core.emissive.set(colors.wax)
      skin.emissiveIntensity = 0.95 + 0.2 * drop.chosen + 0.2 * drop.hot
    }
    if (isChosen) {
      const ring = rings[drop.part]
      const material = ring.material as MeshBasicMaterial
      ring.position.copy(holder.position)
      ring.quaternion.copy(camera.quaternion)
      ring.scale.setScalar(radius * (1.05 + (still ? 0 : 0.08 * Math.sin(t * 2.2))))
      material.opacity = 0.7 * e
      material.color.set(drop.value === "clear" ? "#ffffff" : drop.value).lerp(white, 0.5)
    }
    return true
  }

  return {
    show: (scene) => {
      colors = scene.lamp
      reduced = scene.reducedMotion
      if (scene.recoloring !== open) {
        open = scene.recoloring
        since = performance.now()
        if (open) layOut()
      }
    },
    frame: (frame) => {
      const { h, w } = size()
      if (open && laidOut !== `${w}x${h}`) layOut()
      group.visible = drops.map((drop) => float(drop, frame)).some(Boolean)
    }
  }
}
