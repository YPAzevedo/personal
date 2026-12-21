// The cardboard box and the floating ring its cartridges form when you browse.
import { Model } from '../behaviors/index.js';
import { buildBox } from '../models/box.js';
import { nice } from '../content/cartridges.js';
import { ringCentre } from '../systems/shots.js';

export const shelf = () => ({ id: 'shelf', behaviors: [Model((ctx) => buildBox(ctx.kit)), Browse, RingLight] });

const Browse = {
  name: 'Browse',
  init: () => ({
    parts: new Map(), //   cartridge id → its pickable meshes
    out: null, //          what the slot is holding
    list: [], //           cartridges in the ring
    open: false,
    front: 0, //           index of the chosen cartridge
    turn: 0, //            the same, eased, so the ring glides
    flip: false,
    flipped: 0,
    drag: null,
    wheel: { sum: 0, at: 0 },
    hover: false,
    bob: 0,
  }),
  on: {
    'cart.ready'(s, m, ctx) {
      s.parts.set(m.from, m.parts);
      return [...(m.from === s.out ? [] : [home(s, ctx, m.from, { ms: 0 })]), offer(s, ctx)];
    },
    'content.changed'(s, m, ctx) {
      for (const id of s.parts.keys()) if (!ctx.content.get(id)) s.parts.delete(id);
      return [offer(s, ctx)];
    },
    'media.changed': (s, m) => void (s.out = m.cart),
    'shelf.take': (s, m, ctx) => [home(s, ctx, m.cart, { ms: m.ms || 0, arc: 0.05 })],

    'shelf.open'(s, m, ctx) {
      const list = ctx.content.list.map((c) => c.id).filter((id) => id !== s.out);
      if (s.open || !list.length) return;
      Object.assign(s, { open: true, list, front: 0, turn: 0, flip: false, flipped: 0 });
      const { floatIn, stagger } = ctx.config.browse,
        still = ctx.motion.still;
      return [
        { type: 'mode.enter', mode: 'browse' },
        ...list.map((id, i) => ({
          type: 'motion.follow',
          to: id,
          pose: () => ringPose(s, ctx, i),
          ms: still ? 0 : floatIn,
          delay: i * stagger,
          lift: [0.24, 0.1],
        })),
        ...chosen(s, ctx),
        { type: 'target.focus', part: list[0] },
      ];
    },
    'mode.changed'(s, m, ctx) {
      if (!s.open || m.mode === 'browse') return;
      s.open = false;
      const playing = m.mode === 'busy' ? s.list[s.front] : null;
      const { returnTime, stagger } = ctx.config.browse;
      const back = s.list
        .filter((id) => id !== playing)
        .map((id, i) =>
          home(s, ctx, id, { ms: ctx.motion.still ? 0 : returnTime, delay: i * stagger * 0.7, lift: [0.1, 0.24] }),
        );
      return [
        ...back,
        { type: 'view.patch', patch: { caption: null } },
        m.mode !== 'busy' && { type: 'target.focus', part: 'box' },
      ];
    },

    'target.hover': (s, m) => void (s.hover = m.part === 'box'),
    'target.press'(s, m, ctx) {
      if (m.part === 'box') return [{ type: 'shelf.open', to: ctx.id }];
      if (m.part === 'back') return [{ type: 'mode.leave' }];
      if (m.part === 'turn') return turnOver(s, ctx);
      const i = s.list.indexOf(m.part);
      if (i === s.front) return play(s);
      return go(s, ctx, m.by === 'pointer' ? s.front + Math.sign(i - s.front) : i);
    },
    // beside the front cartridge is a page-turn; above or below puts everything back
    'target.miss'(s, m, ctx) {
      if (!s.open) return;
      const b = ctx.bounds(s.parts.get(s.list[s.front]));
      const side = m.x < b.x ? -1 : m.x > b.x + b.w ? 1 : 0,
        reach = b.h * 0.45;
      const level = m.y > b.y - reach && m.y < b.y + b.h + reach;
      if (level && side && s.list[s.front + side]) return go(s, ctx, s.front + side);
      return [{ type: 'mode.leave' }];
    },
    'key.browse'(s, m, ctx) {
      if (!m.down) return;
      if (m.key === 'ArrowLeft') return go(s, ctx, s.front - 1);
      if (m.key === 'ArrowRight') return go(s, ctx, s.front + 1);
      if (m.key === 'f' || m.key === 'F') return turnOver(s, ctx);
      if (m.key === 'Enter') return play(s);
      if (m.key === 'Escape') return [{ type: 'mode.leave' }];
    },

    // sideways turns the ring, up or down turns the front cartridge over
    'drag.move'(s, m, ctx) {
      if (!s.open) return;
      s.drag = s.drag || { from: s.turn, across: Math.abs(m.dx) >= Math.abs(m.dy) };
      if (!s.drag.across) return;
      s.turn = clamp(s.drag.from - m.dx / pixelsPerCart(ctx), -0.45, s.list.length - 0.55);
      return go(s, ctx, Math.round(s.turn), true);
    },
    'drag.end'(s, m, ctx) {
      const drag = s.drag;
      s.drag = null;
      if (!s.open || !drag) return;
      if (!drag.across) return Math.abs(m.dy) > 30 ? turnOver(s, ctx) : undefined;
      return go(s, ctx, Math.round(s.turn - m.speed * 2.5));
    },
    'wheel.turn'(s, m, ctx) {
      if (!s.open) return;
      s.wheel.sum += m.delta;
      if (Math.abs(s.wheel.sum) < 50 || ctx.clock.now - s.wheel.at < 160) return;
      const step = Math.sign(s.wheel.sum);
      s.wheel = { sum: 0, at: ctx.clock.now };
      return go(s, ctx, s.front + step);
    },
  },
  frame(s, { clock, motion }) {
    const ease = (rate) => (motion.still ? 1 : Math.min(1, clock.dt * rate));
    s.bob += ((s.hover ? 1 : 0) - s.bob) * ease(8);
    s.flipped += ((s.flip ? 1 : 0) - s.flipped) * ease(6);
    if (!s.drag) s.turn += (s.front - s.turn) * ease(10);
  },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pixelsPerCart = ({ size, camera }) => Math.max(60, size.w * (camera.aspect < 1 ? 0.4 : 0.16));
const play = (s) => [{ type: 'media.insert', cart: s.list[s.front] }];

function go(s, ctx, i, dragging) {
  i = clamp(i, 0, s.list.length - 1);
  if (i === s.front) return;
  s.front = i;
  s.flip = false;
  const move = ctx.keyboardInUse() && !dragging;
  return [...chosen(s, ctx), say(s, ctx), move && { type: 'target.focus', part: s.list[i] }];
}

function turnOver(s, ctx) {
  s.flip = !s.flip;
  const title = nice(ctx.content.get(s.list[s.front]).title);
  return [offer(s, ctx), { type: 'say', text: `Showing the ${s.flip ? 'back' : 'front'} of ${title}` }];
}

const say = (s, ctx) => ({
  type: 'say',
  text: `${nice(ctx.content.get(s.list[s.front]).title)}, ${s.front + 1} of ${s.list.length}`,
});

const two = (n) => String(n).padStart(2, '0');
function chosen(s, ctx) {
  const c = ctx.content.get(s.list[s.front]);
  const caption = { title: nice(c.title), detail: `${two(s.front + 1)} / ${two(s.list.length)}`, dot: c.color };
  return [offer(s, ctx), { type: 'view.patch', patch: { caption } }];
}

function offer(s, { model, content }) {
  const box = {
    part: 'box',
    label: 'Cardboard box of cartridges, open',
    modes: ['desk', 'play'],
    order: 2,
    nodes: [...model.parts, ...[...s.parts].filter(([id]) => id !== s.out).flatMap(([, p]) => p)],
  };
  const ring = s.list
    .filter((id) => content.get(id) && s.parts.has(id))
    .map((id, i) => {
      const title = nice(content.get(id).title);
      return {
        part: id,
        label: i === s.front ? `Play ${title}` : `Bring ${title} to the front`,
        modes: ['browse'],
        order: i,
        nodes: s.parts.get(id),
      };
    });
  const front = s.parts.get(s.list[s.front]) || [];
  const extras = [
    {
      part: 'turn',
      label: s.flip ? 'See the front' : 'Turn over to see the back',
      modes: ['browse'],
      order: 20,
      nodes: front,
      strip: [0.78, 1],
      silent: true,
    },
    { part: 'back', label: 'Put the cartridges back', modes: ['browse'], order: 21, nodes: model.parts, silent: true },
  ];
  return { type: 'target.offer', targets: [box, ...ring, ...extras] };
}

// back into its place in the box, bobbing a little while the box is hovered
function home(s, ctx, id, trip) {
  const j = ctx.content.list.findIndex((c) => c.id === id);
  const pose = () => {
    const at = ctx.model.slotPose(j);
    at.p.y += s.bob * 0.012 * (ctx.motion.still ? 1 : 0.55 + 0.45 * Math.sin(ctx.clock.now / 170 + j * 1.3));
    return at;
  };
  return { type: 'motion.follow', to: id, pose, ...trip };
}

// place i on the ring: the front one is nearest, larger and lit
function ringPose(s, { T, clock, motion, pointer, config }, i) {
  const k = i - s.turn,
    near = 1 - Math.min(Math.abs(k), 1),
    t = clock.now / 1000,
    live = motion.still ? 0 : 1;
  const [x, y, z] = ringCentre(config),
    R = config.browse.radius;
  const a = k * Math.min(0.85, (2 * Math.PI) / Math.max(s.list.length, 4));
  const bob = live * (0.009 * Math.sin(t * 1.25 + i * 1.9) + 0.004 * Math.sin(t * 2.3 + i));
  const yaw =
    a * 0.7 +
    near * s.flipped * Math.PI +
    live *
      (near * (Math.sin(t * 0.5) * 0.16 + (pointer.inside ? pointer.nx : 0) * 0.22) +
        (1 - near) * Math.sin(t * 0.7 + i) * 0.12);
  const tilt = -0.12 + live * Math.sin(t * 0.9 + i * 2) * 0.05,
    roll = live * Math.sin(t * 0.8 + i * 1.3) * 0.05;
  return {
    p: new T.Vector3(x + Math.sin(a) * R, y + bob + near * 0.03 - 0.01, z + (Math.cos(a) - 1) * R * 0.8 + near * 0.05),
    q: new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll)),
    s: 1 + near * 0.14,
    lit: near,
  };
}

// a soft key light that comes up only while browsing
const RingLight = {
  name: 'RingLight',
  init({ T, scene, config }) {
    const light = new T.SpotLight(0xffe2c2, 0, 2.4, 0.42, 0.85, 1.4),
      [x, , z] = ringCentre(config);
    light.position.set(-0.32, 0.85, 0.95);
    light.target.position.set(x, 0.05, z);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow, { bias: -0.0005, radius: 5 });
    scene.add(light, light.target);
    return { light, on: 0 };
  },
  on: { 'mode.changed': (s, m) => void (s.on = m.mode === 'browse' ? 1.8 : 0) },
  frame: (s, { clock }) => void (s.light.intensity += (s.on - s.light.intensity) * Math.min(1, clock.dt * 3)),
};
