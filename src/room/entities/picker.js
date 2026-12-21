// A picker made of floating drops and glass beads. It shows any `choice.open` it receives
// and answers with `choice.made`; it doesn't know what the values are for.
import { shotFor } from '../systems/shots.js';

export const picker = () => ({ id: 'picker', behaviors: [Drops] });

const Drops = {
  name: 'Drops',
  init: () => ({
    asker: null,
    open: false,
    at: 0,
    items: [],
    values: {},
    hover: null,
    rings: {},
    group: null,
    size: '',
  }),
  on: {
    'choice.open'(s, m, ctx) {
      build(s, m, ctx);
      Object.assign(s, {
        asker: m.from,
        open: true,
        at: ctx.clock.now,
        values: m.values,
        origin: new ctx.T.Vector3(...m.at),
        shot: m.shot,
      });
      lay(s, ctx);
      const first = Object.keys(m.groups)[0];
      return [offer(s), { type: 'target.focus', part: partOf(first, m.values[first]) }];
    },
    'choice.value'(s, m, ctx) {
      s.values = m.values;
      if (!s.open) return;
      return [
        offer(s),
        m.moved && ctx.keyboardInUse() && { type: 'target.focus', part: partOf(m.moved, m.values[m.moved]) },
      ];
    },
    'choice.close'(s, m, { clock }) {
      Object.assign(s, { open: false, at: clock.now });
    },
    'target.hover': (s, m) => void (s.hover = m.part),
    'target.press'(s, m, { clock }) {
      const item = s.items.find((o) => o.part === m.part);
      item.pop = clock.now;
      return [{ type: 'choice.made', to: s.asker, group: item.group, value: item.value }];
    },
  },
  frame(s, ctx) {
    if (!s.group) return;
    const size = `${ctx.size.w}x${ctx.size.h}`;
    if (s.open && size !== s.size) lay(s, ctx);
    s.group.visible = s.items.map((o) => float(o, s, ctx)).some(Boolean);
  },
};

const partOf = (group, value) => `${group}:${value.toLowerCase()}`;

const offer = (s) => ({
  type: 'target.offer',
  targets: s.items.map((o, i) => ({
    part: o.part,
    label: `${o.name} ${o.group}`,
    pressed: partOf(o.group, s.values[o.group]) === o.part,
    modes: ['lamp'],
    order: i,
    nodes: [o.touch],
    frame: [o.body],
  })),
});

// the first group is solid drops, the others glass beads with a drop of the first inside
function build(s, { groups }, { T, scene, kit }) {
  if (s.group) return;
  s.group = new T.Group();
  s.white = new T.Color('#ffffff');
  scene.add(s.group);
  const ball = new T.SphereGeometry(1, 40, 24),
    reach = new T.SphereGeometry(1.7, 10, 8),
    flat = new T.PlaneGeometry(1, 1);
  const ghost = new T.MeshBasicMaterial({ visible: false }),
    ring = new T.RingGeometry(1.5, 1.62, 64);
  const onDesk = (geometry, options) => {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        ...options,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    s.group.add(mesh);
    return mesh;
  };
  Object.entries(groups).forEach(([group, list], row) => {
    s.rings[group] = onDesk(ring, { color: 0xffffff, blending: T.AdditiveBlending, polygonOffsetFactor: -4 });
    list.forEach(([name, value], i) => {
      const o = {
        part: partOf(group, value),
        group,
        name,
        value,
        row,
        i,
        count: list.length,
        k: s.items.length,
        pos: new T.Vector3(),
        r: 0.01,
        pop: -1e9,
        sel: 0,
        hov: 0,
      };
      o.holder = new T.Group();
      o.skin = row
        ? glass(T, value, kit.env)
        : new T.MeshStandardMaterial({ color: value, emissive: value, emissiveIntensity: 0.45, roughness: 0.4 });
      const body = new T.Mesh(ball, o.skin);
      if (row) {
        o.core = new T.MeshStandardMaterial({ emissiveIntensity: 0.9, roughness: 0.45 });
        const core = new T.Mesh(ball, o.core);
        core.scale.set(0.42, 0.38, 0.42);
        body.renderOrder = 2;
        o.holder.add(core);
      } else body.scale.y = 0.86;
      o.body = body;
      o.touch = new T.Mesh(reach, ghost);
      o.holder.add(body, o.touch);
      o.shadow = onDesk(flat, { color: 0x000000, alphaMap: kit.contactTexture, polygonOffsetFactor: -3 });
      o.shadow.renderOrder = 1;
      s.group.add(o.holder);
      s.items.push(o);
    });
  });
}

