// The console: a slot that runs the insert choreography, and four switches that work.
import { Model } from '../behaviors/index.js';
import { buildConsole } from '../models/console.js';
import { STYLES } from '../art/labels.js';
import { nice } from '../content/cartridges.js';

export const gameConsole = () => ({
  id: 'console',
  behaviors: [Model((ctx) => buildConsole(ctx.kit)), Slot, Switches, Badge],
});

const timing = (n, { insert }, still) => {
  const t = { ...insert.defaults, ...((insert.overrides || {})[n] || {}) };
  return still ? { ...t, off: 0, eject: 0, fly: 0, boot: 0, on: 140, camera: 'stay' } : t;
};

const Slot = {
  name: 'Slot',
  init({ T }) {
    const level = new T.Quaternion();
    const pose = (x, y, z) => {
      const p = new T.Vector3(x, y, z);
      return () => ({ p, q: level });
    };
    return {
      cart: null,
      busy: false,
      inserts: 0,
      above: pose(0, 0.36, 0.24),
      seat: (style) => pose(0, 0.132 - STYLES[style].h, 0.15),
    };
  },
  on: {
    'media.insert'(s, { cart }, { config, motion, content }) {
      if (s.busy || cart === s.cart || !content.get(cart)) return;
      const t = timing(s.inserts++, config, motion.still);
      const out = begin(s, t, t.camera === 'wide' ? 'desk' : undefined, `Loading ${nice(content.get(cart).title)}`);
      const start = Math.max(t.off, s.cart ? t.eject * 0.5 : 0),
        seated = start + t.fly;
      const seat = s.seat(content.get(cart).style);
      s.cart = cart;
      if (t.fly)
        out.push({
          type: 'motion.follow',
          to: cart,
          after: start,
          pose: s.above,
          ms: t.fly * 0.7,
          arc: 0.08,
          spin: 0.6,
        });
      out.push(
        { type: 'motion.follow', to: cart, after: start + t.fly * 0.7, pose: seat, ms: t.fly * 0.3, easeIn: true },
        { type: 'media.changed', after: seated, cart },
        { type: 'screen.show', after: seated + 40, cart, boot: t.boot },
        { type: 'screen.power', after: seated + 40, on: true, ms: t.on },
        { type: 'mode.rest', after: seated + 40, mode: 'play' },
        {
          type: 'settled',
          local: true,
          after: seated + 60 + (t.boot || t.on),
          focus: content.get(cart).kind === 'game' ? null : 'eject',
          text: `Now playing ${nice(content.get(cart).title)}`,
        },
        { type: 'camera.shot', after: seated + 40, shot: 'play' },
      );
      return out;
    },
    'media.eject'(s, m, { config, motion }) {
      if (s.busy || !s.cart) return;
      const t = timing(-1, config, motion.still);
      const out = begin(s, t, undefined, 'Ejecting'),
        at = Math.max(t.off, t.eject * 0.5);
      s.cart = null;
      out.push(
        { type: 'media.changed', after: at, cart: null },
        { type: 'screen.show', after: at, cart: null, boot: 0 },
        { type: 'screen.power', after: at, on: true, ms: t.on },
        { type: 'mode.rest', after: at, mode: 'desk' },
        { type: 'settled', local: true, after: at + t.on, focus: 'open', text: 'Cartridge back in the box' },
      );
      return out;
    },
    settled(s, m) {
      s.busy = false;
      return [
        { type: 'mode.leave' },
        { type: 'say', text: m.text },
        m.focus && { type: 'target.focus', part: m.focus },
      ];
    },
    'content.changed'(s, m, { content }) {
      if (!s.cart) return;
      if (content.get(s.cart))
        return [{ type: 'motion.follow', to: s.cart, pose: s.seat(content.get(s.cart).style), ms: 0 }];
      s.cart = null;
      return [{ type: 'mode.rest', mode: 'desk' }, { type: 'mode.leave' }, { type: 'media.changed', cart: null }];
    },
  },
};

// shared opening of both sequences: screen off, and whatever is in the slot goes home
function begin(s, t, shot, text) {
  s.busy = true;
  const out = [
    { type: 'mode.enter', mode: 'busy', shot },
    { type: 'screen.power', on: false, ms: t.off },
    { type: 'say', text },
  ];
  if (s.cart) {
    if (t.eject) out.push({ type: 'motion.follow', to: s.cart, pose: s.above, ms: t.eject * 0.3 });
    out.push({ type: 'shelf.take', after: t.eject * 0.3, cart: s.cart, ms: t.eject * 0.7 });
  }
  return out;
}

// What each switch says, and what it asks for. The labels are painted on the console.
const SWITCHES = {
  motion: {
    order: 4,
    label: (s) => (s.paused ? 'Play motion' : 'Pause motion'),
    ask: { type: 'motion.toggle' },
    up: (s) => !s.paused,
  },
  read: { order: 5, label: () => 'Read everything as text', ask: { type: 'mode.enter', mode: 'reader' } },
  open: { order: 1, label: (s, n) => `Open the box, ${n} cartridges`, ask: { type: 'shelf.open' } },
  eject: {
    order: 3,
    label: () => 'Eject cartridge',
    ask: { type: 'media.eject' },
    up: (s) => !!s.cart,
    off: (s) => !s.cart,
  },
};

const Switches = {
  name: 'Switches',
  init: () => ({ paused: false, cart: null, flicked: {}, hover: null }),
  start: offer,
  on: {
    'motion.changed'(s, m, ctx) {
      s.paused = m.paused;
      return offer(s, ctx);
    },
    'media.changed'(s, m, ctx) {
      s.cart = m.cart;
      return offer(s, ctx);
    },
    'content.changed': (s, m, ctx) => offer(s, ctx),
    'target.hover': (s, m) => void (s.hover = m.part),
    'target.press'(s, m, { clock }) {
      s.flicked[m.part] = clock.now;
      const { ask } = SWITCHES[m.part];
      return [ask, { ...ask, local: true }];
    },
    'mode.changed': (s, m) => (m.was === 'reader' ? [{ type: 'target.focus', part: 'read' }] : undefined),
  },
  frame(s, { model, clock, motion }) {
    for (const name in SWITCHES) {
      const { lever, group } = model.switches[name],
        held = clock.now - (s.flicked[name] || -1e9) < 180;
      const up = SWITCHES[name].up ? SWITCHES[name].up(s) : held;
      const k = motion.still ? 1 : Math.min(1, clock.dt * 18);
      lever.rotation.x += ((up ? -0.45 : 0.45) - lever.rotation.x) * k;
      lever.position.y += ((up ? 0.008 : 0) - lever.position.y) * k;
      group.scale.setScalar(group.scale.x + ((s.hover === name ? 1.12 : 1) - group.scale.x) * k);
    }
    model.conLed.emissiveIntensity = s.cart ? 3 : 0;
  },
};

function offer(s, { model, content }) {
  const targets = Object.entries(SWITCHES).map(([part, w]) => ({
    part,
    label: w.label(s, content.list.length),
    disabled: w.off ? w.off(s) : false,
    modes: ['desk', 'play'],
    nodes: model.switches[part].parts,
    order: w.order,
  }));
  return [{ type: 'target.offer', targets }];
}

const Badge = {
  name: 'Badge',
  on: { 'props.changed': (s, m, { model }) => model.redrawFace() },
};
