// Composition root: which things are in the room, and who hears whom.
// To add something, write its entity, list it here, and wire the messages it cares about.
import { createStage } from './core/stage.js';
import { checkMessage } from './core/protocols.js';
import { createKit } from './models/kit.js';
import { CartridgeFactory } from './models/cartridge.js';
import { LABEL_FONTS } from './art/labels.js';
import { buildList, listKey } from './content/cartridges.js';
import { room } from './entities/room.js';
import { tv } from './entities/tv.js';
import { gameConsole } from './entities/console.js';
import { shelf } from './entities/shelf.js';
import { cartridge } from './entities/cartridge.js';
import { lamp } from './entities/lamp.js';
import { picker } from './entities/picker.js';
import { status } from './entities/status.js';
import { Access } from './systems/access.js';
import { Director } from './systems/director.js';
import { CameraMan } from './systems/camera.js';
import { Lens } from './systems/lens.js';
import { Overlay, Preferences } from './systems/overlay.js';

const service = (id, behavior) => ({ id, behaviors: [behavior] });

export const THINGS = () => [
  service('access', Access),
  service('director', Director),
  service('overlay', Overlay),
  service('preferences', Preferences),
  room(),
  tv(),
  gameConsole(),
  shelf(),
  lamp(),
  picker(),
  status(),
];
export const LAST = () => [service('camera', CameraMan), service('lens', Lens)]; // these draw what everyone else has moved

export const WIRING = {
  'target.offer': ['access'],
  'target.focus': ['access'],
  'target.miss': ['shelf', 'director'],
  'pointer.event': ['access'],
  'button.press': ['access'],
  'button.focus': ['access'],
  'drag.move': ['shelf'],
  'drag.end': ['shelf'],
  'wheel.turn': ['shelf'],
  'key.event': ['director'],
  'key.browse': ['shelf'],
  'key.lamp': ['lamp'],
  'key.play': ['tv'],
  'mode.enter': ['director'],
  'mode.leave': ['director'],
  'mode.rest': ['director'],
  'mode.changed': ['access', 'camera', 'overlay', 'shelf', 'lamp', 'console'],
  'cart.ready': ['shelf'],
  'shelf.open': ['shelf'],
  'shelf.take': ['shelf'],
  'media.insert': ['console'],
  'media.eject': ['console'],
  'media.changed': ['console', 'shelf', 'tv', 'status'],
  'screen.power': ['tv'],
  'screen.show': ['tv'],
  'light.level': ['lens'],
  'camera.shot': ['camera'],
  'camera.steady': ['camera'],
  'choice.open': ['picker'],
  'choice.value': ['picker'],
  'choice.close': ['picker'],
  'motion.toggle': ['preferences'],
  'motion.changed': ['console', 'overlay'],
  'content.changed': ['director', 'console', 'shelf', 'tv'],
  'props.changed': ['room', 'console', 'lamp'],
  'view.patch': ['overlay'],
  say: ['overlay'],
};

export function createRoom({ T, root, canvas, config, props, publish }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('WebGL is not available');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  Object.assign(renderer, { toneMapping: T.ACESFilmicToneMapping, toneMappingExposure: 1.05 });
  Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFSoftShadowMap });

  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.03, 30),
    kit = createKit(T, renderer);
  const clock = { now: performance.now(), dt: 0.016 },
    size = { w: 1, h: 1 };
  const motion = createMotion(),
    content = createContent(props),
    cartridges = new CartridgeFactory(T, kit.env);
  const context = {
    T,
    root,
    canvas,
    scene,
    camera,
    renderer,
    kit,
    config,
    clock,
    size,
    motion,
    content,
    cartridges,
    publish,
    pointer: { inside: false, x: 0, y: 0, nx: 0, ny: 0 },
    props: () => props,
    bounds: (nodes) => screenBounds(T, camera, canvas, nodes),
    keyboardInUse: () => root.dataset.keys === 'on',
  };
  const stage = createStage({ wiring: WIRING, clock, check: checkMessage });

  measure();
  THINGS().forEach((thing) => stage.add(thing, context));
  addCartridges();
  LAST().forEach((thing) => stage.add(thing, context));

  function addCartridges() {
    content.list.forEach((c) => stage.add(cartridge(c), context));
  }
  function measure() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    if (w === size.w && h === size.h) return;
    Object.assign(size, { w, h });
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function rebuildCartridges() {
    content.list.forEach((c) => stage.remove(c.id));
    content.update(props);
    addCartridges();
    stage.post({ type: 'content.changed' });
  }

  let raf = 0;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    clock.dt = Math.min(0.05, (now - clock.now) / 1000);
    clock.now = now;
    measure();
    stage.tick();
  };
  raf = requestAnimationFrame(frame);

  // labels are painted on canvas, so repaint them once the web fonts are in
  let gone = false;
  Promise.all(LABEL_FONTS.map((f) => document.fonts.load(f)))
    .then(() => {
      if (gone) return;
      cartridges.forgetTextures();
      rebuildCartridges();
      stage.post({ type: 'props.changed' });
    })
    .catch(() => {});

  return {
    post: stage.post,
    setProps(next) {
      const before = props;
      props = next;
      if (listKey(next) !== content.key) rebuildCartridges();
      if (JSON.stringify(before) !== JSON.stringify(next)) stage.post({ type: 'props.changed' });
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      motion.dispose();
      renderer.dispose();
    },
  };
}

function createContent(props) {
  const content = {
    get: (id) => content.list.find((c) => c.id === id) || null,
    update(next) {
      content.list = buildList(next);
      content.key = listKey(next);
    },
  };
  content.update(props);
  return content;
}

// Two different questions, so two flags:
//   still    nothing may move by itself (paused with the switch, or the system asks for less motion)
//   reduced  the system asks for less motion, so trips are short and the camera cuts
// Neither ever stops things from gliding when someone moves them.
function createMotion() {
  const query = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const motion = {
    paused: false,
    still: false,
    reduced: false,
    trip: (ms) => (motion.reduced ? Math.min(ms, 260) : ms),
    setPaused(paused) {
      motion.paused = paused;
      update();
      try {
        localStorage.setItem('ambient-paused', paused ? '1' : '');
      } catch (e) {
        /* private window */
      }
    },
    dispose: () => query && query.removeEventListener('change', update),
  };
  const update = () => {
    motion.reduced = !!(query && query.matches);
    motion.still = motion.paused || motion.reduced;
  };
  try {
    motion.paused = !!localStorage.getItem('ambient-paused');
  } catch (e) {
    /* private window */
  }
  if (query) query.addEventListener('change', update);
  update();
  return motion;
}

// the rectangle some meshes cover on screen, in page pixels
function screenBounds(T, camera, canvas, nodes) {
  const r = canvas.getBoundingClientRect(),
    v = new T.Vector3(),
    out = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  for (const node of nodes) {
    const g = node.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)
        .applyMatrix4(node.matrixWorld)
        .project(camera);
      const x = r.left + ((v.x + 1) / 2) * r.width,
        y = r.top + ((1 - v.y) / 2) * r.height;
      out.l = Math.min(out.l, x);
      out.r = Math.max(out.r, x);
      out.t = Math.min(out.t, y);
      out.b = Math.max(out.b, y);
    }
  }
  return { x: out.l, y: out.t, w: out.r - out.l, h: out.b - out.t };
}
