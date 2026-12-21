// The cardboard box the cartridges live in.
import { mk, seeded } from '../core/canvas.js';
const D = 0.215;
export function buildBox({ T }) {
  const out = {};
  var B = new T.Group();
  B.position.set(0.4, 0, 0.47);
  B.rotation.y = -0.16;
  out.object = B;
  var W = 0.175,
    H = 0.085,
    t = 0.004;
  var kraft = function (print) {
    var c = mk(512, 256),
      g = c.getContext('2d'),
      r = seeded(print ? 3 : 7);
    g.fillStyle = '#b48656';
    g.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(90,55,25,0.10)' : 'rgba(235,200,150,0.08)';
      g.fillRect(r() * 512, r() * 256, 1 + r() * 6, 1);
    }
    for (var j = 0; j < 30; j++) {
      g.fillStyle = 'rgba(70,40,15,0.06)';
      g.fillRect(0, r() * 256, 512, 1);
    }
    if (print) {
      g.fillStyle = 'rgba(40,25,12,0.78)';
      g.font = '700 54px Jost, sans-serif';
      g.textBaseline = 'top';
      g.fillText('GAME PAKS', 34, 86);
      g.font = '700 18px Jost, sans-serif';
      g.fillText('HANDLE WITH CARE  \u2191 THIS SIDE UP \u2191', 36, 150);
      g.strokeStyle = 'rgba(40,25,12,0.6)';
      g.lineWidth = 3;
      g.strokeRect(26, 76, 330, 100);
      g.fillStyle = 'rgba(230,215,180,0.55)';
      g.fillRect(0, 0, 512, 34);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      for (var k = 0; k < 512; k += 9) g.fillRect(k, 0, 2, 34);
    }
    var tx = new T.CanvasTexture(c);
    tx.encoding = T.sRGBEncoding;
    tx.anisotropy = 8;
    return tx;
  };
  var plain = new T.MeshStandardMaterial({ map: kraft(false), roughness: 0.92 }),
    printed = new T.MeshStandardMaterial({ map: kraft(true), roughness: 0.9 });
  out.parts = [];
  var part = function (w, h, d, x, y, z, mat, parent) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || B).add(m);
    out.parts.push(m);
    return m;
  };
  part(W + 2 * t, t, D + 2 * t, 0, t / 2, 0, plain);
  part(W + 2 * t, H, t, 0, H / 2, D / 2 + t / 2, printed);
  part(W + 2 * t, H, t, 0, H / 2, -D / 2 - t / 2, plain);
  part(t, H, D, -W / 2 - t / 2, H / 2, 0, plain);
  part(t, H, D, W / 2 + t / 2, H / 2, 0, plain);
  // flaps hinge on the top edges: front/back swing about x, sides swing about z
  var flapFB = function (fh, pz, rx) {
    var pv = new T.Group();
    pv.position.set(0, H, pz);
    pv.rotation.x = rx;
    B.add(pv);
    part(W + 2 * t, fh, t * 0.8, 0, fh / 2, 0, plain, pv);
  };
  var flapLR = function (fh, px, rz) {
    var pv = new T.Group();
    pv.position.set(px, H, 0);
    pv.rotation.z = rz;
    B.add(pv);
    part(t * 0.8, fh, D, 0, fh / 2, 0, plain, pv);
  };
  flapFB(0.078, -D / 2 - t / 2, -0.34); // back flap: standing up, leaning back a little
  flapFB(0.07, D / 2 - t, -2.95); // front flap: tucked down inside the box
  flapLR(0.062, -W / 2 - t / 2, 1.92); // left flap: folded open, hanging down the side
  flapLR(0.062, W / 2 + t / 2, -2.02); // right flap: folded open, hanging down the side
  B.updateMatrixWorld(true);

  // where cartridge number j stands inside the box
  out.slotPose = function (j) {
    return {
      p: B.localToWorld(new T.Vector3(0, 0.005, D / 2 - 0.028 - j * 0.031)),
      q: B.quaternion
        .clone()
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.07 - (j % 2) * 0.035, ((j % 3) - 1) * 0.025, 0))),
    };
  };
  return out;
}
