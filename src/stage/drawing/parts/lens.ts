import {
  HalfFloatType,
  type PerspectiveCamera,
  type Scene as World,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget
} from "three"
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js"
import type { Part } from "../frame.ts"
import { blurFs, BRIGHT_FS, QUAD_VS } from "../shaders/bloom.ts"
import { FILM_FS } from "../shaders/film.js"

/** The blur of each bloom size. Each is drawn at half the resolution of the one before. */
const RADII = [3, 5, 7, 9, 11]

type Values = Readonly<Record<string, Texture | Vector2 | number | null>>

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

/** Bloom, colour and grain, and the final draw of each frame. */
export const makeLens = (renderer: WebGLRenderer, world: World, camera: PerspectiveCamera, options: {
  readonly size: () => { readonly w: number; readonly h: number }
  readonly level: () => number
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
  const film = makePass(FILM_FS, {
    t: picture.texture,
    time: 0,
    strength: 0,
    ...Object.fromEntries(sizes.map(({ down }, i) => [`b${i}`, down.texture]))
  })

  let sized = ""
  const resize = () => {
    const { h, w } = options.size()
    const ratio = renderer.getPixelRatio()
    const key = `${w}x${h}x${ratio}`
    if (key === sized) return
    sized = key
    picture.setSize(Math.floor(w * ratio), Math.floor(h * ratio))
    let x = Math.round((w * ratio) / 2)
    let y = Math.round((h * ratio) / 2)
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
    frame: ({ now, still }) => {
      resize()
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
      film(renderer, null, { time: still ? 1 : now / 1000, strength: 0.6 + 0.4 * options.level() })
      renderer.autoClear = true
    }
  }
}
