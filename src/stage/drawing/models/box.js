// The cardboard box the cartridges live in. It has been through a few house moves.
import { mk, seeded } from '../canvas.js';

const W = 0.178, // inside width, depth and height, in metres
  D = 0.215,
  H = 0.085,
  THICK = 0.004;

/**
 * The four sides, clockwise from the front. Angles are how far the flap has fallen outward:
 * 0 stands straight up, and a negative one is folded inside.
 */
const SIDES = [
  { turn: 0, reach: D / 2, width: W, bulge: 0.006, print: true, flap: { length: 0.066, angle: -2.96, curl: 0.004, twist: 0.002 } },
  { turn: Math.PI / 2, reach: W / 2, width: D, bulge: 0.009, flap: { length: 0.066, angle: 2.32, curl: 0.016, twist: -0.007 } },
  { turn: Math.PI, reach: D / 2, width: W, bulge: 0.004, flap: { length: 0.08, angle: 0.5, curl: 0.017, twist: 0.012, ear: 0.022 } },
  { turn: -Math.PI / 2, reach: W / 2, width: D, bulge: 0.007, flap: { length: 0.063, angle: 1.38, curl: 0.02, twist: 0.011, ear: 0.014 } },
];

/** How each cartridge was dropped in. `roll` tips it sideways, `lean` tips it toward the front. */
const DROPPED = [
  { x: 0.012, z: 0.071, lean: 0.12, turn: 0.07, roll: -0.13 },
  { x: -0.014, z: 0.03, lean: -0.1, turn: -0.07, roll: 0.1 },
  { x: 0.009, z: 0.0, lean: -0.13, turn: 0.03, roll: -0.05 },
  { x: -0.006, z: -0.031, lean: -0.17, turn: -0.04, roll: 0.17 },
  { x: 0.012, z: -0.06, lean: -0.2, turn: 0.05, roll: -0.1 },
];
const HALF_WIDTH = 0.062; // of a typical cartridge, to keep a tipped one's corner on the floor

/** One piece of cardboard, standing on y = 0 and facing +z. `bend(u, v)` pushes it out: u runs -1 to 1, v from 0 to 1. */
const sheet = (T, width, height, bend) => {
  const geometry = new T.BoxGeometry(width, height, THICK, 20, 12, 1);
  geometry.translate(0, height / 2, 0);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) + bend(at.getX(i) / (width / 2), at.getY(i) / height));
  return geometry;
};

const kraft = (T, seed, print) => {
  const c = mk(1024, 512),
    g = c.getContext('2d'),
    r = seeded(seed);
  g.fillStyle = ['#a97c4e', '#a3764a', '#ad8155'][seed % 3];
  g.fillRect(0, 0, 1024, 512);
  // uneven, handled patches
  for (let i = 0; i < 26; i++) {
    const x = r() * 1024,
      y = r() * 512,
      size = 60 + r() * 190,
      patch = g.createRadialGradient(x, y, 0, x, y, size);
    patch.addColorStop(0, r() < 0.6 ? 'rgba(70,42,18,.17)' : 'rgba(230,196,146,.14)');
    patch.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = patch;
    g.fillRect(0, 0, 1024, 512);
  }
  // paper fibres, and the ribs inside showing through
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(80,48,20,.13)' : 'rgba(240,206,156,.1)';
    g.fillRect(r() * 1024, r() * 512, 1 + r() * 10, 1);
  }
  for (let x = 0; x < 1024; x += 13) {
    g.fillStyle = 'rgba(60,34,12,.055)';
    g.fillRect(x + r() * 2, 0, 5, 512);
  }
  if (print) paintPrint(g, r);
  // creases: a dark fold with a pale, broken edge beside it
  for (let i = 0; i < 4; i++) {
    const x = r() * 1024,
      y = r() * 512,
      angle = r() * 3,
      length = 60 + r() * 170;
    for (const [shift, color, width] of [[0, 'rgba(50,28,10,.34)', 2.4], [3, 'rgba(244,216,172,.32)', 2]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y + shift);
      g.quadraticCurveTo(
        x + Math.cos(angle) * length * 0.5 + 9,
        y + Math.sin(angle) * length * 0.5 + shift - 8,
        x + Math.cos(angle) * length,
        y + Math.sin(angle) * length + shift,
      );
      g.stroke();
    }
  }
  // edges and corners rubbed pale, dirt along the bottom
  for (let i = 0; i < 420; i++) {
    const along = r() * 1024,
      deep = Math.pow(r(), 3) * 30;
    g.fillStyle = `rgba(236,206,160,${0.1 + r() * 0.24})`;
    g.fillRect(along, r() < 0.7 ? deep : 510 - deep, 4 + r() * 26, 1 + r() * 3);
    g.fillRect(r() < 0.5 ? deep * 0.6 : 1022 - deep * 0.6, r() * 512, 1 + r() * 3, 4 + r() * 18);
  }
  const dirt = g.createLinearGradient(0, 400, 0, 512);
  dirt.addColorStop(0, 'rgba(40,24,10,0)');
  dirt.addColorStop(1, 'rgba(40,24,10,.32)');
  g.fillStyle = dirt;
  g.fillRect(0, 400, 1024, 112);
  return textureOf(T, c);
};

