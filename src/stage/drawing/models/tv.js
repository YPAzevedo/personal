// The television: a space-age pod on a chrome tripod.
// The tube material is passed in, so the model knows nothing about what is on screen.
import { mk } from '../canvas.js';

export const SCREEN = { x: 0, y: 0.365, z: -0.08 }; // the middle of the picture, in the room
const AT = { x: 0, z: -0.32 }; // where the stand is

const PICTURE = { w: 0.452, h: 0.342 };
const HOOD = { a: 0.278, b: 0.222, n: 3.6, y: -0.007, z: 0.196 }; // where the black hood leaves the shell
const SHELL = { a: 0.452, b: 0.28, back: 0.33 }; // half width, half height, and depth behind the middle

/**
 * One cross-section. `n` is how square it is: 2 is an ellipse, more is a rounder rectangle.
 * @typedef {{ a: number, b: number, n: number, z: number, y?: number }} Ring
 */
/** @param {Ring} ring @param {number} angle */
const pointOn = ({ a, b, n, y = 0, z }, angle) => {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    r = Math.pow(Math.pow(Math.abs(c / a), n) + Math.pow(Math.abs(s / b), n), -1 / n);
  return [r * c, r * s + y, z];
};

/** A smooth skin over a row of rings, front to back. */
const loft = (T, rings, around = 128) => {
  const points = [],
    faces = [];
  rings.forEach((ring, i) => {
    for (let j = 0; j < around; j++) {
      points.push(...pointOn(ring, (j / around) * Math.PI * 2));
      if (i === 0) continue;
      const k = (j + 1) % around,
        front = (i - 1) * around,
        back = i * around;
      faces.push(front + j, back + j, front + k, front + k, back + j, back + k);
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
};

/** The shell at `s`: 0 at the hood, 1 at its widest, 2 at the back. */
const shellAt = (s) => {
  const { a, b, back } = SHELL;
  if (s >= 1) {
    const t = Math.min((s - 1) * (Math.PI / 2), 1.55);
    return { a: a * Math.cos(t), b: b * Math.cos(t), n: 2.15, z: -back * Math.sin(t), y: 0 };
  }
  const u = Math.sin(s * (Math.PI / 2)),
    mix = (from, to) => from + (to - from) * u;
  return {
    a: mix(HOOD.a - 0.004, a),
    b: mix(HOOD.b - 0.004, b),
    n: mix(HOOD.n, 2.15),
    y: mix(HOOD.y, 0),
    z: HOOD.z * Math.cos(s * (Math.PI / 2)),
  };
};

/** A thin band along one side of the shell, `low` to `high` in height, standing `proud` of it. */
const seam = (T, side, low, high, proud) => {
  const points = [],
    faces = [],
    steps = 48;
  for (let i = 0; i <= steps; i++) {
    const ring = shellAt(0.02 + (i / steps) * 1.9);
    const [x, , z] = pointOn(ring, 0);
    const scale = 1 + proud / Math.max(x, 0.05);
    for (const y of [low, high]) points.push(side * x * scale, y, z + (z > 0 ? proud : -proud) * 0.6);
    if (i === 0) continue;
    const at = i * 2;
    const quad = [at - 2, at, at - 1, at - 1, at, at + 1];
    faces.push(...(side > 0 ? quad : quad.reverse()));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * @param {any} kit
 * @param {import("three").Material} screenMaterial
 * @returns {{ object: import("three").Group, screenMesh: import("three").Mesh, chCanvas: HTMLCanvasElement, chTex: import("three").CanvasTexture, ledMat: import("three").MeshStandardMaterial }}
 */
export function buildTv(kit, screenMaterial) {
  const { T, add, std, env } = kit;
  const object = new T.Group();
  const pod = new T.Group();
  pod.position.set(AT.x, SCREEN.y, AT.z);
  object.add(pod);

  const metal = new T.MeshPhysicalMaterial({
    color: 0xc4bba9,
    metalness: 0.62,
    roughness: 0.34,
    envMap: env,
    envMapIntensity: 1.5,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
  });
  const chrome = std({ color: 0xd4d8e0, metalness: 1, roughness: 0.12, envMap: env, envMapIntensity: 2 });
  const gloss = new T.MeshPhysicalMaterial({
    color: 0x08080b,
    roughness: 0.28,
    envMap: env,
    envMapIntensity: 0.7,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });

  addShell(T, add, pod, { metal, chrome, gloss });
  const screenMesh = addTube(T, add, pod, screenMaterial, gloss);
  const readout = addReadout(T, add, pod);
  addAerials(T, add, pod, chrome, gloss);
  addStand(T, add, object, chrome, gloss);
  kit.contact(object, AT.x, AT.z, 0.95, 0.72, 0, 0.42);
  return { object, screenMesh, ...readout };
}

const addShell = (T, add, pod, { chrome, gloss, metal }) => {
  const rings = Array.from({ length: 65 }, (_, i) => shellAt(i / 32));
  add(loft(T, rings), metal, 0, 0, 0, pod);
  for (const side of [-1, 1]) {
    add(seam(T, side, -0.0065, 0.0065, 0.0012), gloss, 0, 0, 0, pod, false);
    add(seam(T, side, 0.0065, 0.0085, 0.002), chrome, 0, 0, 0, pod, false);
    add(seam(T, side, -0.0085, -0.0065, 0.002), chrome, 0, 0, 0, pod, false);
    // the pivot the two halves of the shell are held by
    const pivot = new T.Group();
    pivot.position.set(side * SHELL.a, 0, 0);
    pivot.rotation.z = (-side * Math.PI) / 2;
    pod.add(pivot);
    add(new T.CylinderGeometry(0.03, 0.034, 0.012, 48), gloss, 0, 0.002, 0, pivot);
    add(new T.CylinderGeometry(0.021, 0.024, 0.026, 48), chrome, 0, 0.014, 0, pivot);
    add(new T.TorusGeometry(0.0195, 0.003, 12, 48), chrome, 0, 0.026, 0, pivot).rotation.x = Math.PI / 2;
    add(new T.CylinderGeometry(0.016, 0.016, 0.004, 40), gloss, 0, 0.026, 0, pivot);
  }
};

const addTube = (T, add, pod, screenMaterial, gloss) => {
  const { a, b, n, y, z } = HOOD;
  const hood = [
    { a: a - 0.006, b: b - 0.006, n, y, z: z - 0.03 },
    { a, b, n, y, z },
    { a, b, n, y, z: 0.226 },
    { a: a - 0.002, b: b - 0.002, n, y, z: 0.236 },
    { a: a - 0.007, b: b - 0.007, n, y, z: 0.242 },
    { a: a - 0.013, b: b - 0.012, n, y, z: 0.244 },
    { a: 0.244, b: 0.188, n: 4.2, z: 0.244 },
    { a: 0.24, b: 0.184, n: 4.3, z: 0.242 },
    { a: 0.235, b: 0.179, n: 4.5, z: 0.236 },
    { a: 0.233, b: 0.177, n: 4.5, z: 0.222 },
  ];
  add(loft(T, hood.reverse()), gloss, 0, 0, 0, pod);

  // the picture bulges toward the room, and so do its four edges
  const picture = new T.PlaneGeometry(PICTURE.w, PICTURE.h, 48, 36);
  const at = picture.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const nx = at.getX(i) / (PICTURE.w / 2),
      ny = at.getY(i) / (PICTURE.h / 2);
    at.setXYZ(
      i,
      at.getX(i) * (1 + 0.06 * (1 - ny * ny)),
      at.getY(i) * (1 + 0.07 * (1 - nx * nx)),
      0.02 * (1 - nx * nx * 0.65) * (1 - ny * ny * 0.65),
    );
  }
  picture.computeVertexNormals();
  const glass = new T.MeshPhysicalMaterial({
    color: 0x000000,
    roughness: 0.14,
    transparent: true,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const screenMesh = add(picture, screenMaterial, 0, 0, 0.224, pod, false);
  screenMesh.userData.screen = true;
  add(picture, glass, 0, 0, 0.2255, pod, false);
  return screenMesh;
};

/** The channel number and the power light, set into the chin of the hood. */
const addReadout = (T, add, pod) => {
  const chCanvas = mk(64, 24);
  const chTex = new T.CanvasTexture(chCanvas);
  chTex.encoding = T.sRGBEncoding;
  add(new T.PlaneGeometry(0.044, 0.0165), new T.MeshBasicMaterial({ map: chTex, toneMapped: false }), 0, -0.2, 0.2448, pod, false);
  const ledMat = new T.MeshStandardMaterial({ color: 0x220303, emissive: 0xff2a1a, emissiveIntensity: 2.5 });
  add(new T.SphereGeometry(0.0032, 16, 12), ledMat, 0.04, -0.2, 0.2445, pod, false);
  return { chCanvas, chTex, ledMat };
};

const addAerials = (T, add, pod, chrome, gloss) => {
  for (const [side, lean, length] of [[-1, 0.66, 0.24], [1, 0.4, 0.29]]) {
    const aerial = new T.Group();
    aerial.position.set(side * 0.04, SHELL.b - 0.012, -0.07);
    aerial.rotation.set(-0.16, 0, -side * lean);
    pod.add(aerial);
    add(new T.SphereGeometry(0.014, 32, 20), gloss, 0, 0.004, 0, aerial);
    // three telescoping sections, each thinner than the last
    [0.0042, 0.003, 0.002].forEach((radius, i) => {
      const part = length / 3;
      add(new T.CylinderGeometry(radius, radius, part, 16), chrome, 0, part * (i + 0.5), 0, aerial);
    });
    add(new T.SphereGeometry(0.005, 20, 14), chrome, 0, length, 0, aerial);
  }
};

const addStand = (T, add, object, chrome, gloss) => {
  const stand = new T.Group();
  stand.position.set(AT.x, 0, AT.z);
  object.add(stand);
  const floor = SCREEN.y - SHELL.b;
  // a dark collar the pod swivels on, then a turned chrome neck
  const profile = (points) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), 64);
  add(profile([[0.05, floor - 0.022], [0.078, floor - 0.008], [0.088, floor + 0.008], [0.086, floor + 0.02]]), gloss, 0, 0, 0, stand);
  add(profile([[0.03, 0.055], [0.032, 0.062], [0.026, 0.075], [0.026, floor - 0.03], [0.034, floor - 0.02], [0.052, floor - 0.018]]), chrome, 0, 0, 0, stand);

  // three legs: thick at the hub, thin at the foot, with a crease along the top
  const leg = new T.CylinderGeometry(0.007, 0.02, 1, 4, 1);
  for (const turn of [0.62, Math.PI - 0.62, -Math.PI / 2]) {
    const from = new T.Vector3(0, 0.07, 0),
      to = new T.Vector3(Math.cos(turn) * 0.25, 0.006, Math.sin(turn) * 0.25),
      along = to.clone().sub(from);
    const mesh = add(leg, chrome, 0, 0, 0, stand);
    mesh.position.copy(from).addScaledVector(along, 0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), along.clone().normalize());
    mesh.scale.set(1, along.length(), 0.8);
    add(new T.SphereGeometry(0.009, 20, 12), gloss, to.x, 0.006, to.z, stand).scale.y = 0.6;
  }
};
