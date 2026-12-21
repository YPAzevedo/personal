// The lava lamp: wax that moves, light that follows it, and colours you can change.
import { Model } from '../behaviors/index.js';
import { buildLamp } from '../models/lamp.js';
import { LAMP, LAVA_R, LAVA_HT } from '../models/lamp-size.js';
import { moodOf } from './room.js';

export const lamp = () => ({
  id: 'lamp',
  behaviors: [Model((ctx) => buildLamp(ctx.kit, moodOf(ctx.props()))), Colours, Wax],
});

export const PALETTE = {
  wax: [
    ['Sun yellow', '#ffd21f'],
    ['Tangerine', '#ff7a1a'],
    ['Lava red', '#ff2e2e'],
    ['Hot pink', '#ff4fa3'],
    ['Violet', '#9b5cff'],
    ['Ice blue', '#3fb8ff'],
    ['Lime', '#8cff3a'],
    ['Pearl', '#f2efe6'],
  ],
  liquid: [
    ['Clear', 'clear'],
    ['Blue', '#1c49c9'],
    ['Purple', '#5a1d8a'],
    ['Red', '#9e1022'],
    ['Teal', '#0e6f6a'],
    ['Amber', '#c77a0a'],
  ],
};
const nameOf = (kind, value) =>
  (PALETTE[kind].find(([, v]) => v.toLowerCase() === value.toLowerCase()) || ['Custom'])[0];

const Colours = {
  name: 'Colours',
  init: (ctx) => ({ values: defaults(ctx), setting: JSON.stringify(defaults(ctx)), open: false }),
  start: (s, ctx) => [offer(s, ctx), { type: 'coloured', local: true, values: s.values, at: 'once' }],
  on: {
    'target.press'(s, m) {
      if (m.part === 'done') return [{ type: 'mode.leave' }];
      return s.open ? step(s, 'wax', 1) : [{ type: 'mode.enter', mode: 'lamp' }];
    },
    'mode.changed'(s, m, ctx) {
      const open = m.mode === 'lamp';
      if (open === s.open) return;
      s.open = open;
      if (!open)
        return [offer(s, ctx), { type: 'choice.close' }, caption(null), { type: 'target.focus', part: 'body' }];
      return [
        offer(s, ctx),
        { type: 'choice.open', groups: PALETTE, values: s.values, at: [LAMP.x, 0.17 * LAMP.s, LAMP.z], shot: 'lamp' },
        caption(s.values),
      ];
    },
    'choice.made': (s, m) => pick(s, m.group, m.value),
    'key.lamp'(s, m) {
      if (!m.down) return;
      const move = {
        ArrowLeft: ['wax', -1],
        ArrowRight: ['wax', 1],
        ArrowUp: ['liquid', -1],
        ArrowDown: ['liquid', 1],
      }[m.key];
      if (move) return step(s, ...move);
      if (m.key === 'Escape') return [{ type: 'mode.leave' }];
    },
    // changing the setting overrides whatever a visitor picked
    'props.changed'(s, m, ctx) {
      const next = JSON.stringify(defaults(ctx));
      if (next === s.setting) return;
      s.setting = next;
      s.values = defaults(ctx);
      return [
        { type: 'coloured', local: true, values: s.values },
        { type: 'choice.value', values: s.values },
      ];
    },
  },
};

function defaults({ props }) {
  const { lampWax, lampLiquid } = props();
  const liquid = PALETTE.liquid.find(([n]) => n.toLowerCase() === String(lampLiquid).toLowerCase());
  return {
    wax: lampWax || PALETTE.wax[0][1],
    liquid: liquid ? liquid[1] : /^#/.test(lampLiquid) ? lampLiquid : 'clear',
  };
}

function step(s, kind, by) {
  const list = PALETTE[kind],
    i = list.findIndex(([, v]) => v.toLowerCase() === s.values[kind].toLowerCase());
  return pick(s, kind, list[(i + by + list.length) % list.length][1]);
}

function pick(s, kind, value) {
  s.values = { ...s.values, [kind]: value };
  return [
    { type: 'coloured', local: true, values: s.values },
    { type: 'choice.value', values: s.values, moved: kind },
    { type: 'say', text: `${nameOf(kind, value)} ${kind}` },
    s.open && caption(s.values),
  ];
}

const caption = (v) => ({
  type: 'view.patch',
  patch: {
    caption: v && { title: nameOf('wax', v.wax), detail: `IN ${nameOf('liquid', v.liquid).toUpperCase()}`, dot: v.wax },
  },
});

