import { HalfFloatType, type PerspectiveCamera, type Scene as World, Vector2, type WebGLRenderer, WebGLRenderTarget } from "three"
import type { Part } from "../frame.ts"
import { FX_FS } from "../shaders/film.js"
import { T } from "../three.ts"

const PASS_VS =
  "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"

/** Bloom, gamma and grain, and the final draw of each frame. */
export const makeLens = (renderer: WebGLRenderer, world: World, camera: PerspectiveCamera, options: {
  readonly size: () => { readonly w: number; readonly h: number }
  readonly level: () => number
}): Part => {
  const smooth = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float")
  const composer = new T.EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: smooth ? 4 : 0 }))
  const bloom = new T.UnrealBloomPass(new Vector2(512, 512), 0.75, 0.6, 0.72)
  const film = new T.ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 0 }, res: { value: new Vector2(1, 1) } },
    vertexShader: PASS_VS,
    fragmentShader: FX_FS
  })
  for (const pass of [new T.RenderPass(world, camera), bloom, new T.ShaderPass(T.GammaCorrectionShader), film]) {
    composer.addPass(pass)
  }
  let sized = ""
  return {
    frame: ({ dt, now, still }) => {
      const { h, w } = options.size()
      if (sized !== `${w}x${h}`) {
        sized = `${w}x${h}`
        const ratio = renderer.getPixelRatio()
        composer.setPixelRatio(ratio)
        composer.setSize(w, h)
        film.uniforms.res!.value.set(w * ratio, h * ratio)
      }
      bloom.strength = 0.6 + 0.4 * options.level()
      film.uniforms.time!.value = still ? 1 : now / 1000
      composer.render(dt)
    }
  }
}