/** A stamp that didn't take evenly, and what is left of the packing tape. */
const paintPrint = (g, r) => {
  const c = mk(1024, 512),
    q = c.getContext('2d');
  q.translate(500, 300);
  q.rotate(-0.028);
  q.fillStyle = q.strokeStyle = 'rgba(38,22,10,.8)';
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.font = '700 112px Jost, sans-serif';
  q.fillText('GAME PAKS', 0, -26, 640);
  q.font = '700 32px Jost, sans-serif';
  q.fillText('HANDLE WITH CARE   \u2191 THIS SIDE UP \u2191', 0, 56, 620);
  q.lineWidth = 6;
  q.strokeRect(-350, -104, 700, 196);
  q.setTransform(1, 0, 0, 1, 0, 0);
  q.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1900; i++) {
    q.fillStyle = `rgba(0,0,0,${r() * 0.75})`;
    q.fillRect(130 + r() * 740, 180 + r() * 230, 1 + r() * 9, 1 + r() * 2.4);
  }
  g.drawImage(c, 0, 0);

  const torn = 640; // where the tape was ripped off
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(torn + 34, 0);
  for (let y = 0; y <= 78; y += 6) g.lineTo(torn + 26 - y * 0.6 + r() * 20, y);
  g.lineTo(0, 74);
  g.fillStyle = 'rgba(214,188,138,.5)';
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.1)';
  for (let x = 0; x < torn - 30; x += 8 + r() * 40) g.fillRect(x, 0, 1 + r() * 4, 73);
  // the paper came off with it
  g.fillStyle = 'rgba(222,190,142,.5)';
  for (let i = 0; i < 60; i++) g.fillRect(torn + 20 + r() * 330, r() * 66, 10 + r() * 50, 1 + r() * 5);
};

/** The cut edge, where the wavy layer inside shows. */
const cutEdge = (T) => {
  const c = mk(512, 16),
    g = c.getContext('2d');
  g.fillStyle = '#5d3d20';
  g.fillRect(0, 0, 512, 16);
  g.strokeStyle = '#c79c68';
  g.lineWidth = 3;
  g.strokeRect(-4, 1.5, 520, 13);
  g.lineWidth = 2.2;
  g.beginPath();
  for (let x = 0; x <= 512; x += 2) g.lineTo(x, 8 + Math.sin(x / 2.6) * 5);
  g.stroke();
  return textureOf(T, c);
};

const textureOf = (T, canvas) => {
  const texture = new T.CanvasTexture(canvas);
  texture.encoding = T.sRGBEncoding;
  texture.anisotropy = 8;
  return texture;
};

export function buildBox(kit) {
  const { T } = kit;
  const object = new T.Group();
  object.position.set(0.4, 0, 0.47);
  object.rotation.y = -0.23;
  const parts = [];
  const paper = (seed, print = false) => new T.MeshStandardMaterial({ map: kraft(T, seed, print), roughness: 0.93 });
  const papers = [paper(5), paper(9), paper(13)];
  const printed = paper(3, true);
  const edge = new T.MeshStandardMaterial({ map: cutEdge(T), roughness: 0.95 });
  const add = (geometry, front, back, parent, cut = edge) => {
    geometry.computeVertexNormals();
    // a box's faces: right, left, top, bottom, front, back
    const mesh = new T.Mesh(geometry, [papers[0], papers[0], cut, cut, front, back]);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    parts.push(mesh);
  };

  const floor = new T.BoxGeometry(W - 0.001, THICK, D - 0.001);
  floor.translate(0, THICK / 2, 0);
  add(floor, papers[0], papers[0], object, papers[1]);

  SIDES.forEach(({ bulge, flap, print = false, reach, turn, width }, i) => {
    const side = new T.Group();
    side.rotation.y = turn;
    side.position.set(Math.sin(turn) * reach, 0, Math.cos(turn) * reach);
    object.add(side);
    const front = print ? printed : papers[i % 3],
      back = papers[(i + 1) % 3];
    const sag = (u) => bulge * (1 - u * u) * (1 + 0.35 * Math.sin(u * 5 + i * 2));
    const dent = (u, v) => -0.005 * Math.exp(-((u - 0.55 + i * 0.4) ** 2) * 14 - (v - 0.55) ** 2 * 12);
    add(sheet(T, width + THICK, H, (u, v) => sag(u) * Math.pow(Math.max(0, v), 1.4) + dent(u, v)), front, back, side);

    // the flap curls, twists, and may have a dog-eared corner; then it falls, still joined to the bowed edge
    const { angle, curl, ear = 0, length, twist } = flap;
    const lid = sheet(T, width - 0.003, length, (u, v) =>
      curl * v * v + twist * u * v + 0.0014 * Math.sin(u * 7 + i) * v + ear * Math.pow(Math.max(0, u + v - 1.15), 1.6));
    lid.rotateX(angle);
    lid.translate(0, H, 0);
    const at = lid.attributes.position;
    for (let k = 0; k < at.count; k++) at.setZ(k, at.getZ(k) + sag(at.getX(k) / (width / 2)));
    add(lid, back, papers[(i + 2) % 3], side);
  });
  object.updateMatrixWorld(true);
  kit.contact(object, 0, 0, 0.31, 0.35, 0, 0.6);

  /** Where cartridge `index` of `count` rests: dropped in the box, or for the last of a big pile, left out on the desk. */
  const slotPose = (index, count) => {
    if (count > DROPPED.length && index === count - 1) {
      return {
        p: new T.Vector3(0.155, 0.0122, 0.605),
        q: new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0.42)),
      };
    }
    const { lean, roll, turn, x, z } = DROPPED[index % DROPPED.length];
    // a pile bigger than the list is squeezed in between
    const nudge = Math.floor(index / DROPPED.length) * 0.014;
    return {
      p: object.localToWorld(new T.Vector3(x, THICK + HALF_WIDTH * Math.sin(Math.abs(roll)), z - nudge)),
      q: object.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(lean, turn, roll))),
    };
  };
  return { object, parts, slotPose };
}
