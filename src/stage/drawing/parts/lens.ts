import type { Scene } from "#domain/Scene"
import type { Tuning } from "#domain/Tuning"
import {
  HalfFloatType,
  NearestFilter,
  type PerspectiveCamera,
  type Scene as World,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget
} from "three"
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js"
import type { Part } from "../frame.ts"
import { approach } from "../frame.ts"
import { pixelSize } from "../pixelSize.ts"
import { blurFs, BRIGHT_FS, QUAD_VS } from "../shaders/bloom.ts"
import { SHARP } from "../Sharpness.ts"
import { FILM_FS } from "../shaders/film.js"
import { PALETTE_LAB, PALETTE_RGB } from "../shaders/palette.ts"
import { DITHER_FS, ENLARGE_FS } from "../shaders/pixels.ts"

/** The blur of each bloom size. Each is drawn at half the resolution of the one before. */
const RADII = [3, 5, 7, 9, 11]

type Values = Readonly<Record<string, Texture | Vector2 | ReadonlyArray<Vector3> | number | null>>

/** A drawing of one full-screen pass. */
const makePass = (fragmentShader: string, values: Values) => {
  const uniforms: Record<string, { value: unknown }> = {}
  for (const name in values) uniforms[name] = { value: values[name] }
  const quad = new FullScreenQuad(
    new ShaderMaterial({ uniforms, vertexShader: QUAD_VS, fragmentShader, depthTest: false, depthWrite: false })
  )
  return (renderer: WebGLRenderer, target: WebGLRenderTarget | null, next: Values = {}) => {
    for (const name in next) uniforms[name]!.value = next[name]
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }
}

/** What turns the finished light of a frame into what the visitor sees. */
interface Finish {
  /** How large to draw the room, in pixels. */
  readonly resize: (w: number, h: number) => { readonly w: number; readonly h: number }
  readonly draw: (light: Values, now: number) => void
}

/** The smooth picture, with a little grain. */
const makeFilm = (renderer: WebGLRenderer, inputs: Values): Finish => {
  const film = makePass(FILM_FS, { ...inputs, time: 0 })
  return {
    resize: (w, h) => ({ w, h }),
    draw: (light, now) => film(renderer, null, { ...light, time: now / 1000 })
  }
}

/** Large dithered pixels in a small palette. */
const makePixelArt = (
  renderer: WebGLRenderer,
  inputs: Values,
  options: { readonly dither: () => number; readonly cell: () => number }
): Finish => {
  const vectors = (all: typeof PALETTE_LAB) => all.map((each) => new Vector3(...each))
  const art = new WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
  const grid = new Vector2()
  const paint = makePass(DITHER_FS, {
    ...inputs,
    dither: 0,
    lab: vectors(PALETTE_LAB),
    rgb: vectors(PALETTE_RGB)
  })
  const enlarge = makePass(ENLARGE_FS, { t: art.texture, grid, cell: 1 })
  return {
    resize: (w, h) => {
      grid.set(Math.ceil(w / options.cell()), Math.ceil(h / options.cell()))
      art.setSize(grid.x, grid.y)
      // a large pixel is an average, so that edges stay calm; one too small to notice needn't be
      const finer = options.cell() < 1.5 * renderer.getPixelRatio() ? 1 : 2
      return { w: grid.x * finer, h: grid.y * finer }
    },
    draw: (light) => {
      paint(renderer, art, { ...light, dither: options.dither() })
      enlarge(renderer, null, { cell: options.cell() })
    }
  }
}

/** Bloom and colour, and the final draw of each frame. */
export const makeLens = (renderer: WebGLRenderer, world: World, camera: PerspectiveCamera, options: {
  readonly size: () => { readonly w: number; readonly h: number }
  readonly level: () => number
  readonly tuning: () => Tuning
}): Part => {
  const smooth = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float")
  const picture = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: smooth ? 4 : 0 })
  const flat = { depthBuffer: false }
  const bright = new WebGLRenderTarget(4, 4, flat)
  const sizes = RADII.map((radius) => ({
    across: new WebGLRenderTarget(4, 4, flat),
    down: new WebGLRenderTarget(4, 4, flat),
    alongX: new Vector2(),
    alongY: new Vector2(),
    blur: makePass(blurFs(radius), { t: null, step1: null })
  }))
  const extract = makePass(BRIGHT_FS, { t: picture.texture })
  const inputs = {
    t: picture.texture,
    strength: 0,
    ...Object.fromEntries(sizes.map(({ down }, i) => [`b${i}`, down.texture]))
  }
  let shot: Scene["shot"] = "desk"
  const goal = () => {
    const { across, pixels } = options.tuning().picture
    if (!pixels) return 1
    const { h, w } = options.size()
    const ratio = renderer.getPixelRatio()
    return pixelSize({ w: w * ratio, h: h * ratio }, shot, across)
  }
  let cell = goal()
  const finishes: { film?: Finish; art?: Finish } = {} // made when first needed
  const finishNow = () =>
    options.tuning().picture.pixels
      ? finishes.art ??= makePixelArt(renderer, inputs, {
        dither: () => options.tuning().picture.dither,
        cell: () => Math.round(cell)
      })
      : finishes.film ??= makeFilm(renderer, inputs)

  let sized = ""
  let last: Finish | null = null
  const resize = (finish: Finish) => {
    const { h, w } = options.size()
    const ratio = renderer.getPixelRatio()
    const key = `${w}x${h}x${ratio}x${Math.round(cell)}`
    if (key === sized && finish === last) return
    sized = key
    last = finish
    const room = finish.resize(Math.floor(w * ratio), Math.floor(h * ratio))
    picture.setSize(room.w, room.h)
    const half = Math.min(ratio, SHARP) / 2
    let x = Math.round(w * half)
    let y = Math.round(h * half)
    bright.setSize(x, y)
    for (const { across, alongX, alongY, down } of sizes) {
      across.setSize(x, y)
      down.setSize(x, y)
      alongX.set(1 / x, 0)
      alongY.set(0, 1 / y)
      x = Math.max(1, Math.round(x / 2))
      y = Math.max(1, Math.round(y / 2))
    }
  }

  return {
    show: (scene) => {
      shot = scene.shot
    },
    frame: ({ dt, now, still }) => {
      const finish = finishNow()
      cell = options.tuning().picture.pixels ? approach(cell, goal(), 4, dt) : 1
      resize(finish)
      renderer.setRenderTarget(picture)
      renderer.render(world, camera)
      renderer.autoClear = false // every pass from here covers all of its target
      extract(renderer, bright)
      let from = bright
      for (const { across, alongX, alongY, blur, down } of sizes) {
        blur(renderer, across, { t: from.texture, step1: alongX })
        blur(renderer, down, { t: across.texture, step1: alongY })
        from = down
      }
      finish.draw({ strength: (0.6 + 0.4 * options.level()) * options.tuning().picture.bloom }, still ? 1000 : now)
      renderer.autoClear = true
    }
  }
}
