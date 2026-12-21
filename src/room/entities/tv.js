// The television: runs a program on the tube, and lights the room with whatever is showing.
import { pix } from '../core/canvas.js';
import { Model } from '../behaviors/index.js';
import { buildTv, SCREEN } from '../models/tv.js';
import { Tube } from '../screen/tube.js';
import { Snow, Boot, programFor } from '../screen/programs.js';
import { createBeeper } from '../screen/beep.js';

export const tv = () => ({
  id: 'tv',
  behaviors: [Model((ctx) => buildTv(ctx.kit, (ctx.tube = new Tube(ctx.T)).material)), Screen, Glow, Panel],
});

const Screen = {
  name: 'Screen',
  init(ctx) {
    const said = [];
    const env = {
      still: () => ctx.motion.still,
      now: () => ctx.clock.now,
      owner: () => ctx.props().name,
      say: (text) => said.push({ type: 'say', text }),
      beep: createBeeper(),
    };
    return {
      env,
      said,
      program: new Snow(env),
      cart: null,
      boot: null,
      action: undefined,
      ray: new ctx.T.Raycaster(),
      aimed: '',
    };
  },
  on: {
    'screen.power': (s, m, { tube, clock }) => tube.power(m.on, m.ms, clock.now),
    'screen.show'(s, m, { tube, clock, content }) {
      s.cart = m.cart && content.get(m.cart);
      s.boot = s.cart && m.boot ? { until: clock.now + m.boot, program: new Boot(s.cart, s.env, clock.now) } : null;
      s.program = s.cart ? programFor(s.cart, s.env) : new Snow(s.env);
      if (s.cart) tube.glitch(clock.now, 200);
      return [{ type: 'camera.steady', on: !!s.program.steady }];
    },
    'content.changed'(s, m, { content }) {
      if (!s.cart) return;
      s.cart = content.get(s.cart.id);
      s.program = s.cart ? programFor(s.cart, s.env) : new Snow(s.env);
    },
    'target.press'(s, m, { tube, clock }) {
      s.program.press(clock.now);
      tube.glitch(clock.now, 120);
    },
    'key.play': (s, m) => void (s.program.key && s.program.key(m.key, m.down)),
  },
  frame(s, ctx) {
    const { tube, clock, motion, props } = ctx;
    if (s.boot && clock.now > s.boot.until) s.boot = null;
    const program = s.boot ? s.boot.program : s.program;
    if (program.aim) aim(s, ctx, program);
    program.draw(tube.ctx, pix(tube.ctx), clock.now);
    tube.update(clock, { still: motion.still, noisy: !s.cart, strength: props().crt });
    const out = s.said.splice(0);
    out.push({ type: 'light.level', value: tube.level });
    if (program.action !== s.action) {
      s.action = program.action;
      out.push({ type: 'target.offer', targets: s.action ? [screenTarget(s, ctx)] : [] });
      if (program.steady && !s.held) out.push({ type: 'target.focus', part: 'screen' });
      s.held = !!program.steady;
    }
    return out;
  },
};

const screenTarget = (s, { model }) => ({
  part: 'screen',
  label: s.cart.kind === 'game' ? `${s.action}. ${s.cart.title}, move with W and S or the arrow keys` : s.action,
  modes: ['play'],
  nodes: [model.screenMesh],
  order: 1,
});

// a finger or mouse over the glass becomes a height on the picture
function aim(s, { pointer, camera, model }, program) {
  const at = `${pointer.x},${pointer.y}`;
  if (!pointer.inside || at === s.aimed) return;
  s.aimed = at;
  s.ray.setFromCamera({ x: pointer.nx, y: pointer.ny }, camera);
  const hit = s.ray.intersectObject(model.screenMesh, false)[0];
  if (hit && hit.uv) program.aim(((0.5 - hit.uv.y) / 0.94 + 0.5) * 240);
}

const Glow = {
  name: 'Glow',
  init({ T, scene }) {
    const beam = new T.SpotLight(0x9fb4d8, 2.4, 3.5, 1.15, 1, 2);
    beam.position.set(SCREEN.x, SCREEN.y, -0.06);
    beam.target.position.set(SCREEN.x, 0.05, 1.4);
    beam.castShadow = true;
    beam.shadow.mapSize.set(1024, 1024);
    Object.assign(beam.shadow, { bias: -0.0006, radius: 4 });
    Object.assign(beam.shadow.camera, { near: 0.02, far: 3.5 });
    const bounce = new T.PointLight(0x9fb4d8, 0.35, 1.2, 2);
    bounce.position.set(0.32, 0.1, 0.3);
    scene.add(beam, beam.target, bounce);
    return { beam, bounce, snow: true, white: new T.Color('#cfdcf0') };
  },
  on: { 'screen.show': (s, m) => void (s.snow = !m.cart) },
  frame({ beam, bounce, snow, white }, { tube, clock, motion, model }) {
    // a slow hum bar and a little randomness: snow flickers the room much more than a picture
    const bar = (((-clock.now / 1000) * 0.045) % 1) + 1;
    const hum = Math.exp(-Math.pow((0.5 - (bar % 1)) * 3, 2));
    const flicker = motion.still ? 1 : (snow ? 0.8 + Math.random() * 0.35 : 0.97 + Math.random() * 0.05) + 0.04 * hum;
    beam.color.copy(tube.color).lerp(white, 0.3);
    bounce.color.copy(beam.color);
    beam.intensity =
      ((0.7 + 3.4 * tube.level) * tube.on * (1 - 0.15 * Math.max(0, tube.level - 0.25)) + 2.2 * tube.flash) * flicker;
    bounce.intensity = (0.12 + 0.5 * tube.level) * tube.on * flicker;
    model.ledMat.emissiveIntensity = tube.on > 0.01 ? 2.5 : 0.3;
  },
};

// the red channel number above the knobs
const Panel = {
  name: 'Panel',
  init: () => ({ channel: null, drawn: '' }),
  on: {
    'media.changed': (s, m, { content }) =>
      void (s.channel = m.cart && content.get(m.cart) ? content.get(m.cart).ch : null),
  },
  frame(s, { model, tube }) {
    const lit = !!s.channel && tube.on > 0.01,
      key = `${s.channel}${lit}`;
    if (key === s.drawn) return;
    s.drawn = key;
    const g = model.chCanvas.getContext('2d');
    g.fillStyle = '#080202';
    g.fillRect(0, 0, 64, 24);
    g.font = '14px "Press Start 2P", monospace';
    g.textBaseline = 'top';
    g.fillStyle = lit ? '#ff3a24' : '#2a0b08';
    g.fillText(s.channel || '--', 18, 5);
    model.chTex.needsUpdate = true;
  },
};
