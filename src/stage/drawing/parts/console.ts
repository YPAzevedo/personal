import type { Scene } from "#domain/Scene"
import { type SwitchName, Target } from "#domain/Target"
import type { Scene as World } from "three"
import { approach, type Part, type Reachable } from "../frame.ts"
import { buildConsole } from "../models/console.js"
import { fuse } from "../models/fuse.ts"
import type { Kit } from "../models/kit.js"

/** Which way each switch points for a given scene. */
const isUp: Record<SwitchName, (scene: Scene) => boolean> = {
  motion: (scene) => !scene.paused,
  read: (scene) => scene.reading,
  open: (scene) => scene.ring !== null,
  eject: (scene) => scene.slot !== null
}
const names: ReadonlyArray<SwitchName> = ["motion", "read", "open", "eject"]

export const makeConsole = (kit: Kit, world: World, reachable: Reachable): Part & { readonly repaint: () => void } => {
  const model = buildConsole(kit)
  fuse(model.object, names.map((name) => model.switches[name].group))
  world.add(model.object)
  const switches = names.map((name) => {
    const target = Target.Switch({ name })
    const parts = model.switches[name]
    reachable.set(target, { nodes: parts.parts })
    return { ...parts, name, target, up: false }
  })
  return {
    repaint: () => model.redrawFace(),
    show: (scene) => {
      model.conLed.emissiveIntensity = scene.slot === null ? 0 : 3
      for (const each of switches) each.up = isUp[each.name](scene)
    },
    frame: ({ castMoved, dt }) => {
      for (const { group, lever, target, up } of switches) {
        const before = lever.rotation.x + group.scale.x
        lever.rotation.x = approach(lever.rotation.x, up ? -0.45 : 0.45, 18, dt)
        lever.position.y = approach(lever.position.y, up ? 0.008 : 0, 18, dt)
        group.scale.setScalar(approach(group.scale.x, reachable.isHot(target) ? 1.12 : 1, 18, dt))
        if (Math.abs(lever.rotation.x + group.scale.x - before) > 0.0005) castMoved()
      }
    }
  }
}