function glass(T, value, envMap) {
  const clear = value === 'clear';
  return new T.MeshPhysicalMaterial({
    color: clear ? 0xdfe6ee : value,
    emissive: clear ? 0x000000 : value,
    emissiveIntensity: 0.22,
    envMap,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: clear ? 0.28 : 0.78,
    depthWrite: false,
  });
}

// finds the spot over the desk that will appear at a chosen place on screen once the camera arrives
function lay(s, ctx) {
  const {
      T,
      size: { w, h },
    } = ctx,
    phone = w < h,
    view = ctx.camera.clone(),
    goal = shotFor(s.shot, ctx);
  s.size = `${w}x${h}`;
  view.position.copy(goal.pos);
  view.lookAt(goal.look);
  view.updateMatrixWorld();
  const ray = new T.Raycaster(),
    unit = (Math.tan((view.fov * Math.PI) / 360) * 2) / h;
  const gap = phone ? Math.min(40, (w - 56) / 8) : 42,
    radius = phone ? 12 : 13.5,
    rows = phone ? [148, 98] : [166, 112];
  const over = (x, y, height) => {
    ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, view);
    const at = new T.Vector3();
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -height), at) ? at : ray.ray.at(0.6, at);
  };
  s.items.forEach((o) => {
    const x = w / 2 + (o.i - (o.count - 1) / 2) * gap,
      y = h - rows[o.row];
    o.r = radius * unit * over(x, y, 0.03).distanceTo(view.position);
    o.pos.copy(over(x, y, o.r * 1.9 + 0.004));
  });
}

const unit = (v) => Math.max(0, Math.min(1, v));

function float(o, s, { clock, motion }) {
  const { still, reduced } = motion,
    since = clock.now - s.at,
    t = clock.now / 1000;
  const u = s.open
    ? reduced
      ? 1
      : unit((since - 250 - o.k * 38) / 760)
    : reduced
      ? 0
      : 1 - unit((since - (s.items.length - 1 - o.k) * 18) / 420);
  o.holder.visible = o.shadow.visible = u > 0;
  const chosen = partOf(o.group, s.values[o.group]) === o.part,
    ring = s.rings[o.group];
  if (chosen) ring.material.opacity = 0;
  if (!u) return false;

  const e = s.open ? 1 - Math.pow(1 - u, 3) : u * u,
    k = Math.min(1, clock.dt * 9);
  o.sel += ((chosen ? 1 : 0) - o.sel) * k;
  o.hov += ((s.hover === o.part ? 1 : 0) - o.hov) * k;
  const bob = still ? 0 : Math.sin(t * 1.3 + o.k * 1.7) * o.r * 0.28,
    pop = reduced ? 0 : unit(1 - (clock.now - o.pop) / 380);
  o.holder.position.lerpVectors(s.origin, o.pos, e);
  o.holder.position.y += Math.sin(Math.PI * e) * 0.07 + (bob + o.r * (0.9 * o.sel + 0.3 * o.hov)) * e;
  o.holder.scale.setScalar(
    o.r * (0.15 + 0.85 * e) * (1 + 0.28 * o.sel + 0.12 * o.hov + 0.25 * Math.sin(pop * Math.PI)),
  );
  if (!still) o.holder.rotation.y = t * 0.4 + o.k;

  if (o.core) {
    const first = Object.values(s.values)[0];
    o.core.color.set(first);
    o.core.emissive.set(first);
    o.skin.emissiveIntensity = 0.18 + 0.25 * o.sel;
  } else o.skin.emissiveIntensity = 0.38 + 0.75 * o.sel + 0.2 * o.hov;

  o.shadow.position.set(o.holder.position.x, 0.0009, o.holder.position.z);
  o.shadow.scale.setScalar(o.r * 3.4 * (1 + 0.2 * o.sel));
  o.shadow.material.opacity = 0.5 * e * (1 - 0.35 * o.sel);
  if (chosen) {
    ring.position.set(o.pos.x, 0.0012, o.pos.z);
    ring.scale.setScalar(o.r * (1.05 + 0.08 * Math.sin(t * 2.2)));
    ring.material.opacity = 0.45 * e;
    ring.material.color.set(o.value === 'clear' ? '#ffffff' : o.value).lerp(s.white, 0.5);
  }
  return true;
}
