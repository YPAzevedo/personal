// Lost Signal: a battery pinball toy. Sizes are in centimetres of the real thing,
// measured from a 1979 one (26 wide, 40.5 deep, 13.5 tall), then scaled to the room.
import { mk } from '../canvas.js';
import { paintCard, paintCounter, paintHeader, paintPlayfield } from '../pinball/art.js';
import { ARCH, BACKS, BALL, BUMPER, BUMPERS, FIELD, FLIPPER, GATE, GUIDE, GUIDES, KICKERS, LANE, PIVOTS, ROLLOVERS } from '../pinball/layout.ts';

/** Where it sits, and how big the room's toys are drawn next to real ones. */
export const PINBALL = { x: -0.615, z: 0.47, turn: 0.1, scale: 0.0132 };
export const TILT = 0.108; // the slope of the table, in radians
export const SIZE = { width: 26, depth: 40.5 };
const BASE = 4.6; // from the desk to the middle of the playfield
const WALL = 2.5; // how far the sides stand above it

/**
 * Playfield coordinates to the model's: the field lies in x and -z, with y as height.
 * @param {readonly [number, number]} point @param {number} [height]
 * @returns {[number, number, number]}
 */
export const onField = ([x, y], height = 0) => [x - FIELD.width / 2, height, FIELD.height / 2 - y + 1.7];

