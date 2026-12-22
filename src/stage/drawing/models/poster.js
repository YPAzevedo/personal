// A comic ad pulled from a magazine and taped to the wall. The picture's source is in assets/poster.
import { mk, seeded } from '../canvas.js';
import picture from '../art/battle-of-the-ais.webp';

const W = 0.45,
  H = (W * 1468) / 1104;

/** How far the paper stands off the wall: it bows, ripples along its folds, and one corner has let go. */
const lift = (u, v) => {
  const bow = 0.007 * (1 - u * u) * (0.4 + 0.6 * v);
  const folds = -0.0035 * (Math.exp(-((u / 0.07) ** 2)) + Math.exp(-(((v - 0.497) / 0.045) ** 2)));
  const ripple = 0.0015 * Math.sin(u * 4.1 + v * 7) * Math.sin(v * 9 + u);
  const loose = Math.max(0, u - v * 2.1 - 0.42); // bottom right
  const nudged = Math.max(0, -u - v * 3 - 0.62); // bottom left, only just
  return 0.0045 + bow + folds + ripple + 0.21 * loose ** 2 + 0.1 * nudged ** 2;
};

const tapeTexture = (T, seed) => {
  const c = mk(128, 48),
    g = c.getContext('2d'),
    r = seeded(seed);
  g.beginPath();
  g.moveTo(3, 2);
  g.lineTo(125, 2);
  for (let y = 2; y <= 46; y += 4) g.lineTo(122 + r() * 5, y);
  g.lineTo(3, 46);
  for (let y = 46; y >= 2; y -= 4) g.lineTo(1 + r() * 5, y);
  g.fillStyle = 'rgba(222,202,150,.8)';
  g.fill();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,246,214,.25)' : 'rgba(120,92,44,.16)';
    g.fillRect(r() * 128, 0, 1 + r() * 4, 48);
  }
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  return t;
};

export function buildPoster({ T }) {
  const object = new T.Group();
  const map = new T.TextureLoader().load(picture);
  map.encoding = T.sRGBEncoding;
  map.anisotropy = 16;

  const sheet = new T.PlaneGeometry(W, H, 40, 54);
  const at = sheet.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, lift(at.getX(i) / (W / 2), at.getY(i) / H + 0.5));
  sheet.computeVertexNormals();
  const paper = new T.Mesh(sheet, new T.MeshStandardMaterial({ map, roughness: 0.88, side: T.DoubleSide }));
  paper.castShadow = paper.receiveShadow = true;
  object.add(paper);

  // torn strips of masking tape; the fourth corner lost its piece
  for (const [u, v, turn, seed] of [[-0.93, 0.965, 0.72, 5], [0.92, 0.97, -0.6, 8], [-0.92, 0.03, -0.82, 13]]) {
    const tape = new T.Mesh(
      new T.PlaneGeometry(0.085, 0.03),
      new T.MeshStandardMaterial({ map: tapeTexture(T, seed), transparent: true, roughness: 0.7, depthWrite: false }),
    );
    tape.position.set((u * W) / 2, (v - 0.5) * H, lift(u, v) + 0.004);
    tape.rotation.z = turn;
    tape.receiveShadow = true;
    object.add(tape);
  }
  return object;
}
