// Desk, wall, poster and the stack of game boxes.
import { mk } from '../canvas.js';
import { buildPoster } from './poster.js';

const WALL = -0.75;
export const POSTER = { x: 0.79, y: 0.425 };

export function buildRoom(kit, M) {
  const { T, std, add, wood } = kit;
  const out = { object: new T.Group() };
  const scene = out.object;
  // desk + wall
  var deskMat = std({ map: wood, roughness: 0.48, metalness: 0.0, bumpMap: wood, bumpScale: 0.002 });
  wood.repeat.set(2.5, 1);
  add(new T.BoxGeometry(4.2, 0.05, 1.5), deskMat, 0, -0.025, 0.02, scene, false);
  var wc = mk(512, 512),
    wg = wc.getContext('2d');
  wg.fillStyle = '#ffffff';
  wg.fillRect(0, 0, 512, 512);
  for (var sx = 0; sx < 512; sx += 32) {
    wg.fillStyle = 'rgba(0,0,0,0.05)';
    wg.fillRect(sx, 0, 14, 512);
  }
  var wt = new T.CanvasTexture(wc);
  wt.wrapS = wt.wrapT = T.RepeatWrapping;
  wt.repeat.set(10, 5);
  wt.encoding = T.sRGBEncoding;
  out.wallMat = std({ color: M.wall, map: wt, roughness: 0.95 });
  add(new T.PlaneGeometry(12, 6), out.wallMat, 0, 1.4, WALL, scene, false);

  const poster = buildPoster(kit);
  poster.position.set(POSTER.x, POSTER.y, WALL);
  poster.rotation.z = -0.028;
  scene.add(poster);

  // game boxes stack
  var boxCols = [0x1d2a44, 0x3a1a22, 0x23302a];
  boxCols.forEach(function (col, i) {
    var m = add(
      new T.BoxGeometry(0.2, 0.032, 0.27),
      std({ color: col, roughness: 0.7 }),
      0.66,
      0.016 + i * 0.033,
      -0.36,
      scene,
    );
    m.rotation.y = 0.25 - i * 0.12;
  });

  kit.contact(scene, 0.66, -0.36, 0.32, 0.38, 0.15, 0.45);
  return out;
}
