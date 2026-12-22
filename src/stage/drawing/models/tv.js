// The television cabinet. The tube material is passed in, so the model knows nothing about what is on screen.
import { mk } from '../canvas.js';
export const SCREEN = { x: -0.075, y: 0.29, z: -0.08 };
/**
 * @param {any} kit
 * @param {import("three").Material} screenMaterial
 * @returns {{ object: import("three").Group, screenMesh: import("three").Mesh, chCanvas: HTMLCanvasElement, chTex: import("three").CanvasTexture, ledMat: import("three").MeshStandardMaterial }}
 */
export function buildTv(kit, screenMaterial) {
  const { T, std, add, RB, plastic, plastic2, chrome, wood2 } = kit;
  /** @type {any} */
  const out = { object: new T.Group() };
  const scene = out.object;
  // TV
  var tv = new T.Group();
  tv.position.set(0, 0, -0.32);
  scene.add(tv);
  var cabMat = std({ map: wood2, roughness: 0.38, metalness: 0.0, bumpMap: wood2, bumpScale: 0.0015 });
  add(RB(0.66, 0.5, 0.44, 0.035, 4), cabMat, 0, 0.275, 0, tv);
  add(RB(0.5, 0.4, 0.3, 0.06, 4), plastic, 0, 0.27, -0.3, tv);
  add(RB(0.62, 0.46, 0.02, 0.012), plastic, 0, 0.275, 0.218, tv);
  var shape = function (w, h, r) {
    var s = new T.Shape(),
      x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  var bez = shape(0.5, 0.39, 0.045);
  bez.holes.push(shape(0.445, 0.335, 0.04));
  var bezGeo = new T.ExtrudeGeometry(bez, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 10,
  });
  add(bezGeo, plastic2, SCREEN.x, SCREEN.y, 0.226, tv);
  var sg = new T.PlaneGeometry(0.452, 0.342, 48, 36),
    pos = sg.attributes.position;
  for (var i = 0; i < pos.count; i++) {
    var nx = pos.getX(i) / 0.226,
      ny = pos.getY(i) / 0.171;
    pos.setZ(i, 0.016 * (1 - nx * nx * 0.6) * (1 - ny * ny * 0.6));
  }
  sg.computeVertexNormals();
  out.screenMesh = add(sg, screenMaterial, SCREEN.x, SCREEN.y, 0.229, tv, false);
  out.screenMesh.userData.screen = true;
  var glass = new T.MeshPhysicalMaterial({
    color: 0x000000,
    roughness: 0.14,
    metalness: 0,
    transparent: true,
    opacity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  add(sg, glass, SCREEN.x, SCREEN.y, 0.2305, tv, false);
  // controls
  var knobGeo = new T.CylinderGeometry(0.022, 0.025, 0.02, 40);
  [0.39, 0.32].forEach(function (y) {
    var kn = add(knobGeo, plastic2, 0.23, y, 0.235, tv);
    kn.rotation.x = Math.PI / 2;
    add(new T.BoxGeometry(0.004, 0.016, 0.003), chrome, 0.23, y + 0.008, 0.246, tv);
    add(new T.TorusGeometry(0.027, 0.002, 8, 40), chrome, 0.23, y, 0.229, tv);
  });
  var dc = mk(64, 24);
  out.chCanvas = dc;
  out.chTex = new T.CanvasTexture(dc);
  out.chTex.encoding = T.sRGBEncoding;
  add(new T.BoxGeometry(0.07, 0.03, 0.006), plastic2, 0.23, 0.45, 0.23, tv);
  add(
    new T.PlaneGeometry(0.062, 0.023),
    new T.MeshBasicMaterial({ map: out.chTex, toneMapped: false }),
    0.23,
    0.45,
    0.2335,
    tv,
    false,
  );
  for (var gi = 0; gi < 9; gi++)
    add(new T.BoxGeometry(0.085, 0.004, 0.004), plastic2, 0.23, 0.12 + gi * 0.012, 0.229, tv, false);
  out.ledMat = new T.MeshStandardMaterial({ color: 0x220303, emissive: 0xff2a1a, emissiveIntensity: 2.5 });
  add(new T.SphereGeometry(0.005, 16, 12), out.ledMat, 0.28, 0.075, 0.23, tv, false);
  add(new T.BoxGeometry(0.08, 0.012, 0.004), chrome, SCREEN.x, 0.078, 0.23, tv);
  [
    [-0.26, 0.2],
    [0.26, 0.2],
    [-0.26, -0.15],
    [0.26, -0.15],
  ].forEach(function (f) {
    add(new T.CylinderGeometry(0.016, 0.018, 0.025, 20), plastic2, f[0], 0.0125, f[1], tv);
  });

  kit.contact(scene, 0, -0.32, 0.82, 0.6, 0, 0.5);
  return out;
}
