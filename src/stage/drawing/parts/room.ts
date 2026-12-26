import type { Tuning } from "#domain/Tuning"
import type { Site } from "#site"
import { CanvasTexture, Color, FogExp2, HemisphereLight, type Scene as World, SpotLight, sRGBEncoding } from "three"
import { mk } from "../canvas.js"
import type { Part } from "../frame.ts"
import { fuse } from "../models/fuse.ts"
import type { Kit } from "../models/kit.js"
import { buildRoom, POSTER } from "../models/room.js"
import { MOODS } from "../moods.js"

// moonlight falls through window blinds: a striped mask on the light
const blinds = () => {
  const c = mk(256, 256),
    g = c.getContext("2d")!,
    fade = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, '#000');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#000';
  for (let y = 0; y < 256; y += 22) g.fillRect(0, y, 256, 9);
  g.fillRect(124, 0, 8, 256);
  const t = new CanvasTexture(c);
  t.encoding = sRGBEncoding;
  return t;
}


/** Walls and desk, and the light that belongs to nobody else. */
export const makeRoom = (kit: Kit, world: World, site: Site, tuning: () => Tuning): Part => {
  const mood = MOODS[site.mood]
  world.background = new Color(mood.fog)
  world.fog = new FogExp2(mood.fog, 0.22)

  const moon = new SpotLight(mood.moon, 1, 0, 0.42, 0.5, 1)
  moon.position.set(1.7, 1.9, 1.3)
  moon.target.position.set(-0.25, 0.35, -0.7)
  // @types/three has no `map` on lights yet
  Object.assign(moon, { map: blinds() })
  moon.castShadow = true
  moon.shadow.mapSize.set(1024, 1024)
  moon.shadow.bias = -0.0004
  Object.assign(moon.shadow.camera, { near: 0.5, far: 6 })

  const warm = new SpotLight(0xffd9b8, 1, 3, 0.5, 0.9, 2)
  warm.position.set(-0.6, 1.1, 1.3)
  warm.target.position.set(0.3, 0.05, 0.47)

  // what spills onto the poster from a lamp somewhere out of view
  const spill = new SpotLight(0xffc890, 1, 3, 0.34, 1, 1.2)
  spill.position.set(POSTER.x + 0.42, 1.45, 0.35)
  spill.target.position.set(POSTER.x - 0.02, POSTER.y + 0.05, -0.75)
  spill.castShadow = true
  spill.shadow.mapSize.set(512, 512)
  Object.assign(spill.shadow, { bias: -0.0004, normalBias: 0.001 })
  Object.assign(spill.shadow.camera, { near: 0.4, far: 3 })

  const sky = new HemisphereLight(mood.sky, mood.ground)
  const { object } = buildRoom(kit, mood)
  fuse(object)
  world.add(
    object,
    sky,
    moon,
    moon.target,
    warm,
    warm.target,
    spill,
    spill.target
  )
  return {
    frame: () => {
      const { lights } = tuning()
      moon.intensity = 2.5 * lights.moon
      warm.intensity = 0.9 * lights.desk
      spill.intensity = 1.9 * lights.poster
      sky.intensity = 0.3 * lights.sky
    }
  }
}