function offer(s, { model }) {
  const nodes = model.parts;
  return {
    type: 'target.offer',
    targets: [
      {
        part: 'body',
        label: s.open ? 'Next wax colour' : 'Lava lamp, change its colours',
        modes: ['desk', 'play', 'lamp'],
        order: s.open ? 30 : 6,
        nodes,
      },
      {
        part: 'done',
        label: 'Done, back to the desk',
        modes: ['lamp'],
        order: 31,
        nodes,
        strip: [0.8, 1],
        silent: true,
      },
    ],
  };
}

// each blob: start radius seed, seconds per trip, size
const BLOBS = [
  [0.18, 8.5, 0.07],
  [0.23, 11, 0.062],
  [0.29, 13.5, 0.08],
  [0.37, 9.5, 0.056],
  [0.43, 12, 0.068],
  [0.51, 14.5, 0.06],
  [0.6, 10.5, 0.052],
];
const SLENDER = LAVA_R / LAVA_HT;
const hexOf = (liquid) => (liquid === 'clear' ? '#cfd6dc' : liquid);

const Wax = {
  name: 'Wax',
  init: ({ T, clock }) => ({
    t: clock.now / 1000,
    goal: { wax: new T.Color(), liquid: new T.Color(), clear: 1 },
    wax: new T.Color(),
    liquid: new T.Color(),
    clear: 1,
    heat: new T.Color(),
  }),
  on: {
    coloured(s, m) {
      s.goal.wax.set(m.values.wax);
      s.goal.liquid.set(hexOf(m.values.liquid));
      s.goal.clear = m.values.liquid === 'clear' ? 1 : 0;
      if (m.at === 'once')
        Object.assign(s, { wax: s.goal.wax.clone(), liquid: s.goal.liquid.clone(), clear: s.goal.clear });
    },
  },
  frame(s, { model, clock, motion, props }) {
    const k = motion.still ? 1 : Math.min(1, clock.dt * 4);
    s.wax.lerp(s.goal.wax, k);
    s.liquid.lerp(s.goal.liquid, k);
    s.clear += (s.goal.clear - s.clear) * k;
    s.heat.set(moodOf(props()).heat);
    s.t += clock.dt * (motion.paused ? 0 : motion.still ? 0.35 : 1);

    const { rise, x, y } = stir(model.lavaB, s.t);
    const pulse = 0.5 + 0.5 * Math.sin(s.t * 0.9),
      U = model.lava.uniforms;
    U.wax.value.copy(s.wax);
    U.liquid.value.copy(s.liquid);
    U.heat.value.copy(s.heat);
    U.clear.value = s.clear;
    U.glow.value = 1 + 0.18 * pulse;

    const { lampLight, heatLight, halo } = model;
    lampLight.color
      .copy(s.wax)
      .lerp(s.liquid, 0.3 * (1 - s.clear))
      .lerp(s.heat, 0.12);
    lampLight.intensity = 1.1 + 1.5 * rise + 0.35 * pulse;
    lampLight.position.set(LAMP.x + x * LAVA_R * LAMP.s, (0.17 + y * 0.2) * LAMP.s, LAMP.z + 0.03);
    heatLight.color.copy(s.heat);
    heatLight.intensity = 0.3 + 0.25 * (1 - rise) + 0.08 * pulse;
    halo.material.color.copy(lampLight.color);
    halo.material.opacity = 0.18 + 0.22 * rise + 0.06 * pulse;
    halo.position.y = (0.2 + y * 0.22) * LAMP.s;
    halo.scale.setScalar((0.62 + 0.22 * rise) * LAMP.s);
  },
};

// moves the blobs and returns where the wax is on average, so the light can follow it
function stir(blobs, t) {
  let rise = 0,
    x = 0,
    y = 0,
    mass = 0;
  BLOBS.forEach(([, period, size], i) => {
    const phase = (t * Math.PI * 2) / period + i * 2.4,
      u = 0.5 - 0.5 * Math.cos(phase),
      up = u * u * (3 - 2 * u);
    const speed = Math.abs(3 * u * (1 - u) * Math.sin(phase));
    const by = 0.02 + 0.93 * up,
      bx = Math.sin(t * 0.37 + i * 2.3) * 0.3 * SLENDER;
    blobs[i].set(bx, by, size * (0.9 + 0.2 * Math.sin(t * 0.8 + i)), 1 + Math.min(0.55, speed * 1.1));
    rise += up;
    x += bx * size;
    y += by * size;
    mass += size;
  });
  blobs[7].set(0, -0.03, 0.085 + 0.01 * Math.sin(t * 0.6), 0.6); // the pool at the bottom
  blobs[8].set(0, 1.02, 0.05, 0.6); //                               and what sticks under the cap
  return { rise: rise / BLOBS.length, x: x / mass, y: y / mass };
}
