import { Place, type Scene } from "#domain/Scene"
import { Target } from "#domain/Target"
import { animation, type Site } from "#site"
import { Euler, Quaternion, type Scene as World, SpotLight, Vector3 } from "three"
import { StageFact } from "../../services/Stage.ts"
import type { Drawable } from "../drawable.ts"
import { approach, type Frame, type Part, type Reachable, type Report } from "../frame.ts"
import { buildBox } from "../models/box.js"
import { CartridgeFactory } from "../models/cartridge.js"
import { fuse } from "../models/fuse.ts"
import type { Kit } from "../models/kit.js"
import { SHELLS } from "../models/shells.ts"
import { ringCentre } from "../shots.ts"
import { type Pose, Traveller, type Trip } from "./traveller.ts"

const { browse } = animation
const level = new Quaternion()
const above: Pose = { p: new Vector3(0, 0.36, 0.24), q: level }
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export interface Cartridges extends Part {
  readonly repaint: () => void
  readonly drag: (dx: number, dy: number, span: number) => void
  readonly release: (dx: number, dy: number, speed: number) => void
}

/** The cardboard box, the cartridges, and the ring they form when it opens. */
export const makeCartridges = (kit: Kit, world: World, options: {
  readonly site: Site
  readonly drawables: ReadonlyMap<string, Drawable>
  readonly reachable: Reachable
  readonly report: Report
  /** How far the pointer leans the front cartridge, -1 to 1. */
  readonly lean: () => number
}): Cartridges => {
  const { drawables, lean, reachable, report, site } = options
  const box = buildBox(kit)
  fuse(box.object)
  world.add(box.object)
  const light = ringLight(world)
  const factory = new CartridgeFactory(kit.T, kit.env)
  const spin = { turn: 0, flipped: 0, bob: 0, drag: null as { readonly from: number; readonly across: boolean } | null }
  let ring: Scene["ring"] = null
  let clock: Frame = { now: performance.now(), dt: 0, still: false, castMoved: () => {} }
  let replaced = true // a cartridge was put somewhere without travelling there

  const make = (index: number, drawable: Drawable) => {
    const model = factory.build(drawable, site.name)
    const fused = fuse(model.object)
    world.add(model.object)
    return { id: drawable.id, index, model, fused, traveller: new Traveller(model.object), place: null as Place | null }
  }
  let carts = [...drawables.values()].map((drawable, index) => make(index, drawable))

  const poseIn = (index: number, place: Place): () => Pose =>
    Place.match(place, {
      Boxed: () => () => {
        const at = box.slotPose(index, drawables.size)
        at.p.y += spin.bob * 0.012 * (clock.still ? 1 : 0.55 + 0.45 * Math.sin(clock.now / 170 + index * 1.3))
        return at
      },
      Ringed: ({ index: seat }) => () => ringPose(seat),
      Raised: () => () => above,
      Held: () => () => above,
      Seated: () => {
        const shell = [...drawables.values()][index]?.design.shell ?? "pocket"
        const seat: Pose = { p: new Vector3(0, 0.132 - SHELLS[shell].h, 0.15), q: level }
        return () => seat
      }
    })

  // place `seat` on the ring: the front one is nearest and larger
  const ringPose = (seat: number): Pose => {
    const [x, y, z] = ringCentre
    const offset = seat - spin.turn
    const near = 1 - Math.min(Math.abs(offset), 1)
    const t = clock.now / 1000
    const live = clock.still ? 0 : 1
    const angle = offset * Math.min(0.85, (2 * Math.PI) / Math.max(ring?.count ?? 1, 4))
    const bob = live * (0.009 * Math.sin(t * 1.25 + seat * 1.9) + 0.004 * Math.sin(t * 2.3 + seat))
    const sway = live * (near * (Math.sin(t * 0.5) * 0.16 + lean() * 0.22) + (1 - near) * Math.sin(t * 0.7 + seat) * 0.12)
    return {
      p: new Vector3(
        x + Math.sin(angle) * browse.radius,
        y + bob + near * 0.03 - 0.01,
        z + (Math.cos(angle) - 1) * browse.radius * 0.8 + near * 0.05
      ),
      q: new Quaternion().setFromEuler(
        new Euler(
          -0.12 + live * Math.sin(t * 0.9 + seat * 2) * 0.05,
          angle * 0.7 + near * spin.flipped * Math.PI + sway,
          live * Math.sin(t * 0.8 + seat * 1.3) * 0.05
        )
      ),
      scale: 1 + near * 0.14
    }
  }

  /** How to travel between two places. Less motion means a short trip, never a jump. */
  const tripFor = (from: Place, to: Place, order: number, { pace, reducedMotion }: Scene): Trip => {
    const brief = (ms: number) => reducedMotion ? Math.min(ms, 260) : ms
    switch (to._tag) {
      case "Ringed":
        return { ms: brief(browse.floatIn), delay: to.index * browse.stagger, lift: [0.24, 0.1] }
      case "Boxed":
        return from._tag === "Seated"
          ? { ms: pace.eject, lift: [0.26, 0.2] }
          : { ms: brief(browse.returnTime), delay: order * browse.stagger * 0.7, lift: [0.1, 0.24] }
      case "Raised":
        return { ms: pace.raise, arc: 0.08, spin: 0.6 }
      case "Seated":
        return { ms: pace.seat, easeIn: true }
      case "Held":
        return { ms: 0 }
    }
  }

  const reach = () => {
    const waiting = carts.filter(({ place }) => place?._tag !== "Seated").flatMap(({ model }) => model.parts)
    reachable.set(Target.Box(), { nodes: [...box.parts, ...waiting] })
    reachable.set(Target.PutBack(), { nodes: box.parts })
    for (const { id, model, place } of carts) {
      reachable.set(Target.Cartridge({ id }), { nodes: model.parts })
      if (place?._tag === "Ringed" && place.index === ring?.front) reachable.set(Target.TurnOver(), { nodes: model.parts })
    }
  }

  const move = (scene: Scene) => {
    for (const cart of carts) {
      const place = scene.places[cart.id]
      if (place === undefined) continue
      const before = cart.place
      const same = before?._tag === place._tag &&
        (before._tag !== "Ringed" || place._tag !== "Ringed" || before.index === place.index)
      if (same) continue
      cart.place = place
      replaced = true
      if (place._tag === "Held") continue
      const order = before?._tag === "Ringed" ? before.index : 0
      const trip = before === null ? { ms: 0 } : tripFor(before, place, order, scene)
      cart.traveller.go(poseIn(cart.index, place), trip, performance.now())
    }
  }

  let shown: Scene | null = null
  return {
    show: (scene) => {
      if (scene.ring !== null && ring === null) Object.assign(spin, { turn: 0, flipped: 0, drag: null })
      ring = scene.ring
      shown = scene
      move(scene)
      reach()
    },
    frame: (frame) => {
      clock = frame
      spin.bob = approach(spin.bob, reachable.isHot(Target.Box()) ? 1 : 0, 8, frame.dt)
      spin.flipped = approach(spin.flipped, ring?.flipped === true ? 1 : 0, 6, frame.dt)
      if (spin.drag === null && ring !== null) spin.turn = approach(spin.turn, ring.front, 10, frame.dt)
      light.intensity = approach(light.intensity, ring === null ? 0 : 1.8, 3, frame.dt)
      if (replaced || ring !== null || spin.bob > 0.002 || carts.some(({ traveller }) => traveller.travelling)) frame.castMoved()
      replaced = false
      for (const { model, place, traveller } of carts) {
        traveller.frame(frame)
        const near = place?._tag === "Ringed" && !traveller.travelling
          ? 1 - Math.min(Math.abs(place.index - spin.turn), 1)
          : null
        model.label.emissiveIntensity = near === null ? 0.32 : 0.22 + 0.16 * near
      }
    },
    // sideways turns the ring; up or down turns the front cartridge over
    drag: (dx, dy, span) => {
      if (ring === null) return
      spin.drag ??= { from: spin.turn, across: Math.abs(dx) >= Math.abs(dy) }
      if (!spin.drag.across) return
      spin.turn = clamp(spin.drag.from - dx / span, -0.45, ring.count - 0.55)
      const front = clamp(Math.round(spin.turn), 0, ring.count - 1)
      if (front !== ring.front) report(StageFact.TurnedRing({ front }))
    },
    release: (_dx, dy, speed) => {
      const { drag } = spin
      spin.drag = null
      if (ring === null || drag === null) return
      if (drag.across) report(StageFact.TurnedRing({ front: clamp(Math.round(spin.turn - speed * 2.5), 0, ring.count - 1) }))
      else if (Math.abs(dy) > 30) report(StageFact.FlickedFront())
    },
    // labels are painted on canvas, so they are painted again once the web fonts are in
    repaint: () => {
      factory.forgetTextures()
      for (const { fused, model } of carts) {
        world.remove(model.object)
        model.dispose()
        for (const geometry of fused) geometry.dispose()
      }
      carts = [...drawables.values()].map((drawable, index) => make(index, drawable))
      if (shown !== null) {
        move(shown)
        reach()
      }
    }
  }
}

/** A soft key light that comes up only while browsing. */
const ringLight = (world: World) => {
  const light = new SpotLight(0xffe2c2, 0, 2.4, 0.42, 0.85, 1.4)
  light.position.set(-0.32, 0.85, 0.95)
  light.target.position.set(ringCentre[0], 0.05, ringCentre[2])
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow, { bias: -0.0004, normalBias: 0.0015 })
  Object.assign(light.shadow.camera, { near: 0.2, far: 2.4 })
  world.add(light, light.target)
  return light
}
