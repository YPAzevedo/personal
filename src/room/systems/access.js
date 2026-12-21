// One list of targets, two ways to reach them.
//
// Entities offer targets: { part, label, modes, nodes, … }. Optional: order, pressed, disabled,
// frame (meshes to draw the outline around), strip (part of the height), silent (no pointer).
// From that single list this service does the 3D hit test for fingers and mice, and lays an invisible,
// labelled button over each object for keyboards, screen readers and voice control.
// Nothing in the room has to know which of them was used.

const MIN_SIZE = 28; // px: small objects still get a comfortable hit area
const TAP_SLOP = 6; // px of movement before a press becomes a drag

export const Access = {
  name: 'Access',

  init: ({ T }) => ({
    offers: new Map(), // owner → targets
    mode: 'desk',
    listed: 'desk', // the mode whose targets are shown (stays put while the room is busy)
    ray: new T.Raycaster(),
    hover: null,
    keyboard: null, // target holding keyboard focus
    press: null,
    wantFocus: null,
    dirty: true,
  }),

  on: {
    'target.offer'(s, m) {
      s.offers.set(
        m.from,
        m.targets.map((t) => ({ ...t, owner: m.from, key: `${m.from}/${t.part}` })),
      );
      s.dirty = true;
    },
    'mode.changed'(s, m) {
      s.mode = m.mode;
      if (m.mode !== 'busy') s.listed = m.mode;
      s.press = null;
      s.dirty = true;
    },
    'target.focus'(s, m) {
      s.wantFocus = { key: `${m.from}/${m.part}`, tries: 60 };
    },
    'button.focus'(s, m) {
      s.keyboard = m.key;
    },
    'button.press'(s, m) {
      const target = live(s).find((t) => t.key === m.key);
      return press(s, target, 'button');
    },

    'pointer.event'(s, m, ctx) {
      aimPointer(ctx, m);
      if (m.kind === 'down') s.press = { x: m.x, y: m.y, at: ctx.clock.now, moved: false };
      if (m.kind === 'leave') ctx.pointer.inside = false;
      const p = s.press;
      if (!p) return;
      const dx = m.x - p.x,
        dy = m.y - p.y;
      if (Math.hypot(dx, dy) > TAP_SLOP) p.moved = true;
      if (m.kind === 'move' && p.moved) return [{ type: 'drag.move', dx, dy }];
      if (m.kind === 'cancel') {
        s.press = null;
        return p.moved && [{ type: 'drag.end', dx, dy, speed: 0 }];
      }
      if (m.kind === 'up') {
        s.press = null;
        if (p.moved) return [{ type: 'drag.end', dx, dy, speed: dx / Math.max(16, ctx.clock.now - p.at) }];
        const target = find(s, ctx, m.x, m.y);
        return target ? press(s, target, 'pointer') : s.mode !== 'busy' && [{ type: 'target.miss', x: m.x, y: m.y }];
      }
    },
  },

  frame(s, ctx) {
    const out = [];
    const touching =
      ctx.pointer.inside && !(s.press && s.press.moved) ? find(s, ctx, ctx.pointer.x, ctx.pointer.y) : null;
    const hovered = touching || (ctx.keyboardInUse() && live(s).find((t) => t.key === s.keyboard)) || null;
    ctx.canvas.style.cursor = touching ? 'pointer' : 'default';
    if ((hovered && hovered.key) !== (s.hover && s.hover.key)) {
      if (s.hover) out.push({ type: 'target.hover', to: s.hover.owner, part: null });
      if (hovered) out.push({ type: 'target.hover', to: hovered.owner, part: hovered.part });
      s.hover = hovered;
    }
    if (s.dirty) {
      s.dirty = false;
      out.push({
        type: 'view.patch',
        patch: { targets: visible(s).map(({ key, label, pressed, disabled }) => ({ key, label, pressed, disabled })) },
      });
    }
    layOver(s, ctx);
    return out;
  },
};

const visible = (s) =>
  [...s.offers.values()]
    .flat()
    .filter((t) => t.modes.includes(s.listed))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
const live = (s) => (s.mode === 'busy' ? [] : visible(s));

function press(s, target, by) {
  if (!target || target.disabled) return;
  return [{ type: 'target.press', to: target.owner, part: target.part, by }];
}

function aimPointer({ pointer, canvas }, { x, y }) {
  const r = canvas.getBoundingClientRect();
  Object.assign(pointer, {
    inside: true,
    x,
    y,
    nx: ((x - r.left) / r.width) * 2 - 1,
    ny: 1 - ((y - r.top) / r.height) * 2,
  });
}

// What is under the pointer: the object itself, or a small object right beside it.
function find(s, ctx, x, y) {
  const targets = live(s).filter((t) => !t.silent);
  s.ray.setFromCamera({ x: ctx.pointer.nx, y: ctx.pointer.ny }, ctx.camera);
  const owners = new Map();
  targets.forEach((t) => t.nodes.forEach((node) => owners.set(node, t)));
  const hit = s.ray.intersectObjects([...owners.keys()], false)[0];
  if (hit) return owners.get(hit.object);
  return targets.find((t) => {
    const b = ctx.bounds(t.nodes);
    if (b.w > MIN_SIZE && b.h > MIN_SIZE) return false;
    const r = grow(b);
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  });
}

function grow(b) {
  const w = Math.max(b.w, MIN_SIZE),
    h = Math.max(b.h, MIN_SIZE);
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}

// Keeps each invisible button exactly over its object, and focus where it belongs.
function layOver(s, ctx) {
  const buttons = new Map([...ctx.root.querySelectorAll('[data-target]')].map((el) => [el.dataset.target, el]));
  const origin = ctx.root.getBoundingClientRect();
  for (const target of visible(s)) {
    const el = buttons.get(target.key);
    if (!el) continue;
    let r = grow(ctx.bounds(target.frame || target.nodes));
    if (target.strip)
      r = {
        x: r.x,
        w: r.w,
        y: r.y + r.h * target.strip[0],
        h: Math.max(MIN_SIZE, r.h * (target.strip[1] - target.strip[0])),
      };
    const x = Math.max(0, r.x - origin.left),
      y = Math.max(0, r.y - origin.top);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.style.width = `${Math.max(MIN_SIZE, Math.min(r.x - origin.left + r.w, origin.width) - x).toFixed(1)}px`;
    el.style.height = `${Math.max(MIN_SIZE, Math.min(r.y - origin.top + r.h, origin.height) - y).toFixed(1)}px`;
  }
  keepFocus(s, buttons);
}

// The page reuses button elements when the list changes, so focus is only moved once the page
// shows the current list, and is put back on its target if the element under it was reused.
function keepFocus(s, buttons) {
  const keys = visible(s).map((t) => t.key);
  if (s.mode === 'busy' || keys.length !== buttons.size || keys.some((k) => !buttons.has(k))) return;
  const held = document.activeElement,
    slipped = held && held.dataset.target && held.dataset.target !== s.keyboard;
  const key = s.wantFocus ? s.wantFocus.key : slipped ? s.keyboard : null;
  if (!key) return;
  const el = buttons.get(key) || (slipped ? held : null);
  if (el) {
    s.keyboard = el.dataset.target;
    el.focus({ preventScroll: true });
  }
  if (el || !s.wantFocus || --s.wantFocus.tries <= 0) s.wantFocus = null;
}
