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
  PlaneGeometry,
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
const FLOAT = 0.19 // metres over the desk: clear of the pinball table, which stands in front of the lamp
const unit = (value: number) => Math.max(0, Math.min(1, value))

const onDesk = (kit: Kit, geometry: PlaneGeometry | RingGeometry, options: object) => {
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, ...options })
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

const glass = (value: string, kit: Kit) => {
  const clear = value === "clear"
  return new MeshPhysicalMaterial({
    color: clear ? 0xdfe6ee : value,
    emissive: clear ? 0x000000 : value,
    emissiveIntensity: 0.22,
    envMap: kit.env,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: clear ? 0.28 : 0.78,
    depthWrite: false
  })
}

/** The lamp's colours, floating over the desk: wax as drops, liquids as glass beads. */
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
    wax: onDesk(kit, new RingGeometry(1.5, 1.62, 64), { blending: AdditiveBlending, polygonOffsetFactor: -4 }),
    liquid: onDesk(kit, new RingGeometry(1.5, 1.62, 64), { blending: AdditiveBlending, polygonOffsetFactor: -4 })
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
        ? new MeshStandardMaterial({ color: value, emissive: value, emissiveIntensity: 0.45, roughness: 0.4 })
        : glass(value, kit)
      const body = new Mesh(ball, skin)
      const touch = new Mesh(reach, ghost)
      const core = part === "wax" ? null : new MeshStandardMaterial({ emissiveIntensity: 0.9, roughness: 0.45 })
      if (core === null) body.scale.y = 0.86
      else {
        const bead = new Mesh(ball, core)
        bead.scale.set(0.42, 0.38, 0.42)
        body.renderOrder = 2
        holder.add(bead)
      }
      holder.add(body, touch)
      const shadow = onDesk(kit, new PlaneGeometry(1, 1), {
        color: 0x000000,
        alphaMap: kit.contactTexture,
        polygonOffsetFactor: -3
      })
      shadow.renderOrder = 1
      group.add(holder, shadow)
      reachable.set(target, { nodes: [touch], frame: [body] })
      return {
        part, value, index, count: all.length, target, holder, skin, core, shadow,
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

  // finds the spot over the desk and the pinball table that will appear at a chosen place on screen once the camera arrives
  const layOut = () => {
    const { h, w } = size()
    laidOut = `${w}x${h}`
    const phone = w < h
    const goal = shotFor("lamp", camera)
    const view = camera.clone()
    view.position.copy(goal.pos)
    view.lookAt(goal.look)
    view.updateMatrixWorld()
    const ray = new Raycaster()
    const pixel = (Math.tan((view.fov * Math.PI) / 360) * 2) / h
    const gap = phone ? Math.min(40, (w - 56) / 8) : 42
    const rows: Record<LampPart, number> = phone ? { wax: 148, liquid: 98 } : { wax: 166, liquid: 112 }
    const over = (x: number, y: number, height: number) => {
      ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, view)
      const at = new Vector3()
      return ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height), at) ?? ray.ray.at(0.6, at)
    }
    for (const drop of drops) {
      const x = w / 2 + (drop.index - (drop.count - 1) / 2) * gap
      const y = h - rows[drop.part]
      drop.radius = (phone ? 12 : 13.5) * pixel * over(x, y, FLOAT).distanceTo(view.position)
      drop.home.copy(over(x, y, FLOAT))
    }
  }

  const progress = ({ order }: Drop, now: number) => {
    const elapsed = now - since
    if (open) return reduced ? 1 : unit((elapsed - 250 - order * 38) / 760)
    return reduced ? 0 : 1 - unit((elapsed - (drops.length - 1 - order) * 18) / 420)
  }

  const float = (drop: Drop, { dt, now, still }: Frame): boolean => {
    const { core, holder, home, order, radius, shadow, skin } = drop
    const u = progress(drop, now)
    holder.visible = shadow.visible = u > 0
    if (u === 0) return false
    const t = now / 1000
    const e = open ? 1 - Math.pow(1 - u, 3) : u * u
    const isChosen = colors[drop.part] === drop.value
    drop.chosen = approach(drop.chosen, isChosen ? 1 : 0, 9, dt)
    drop.hot = approach(drop.hot, reachable.isHot(drop.target) ? 1 : 0, 9, dt)
    const bob = still ? 0 : Math.sin(t * 1.3 + order * 1.7) * radius * 0.28
    holder.position.lerpVectors(origin, home, e)
    holder.position.y += Math.sin(Math.PI * e) * 0.07 + (bob + radius * (0.9 * drop.chosen + 0.3 * drop.hot)) * e
    holder.scale.setScalar(radius * (0.15 + 0.85 * e) * (1 + 0.28 * drop.chosen + 0.12 * drop.hot))
    if (!still) holder.rotation.y = t * 0.4 + order
    if (core === null) skin.emissiveIntensity = 0.38 + 0.75 * drop.chosen + 0.2 * drop.hot
    else {
      core.color.set(colors.wax)
      core.emissive.set(colors.wax)
      skin.emissiveIntensity = 0.18 + 0.25 * drop.chosen
    }
    shadow.position.set(holder.position.x, 0.0009, holder.position.z)
    shadow.scale.setScalar(radius * 3.4 * (1 + 0.2 * drop.chosen))
    shadow.material.opacity = 0.5 * e * (1 - 0.35 * drop.chosen)
    if (isChosen) {
      const ring = rings[drop.part]
      const material = ring.material as MeshBasicMaterial
      ring.position.set(home.x, home.y - radius * 1.5, home.z)
      ring.scale.setScalar(radius * (1.05 + (still ? 0 : 0.08 * Math.sin(t * 2.2))))
      material.opacity = 0.45 * e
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