export function buildPinball(kit) {
  const { T, RB, add, contact, env, std } = kit;
  const object = new T.Group();
  object.position.set(PINBALL.x, 0, PINBALL.z);
  object.rotation.y = PINBALL.turn;
  object.scale.setScalar(PINBALL.scale);
  const table = new T.Group();
  table.position.y = BASE;
  table.rotation.x = TILT;
  object.add(table);

  const shell = std({ color: 0xd9ceb4, roughness: 0.46, envMap: env, envMapIntensity: 0.5 });
  const orange = std({ color: 0xe4541c, roughness: 0.36, envMap: env, envMapIntensity: 0.6 });
  const dark = std({ color: 0x14152c, roughness: 0.5 });
  const steel = std({ color: 0xe4e8ee, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 2.2 });
  const clear = new T.MeshPhysicalMaterial({
    color: 0xcfe0ee, roughness: 0.12, transparent: true, opacity: 0.34, clearcoat: 1, envMap: env, envMapIntensity: 1.6, depthWrite: false,
  });
  const print = (canvas, options) => {
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 16;
    return std({ map, roughness: 0.42, ...options });
  };
  const place = (mesh, point, height) => {
    mesh.position.set(...onField(point, height));
    return mesh;
  };
  /** A flat shape on the field, pulled up to a height. */
  const raise = (points, height, material, bevel = 0) => {
    const shape = new T.Shape();
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: height - bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 24,
    });
    geometry.rotateX(-Math.PI / 2);
    const mesh = add(geometry, material, 0, 0, 0, table);
    return place(mesh, [0, 0], 0);
  };
  /** A wall with round ends, of the same thickness the ball feels. */
  const rail = (a, b, radius, height, material) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const points = [];
    for (let i = 0; i <= 10; i++) points.push([Math.cos(-Math.PI / 2 + (i / 10) * Math.PI) * radius + length, Math.sin(-Math.PI / 2 + (i / 10) * Math.PI) * radius]);
    for (let i = 0; i <= 10; i++) points.push([Math.cos(Math.PI / 2 + (i / 10) * Math.PI) * radius, Math.sin(Math.PI / 2 + (i / 10) * Math.PI) * radius]);
    const c = Math.cos(turn),
      s = Math.sin(turn);
    return raise(points.map(([x, y]) => [a[0] + x * c - y * s, a[1] + x * s + y * c]), height, material);
  };

  // ── the case ──
  const parts = [];
  const body = (mesh) => {
    parts.push(mesh);
    return mesh;
  };
  const middle = 0;
  body(add(RB(SIZE.width, 4.2, SIZE.depth, 1.1, 4), shell, 0, -2.35, middle, table));
  const side = (SIZE.width - FIELD.width) / 2;
  for (const s of [-1, 1]) {
    body(add(RB(side, 4.2, SIZE.depth - 0.4, 0.8, 4), shell, s * (FIELD.width / 2 + side / 2), WALL - 2.1, middle, table));
    // flipper buttons, low on each side where fingers wrap round
    const button = add(new T.CylinderGeometry(1.15, 1.25, 0.9, 40), orange, s * (SIZE.width / 2 + 0.3), -0.6, 13.4, table);
    button.rotation.z = Math.PI / 2;
    body(button);
  }
  // front lip, with the plunger through it
  const lip = SIZE.depth / 2 - (FIELD.height / 2 + 1.7) + 1.4;
  body(add(RB(SIZE.width, 4.4, lip, 0.9, 4), shell, 0, WALL - 2.2, SIZE.depth / 2 - lip / 2, table));
  const card = add(new T.PlaneGeometry(11.8, 11.8 * (216 / 980)), print(paintCard(), { roughness: 0.6 }), -5, WALL + 0.02, SIZE.depth / 2 - 1.95, table, false);
  card.rotation.x = -Math.PI / 2;
  // feet: the back stands on two
  for (const s of [-1, 1]) {
    add(RB(2.4, 4.4, 1.6, 0.4), orange, s * 9.6, 2.2, -16.6, object);
    add(new T.CylinderGeometry(0.9, 1, 0.8, 24), dark, s * 10.4, 0.4, 17.4, object);
  }

  // ── the header ──
  const back = -SIZE.depth / 2;
  body(add(RB(SIZE.width + 0.6, 7.4, 6.6, 0.9, 5), shell, 0, WALL + 0.9, back + 3.2, table));
  const face = new T.Group();
  face.position.set(0, WALL + 1.75, back + 6.6);
  table.add(face);
  const headerPrint = print(paintHeader(), { emissive: 0xffffff, emissiveIntensity: 0.22 });
  headerPrint.emissiveMap = headerPrint.map;
  add(new T.PlaneGeometry(23.4, 23.4 * (260 / 1240)), headerPrint, 0, 0, 0, face, false).receiveShadow = false;
  const counterCanvas = mk(400, 100);
  paintCounter(counterCanvas, 0);
  const counterMap = new T.CanvasTexture(counterCanvas);
  counterMap.encoding = T.sRGBEncoding;
  const lens = new T.MeshBasicMaterial({ map: counterMap, toneMapped: false });
  add(RB(9.9, 2.5, 0.3, 0.12), shell, -5.55, 0.12, 0.02, face, false);
  add(new T.PlaneGeometry(9.1, 1.95), lens, -5.55, 0.12, 0.2, face, false);
  const carrier = std({ color: 0x4a0a0a, emissive: 0xff2a18, emissiveIntensity: 0.15, roughness: 0.25 });
  add(RB(3, 1.9, 0.4, 0.2), carrier, 2.4, 0.12, 0.12, face, false);
  const pips = [0, 1, 2].map((i) => {
    const material = std({ color: 0x3a2208, emissive: 0xffb52e, emissiveIntensity: 0.1, roughness: 0.3 });
    add(new T.CylinderGeometry(0.55, 0.55, 0.3, 28), material, 5.75 + i * 1.65, 0.12, 0.1, face, false).rotation.x = Math.PI / 2;
    return material;
  });
  add(RB(6.4, 0.7, 1.1, 0.3), orange, -6.4, WALL + 4.75, back + 3.2, table);
  add(RB(1.5, 0.8, 0.9, 0.25), orange, 6.6, WALL + 4.7, back + 3.2, table);
  for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.25, 0.1, 2.6), dark, 1.0 + i * 0.6, WALL + 4.6, back + 3.2, table, false);

  // ── the field ──
  const fieldPrint = print(paintPlayfield(), { roughness: 0.3, envMap: env, envMapIntensity: 0.35, emissive: 0xffffff, emissiveIntensity: 0.05 });
  fieldPrint.emissiveMap = fieldPrint.map;
  const field = add(new T.PlaneGeometry(FIELD.width, FIELD.height), fieldPrint, ...onField([FIELD.width / 2, FIELD.height / 2], 0.02), table, false);
  field.rotation.x = -Math.PI / 2;
  parts.push(field);
  // the corners the arch leaves over
  for (const s of [-1, 1]) {
    const points = [[ARCH.x, FIELD.height + 0.4], [ARCH.x + s * 10.6, FIELD.height + 0.4], [ARCH.x + s * 10.6, ARCH.y]];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * (Math.PI / 2);
      points.push([ARCH.x + s * Math.cos(a) * ARCH.radius, ARCH.y + Math.sin(a) * ARCH.radius]);
    }
    raise(points, WALL - 0.35, shell);
  }
  // the apron hides where lost balls go
  raise([[0, -1.7], [0, 2.5], [4.2, 1.2], [15.1, 1.2], [LANE.left, 2.5], [FIELD.width, LANE.floor - 0.05], [FIELD.width, -1.7]], 1.5, shell, 0.12);

  rail([LANE.left, 0], [LANE.left, LANE.top], 0.12, 1.7, clear);
  for (const guide of GUIDES) for (let i = 1; i < guide.length; i++) rail(guide[i - 1], guide[i], GUIDE, 1.5, clear);
  for (const wall of BACKS) for (let i = 1; i < wall.length; i++) rail(wall[i - 1], wall[i], GUIDE, 1.4, clear);
  for (const guide of GUIDES) for (const point of guide) place(add(new T.CylinderGeometry(0.17, 0.17, 1.75, 16), steel, 0, 0, 0, table), point, 0.87);
  rail(GATE[0], [LANE.left + 0.5, LANE.top + 1.2], 0.06, 1.2, steel);

  const kickers = KICKERS.map(({ from, kind, to }) => {
    const mesh = rail(from, to, GUIDE + 0.08, kind === 'kicker' ? 1.6 : 1.2, orange);
    for (const point of [from, to]) place(add(new T.CylinderGeometry(0.32, 0.36, 1.75, 20), shell, 0, 0, 0, table), point, 0.87);
    return mesh;
  });

  const bumpers = BUMPERS.map((point) => {
    const group = new T.Group();
    group.position.set(...onField(point));
    table.add(group);
    const glow = std({ color: 0x5a1c06, emissive: 0xff7a2a, emissiveIntensity: 0.2, roughness: 0.4 });
    const profile = [[1.1, 0], [1.15, 0.5], [0.95, 0.9], [BUMPER, 1.35], [BUMPER, 1.6], [1.2, 1.75], [0, 1.75]].map(([r, y]) => new T.Vector2(r, y));
    add(new T.LatheGeometry(profile, 48), orange, 0, 0, 0, group);
    add(new T.CylinderGeometry(1.18, 1.18, 0.55, 40), glow, 0, 0.3, 0, group, false);
    const cap = [[0, 2.02], [0.35, 2.0], [0.45, 1.92], [0.8, 1.9], [0.9, 1.84], [1.08, 1.8], [1.12, 1.7]].map(([r, y]) => new T.Vector2(r, y)).reverse();
    add(new T.LatheGeometry(cap, 48), steel, 0, 0, 0, group);
    return { group, glow };
  });

  const letters = ROLLOVERS.map((point, i) => {
    const c = mk(128, 128),
      g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#141534';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '92px Bungee, sans-serif';
    g.fillText('SOS'[i], 64, 70);
    const map = new T.CanvasTexture(c);
    map.encoding = T.sRGBEncoding;
    const material = std({ color: 0x6a5524, map, emissive: 0xffc02e, emissiveMap: map, emissiveIntensity: 0.06, roughness: 0.35 });
    const lamp = add(new T.CircleGeometry(0.92, 40), material, ...onField([point[0], point[1] - 1.35], 0.05), table, false);
    lamp.rotation.x = -Math.PI / 2;
    const wire = add(new T.TorusGeometry(0.55, 0.06, 8, 24, Math.PI), steel, ...onField(point, 0), table, false);
    wire.rotation.y = Math.PI / 2;
    return { material, wire };
  });

  const paddle = (thick, thin, length) => {
    const shape = new T.Shape();
    const lean = Math.asin((thick - thin) / length);
    shape.absarc(0, 0, thick, Math.PI / 2 - lean, Math.PI * 1.5 + lean, false);
    shape.absarc(length, 0, thin, -Math.PI / 2 + lean, Math.PI / 2 - lean, false);
    const geometry = new T.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelOffset: -0.08, bevelSegments: 3, curveSegments: 20 });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  };
  const flippers = Object.fromEntries(Object.entries(PIVOTS).map(([which, point]) => {
    const group = new T.Group();
    group.position.set(...onField(point, 0.35));
    table.add(group);
    const blade = add(paddle(FLIPPER.thick, FLIPPER.thin, FLIPPER.length), orange, 0, 0, 0, group);
    add(new T.CylinderGeometry(0.36, 0.42, 0.5, 28), shell, 0, 1.05, 0, group);
    add(new T.CylinderGeometry(0.16, 0.16, 0.12, 6), steel, 0, 1.33, 0, group, false);
    return [which, { group, blade }];
  }));

  // the plunger, its spring and its knob
  const plunger = new T.Group();
  plunger.position.set(...onField([LANE.x, 0], 0.55));
  table.add(plunger);
  add(new T.CylinderGeometry(0.16, 0.16, 7.2, 16), steel, 0, 0, 1.4, plunger).rotation.x = Math.PI / 2;
  add(new T.CylinderGeometry(0.42, 0.42, 0.5, 24), dark, 0, 0, -2, plunger).rotation.x = Math.PI / 2;
  const knob = add(new T.SphereGeometry(0.95, 32, 20), orange, 0, 0, 5.6, plunger);
  knob.scale.z = 0.8;
  body(knob);
  add(new T.CylinderGeometry(0.75, 0.85, 0.5, 28), dark, ...onField([LANE.x, -3.75], 0.55), table).rotation.x = Math.PI / 2;

  const ball = add(new T.SphereGeometry(BALL, 32, 20), steel, 0, BALL, 0, table);

  // the clear cover: only its shine shows
  const cover = add(
    new T.PlaneGeometry(FIELD.width + 0.4, FIELD.height + 0.8),
    new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.08, transparent: true, depthWrite: false, blending: T.AdditiveBlending, envMap: env, envMapIntensity: 0.5 }),
    ...onField([FIELD.width / 2, FIELD.height / 2], WALL - 0.12), table, false,
  );
  cover.rotation.x = -Math.PI / 2;
  cover.receiveShadow = false;
  parts.push(cover);

  contact(object, 0, 0, SIZE.width * 1.28, SIZE.depth * 1.22, 0, 0.75);
  return {
    object, parts, ball, bumpers, carrier, flippers, kickers, knob, letters, pips, plunger,
    count: (value) => {
      paintCounter(counterCanvas, value);
      counterMap.needsUpdate = true;
    },
    /** Lettering has to wait for the web fonts. */
    repaint: () => {
      for (const [material, paint] of [[fieldPrint, paintPlayfield], [headerPrint, paintHeader], [card.material, paintCard]]) {
        material.map.image = paint();
        material.map.needsUpdate = true;
      }
    },
  };
}
