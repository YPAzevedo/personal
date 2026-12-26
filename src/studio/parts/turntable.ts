import { ACESFilmicToneMapping, Group, HemisphereLight, PerspectiveCamera, Scene, SpotLight, sRGBEncoding, WebGLRenderer } from "three"
import type { Drawable } from "../../stage/drawing/drawable.ts"
import { CartridgeFactory } from "../../stage/drawing/models/cartridge.js"
import { createKit } from "../../stage/drawing/models/kit.js"
import { SHELLS } from "../../stage/drawing/models/shells.ts"
import { T } from "../../stage/drawing/three.ts"

const light = (color: number, strength: number, x: number, y: number, z: number) => {
  const lamp = new SpotLight(color, strength, 4, 0.6, 0.8, 1.2)
  lamp.position.set(x, y, z)
  return lamp
}

/** A cartridge on a stand. It sways to catch the light, and turns all the way round when dragged. */
export const makeTurntable = (canvas: HTMLCanvasElement) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.outputEncoding = sRGBEncoding
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const camera = new PerspectiveCamera(24, 1, 0.05, 5)
  camera.position.set(0, 0.025, 0.4)
  camera.lookAt(0, 0, 0)

  const world = new Scene()
  const stand = new Group()
  world.add(stand, new HemisphereLight(0x8fa0cc, 0x2a201a, 0.9), light(0xffe6c8, 2.8, -0.5, 0.7, 0.9), light(0x8fa8ff, 1.4, 0.8, 0.3, 0.4), light(0xffffff, 1.3, 0.2, 0.5, -0.9))
  const factory = new CartridgeFactory(T, createKit(T, renderer).env)
  let model: ReturnType<CartridgeFactory["build"]> | null = null

  const still = matchMedia("(prefers-reduced-motion: reduce)")
  const turn = { x: 0, y: -0.35, from: null as { readonly x: number; readonly y: number } | null, held: false }
  const listeners = new AbortController()
  canvas.addEventListener("pointerdown", ({ clientX, clientY, pointerId }) => {
    canvas.setPointerCapture(pointerId)
    turn.from = { x: clientX, y: clientY }
    turn.held = true
  }, listeners)
  canvas.addEventListener("pointermove", ({ clientX, clientY }) => {
    if (turn.from === null) return
    turn.y += (clientX - turn.from.x) * 0.012
    turn.x = Math.max(-1.2, Math.min(1.2, turn.x + (clientY - turn.from.y) * 0.008))
    turn.from = { x: clientX, y: clientY }
  }, listeners)
  canvas.addEventListener("pointerup", () => {
    turn.from = null
  }, listeners)

  let request = 0
  const draw = (now: number) => {
    request = requestAnimationFrame(draw)
    const { clientHeight: h, clientWidth: w } = canvas
    if (w === 0 || h === 0) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const sway = turn.held || still.matches ? 0 : Math.sin(now / 1900) * 0.3
    stand.rotation.set(turn.x, turn.y + sway, 0)
    renderer.render(world, camera)
  }
  request = requestAnimationFrame(draw)

  const clear = () => {
    if (model === null) return
    stand.remove(model.object)
    model.dispose()
  }
  return {
    put: (drawable: Drawable, owner: string) => {
      clear()
      model = factory.build(drawable, owner)
      model.object.position.y = -SHELLS[drawable.design.shell].h / 2
      stand.add(model.object)
    },
    dispose: () => {
      listeners.abort()
      cancelAnimationFrame(request)
      clear()
      renderer.dispose()
    }
  }
}
