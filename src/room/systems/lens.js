// Post-processing and the final draw of each frame.
import { FX_FS } from '../shaders/film.js';

const PASS_VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';

export const Lens = {
  name: 'Lens',
  init({ T, renderer, scene, camera }) {
    const msaa = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float') ? 4 : 0;
    const composer = new T.EffectComposer(
      renderer,
      new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: msaa }),
    );
    const bloom = new T.UnrealBloomPass(new T.Vector2(512, 512), 0.75, 0.6, 0.72);
    const film = new T.ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        time: { value: 0 },
        vig: { value: 0 },
        res: { value: new T.Vector2(1, 1) },
      },
      vertexShader: PASS_VS,
      fragmentShader: FX_FS,
    });
    [new T.RenderPass(scene, camera), bloom, new T.ShaderPass(T.GammaCorrectionShader), film].forEach((p) =>
      composer.addPass(p),
    );
    return { composer, bloom, film, size: '' };
  },
  on: { 'light.level': (s, m) => void (s.bloom.strength = 0.6 + 0.4 * m.value) },
  frame(s, { renderer, size, clock, motion }) {
    const key = `${size.w}x${size.h}`;
    if (key !== s.size) {
      s.size = key;
      const ratio = renderer.getPixelRatio();
      s.composer.setPixelRatio(ratio);
      s.composer.setSize(size.w, size.h);
      s.film.uniforms.res.value.set(size.w * ratio, size.h * ratio);
    }
    s.film.uniforms.time.value = motion.still ? 1 : clock.now / 1000;
    s.composer.render(clock.dt);
  },
};
