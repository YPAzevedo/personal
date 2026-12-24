import type { Scene } from "#domain/Scene"
import { animation } from "#site"
import { type PerspectiveCamera, Vector3 } from "three"
import { LAMP, LAMP_H } from "./models/lamp-size.js"
import { PINBALL, SIZE } from "./models/pinball.js"
import { SCREEN } from "./models/tv.js"

type Triple = readonly [number, number, number]

interface Framing {
  readonly look: Triple
  readonly from: Triple
  /** Half the width and height that must fit in view, in metres. */
  readonly half: readonly [number, number]
}

export interface Shot {
  readonly look: Vector3
  readonly pos: Vector3
}

export const ringCentre: Triple = [0.12, animation.browse.height, 0.42]

const top = LAMP_H * LAMP.s
const desk = (phone: boolean): Framing =>
  phone
    ? { look: [-0.1, 0.25, 0.06], from: [0, 0.32, 1], half: [0.74, 0.58] }
    : { look: [-0.03, 0.25, 0.06], from: [0, 0.32, 1], half: [0.66, 0.615] }
const play: Framing = { look: [SCREEN.x, SCREEN.y - 0.035, SCREEN.z], from: [0, 0.05, 1], half: [0.285, 0.238] }
const lamp = (phone: boolean): Framing =>
  phone
    ? { look: [LAMP.x, top * 0.29, LAMP.z], from: [0.26, 0.2, 1], half: [0.16, top * 0.84] }
    : { look: [LAMP.x, top * 0.34, LAMP.z], from: [0.4, 0.3, 1], half: [0.3, top * 0.78] }
/** From over the player's shoulder: steep enough to read the table, low enough to see that it's a toy. */
const pinball = (phone: boolean): Framing => {
  const { scale, turn, x, z } = PINBALL
  return {
    look: [x, 0.06, z + (phone ? 0.025 : 0.03)],
    from: [Math.sin(turn) * 0.62, 1, Math.cos(turn) * 0.62],
    half: [(SIZE.width / 2) * scale * (phone ? 1.12 : 1.3), (SIZE.depth / 2) * scale * (phone ? 1.16 : 1.2)]
  }
}
const ring = (phone: boolean): Framing => {
  const [x, y, z] = ringCentre
  return { look: [x, y + 0.06, z - 0.05], from: [0, 0.24, 1], half: [phone ? 0.14 : 0.34, 0.17] }
}

const place = ({ from, half, look }: Framing, camera: PerspectiveCamera): Shot => {
  const spread = Math.tan((camera.fov * Math.PI) / 360)
  const distance = Math.max(half[1] / spread, half[0] / (spread * camera.aspect)) + 0.05
  const at = new Vector3(...look)
  return { look: at, pos: new Vector3(...from).normalize().multiplyScalar(distance).add(at) }
}

export const shotFor = (name: Scene["shot"], camera: PerspectiveCamera): Shot => {
  const phone = camera.aspect < 1
  switch (name) {
    case "desk":
      return place(desk(phone), camera)
    case "play":
      return place(play, camera)
    case "lamp":
      return place(lamp(phone), camera)
    case "pinball":
      return place(pinball(phone), camera)
    case "browse": {
      // between the desk view and a close-up of the ring
      const closer = Math.max(0, Math.min(1, animation.browse.cameraMove + (phone ? 0.35 : 0)))
      const far = place(desk(phone), camera)
      const near = place(ring(phone), camera)
      return { look: far.look.lerp(near.look, closer), pos: far.pos.lerp(near.pos, closer) }
    }
  }
}
