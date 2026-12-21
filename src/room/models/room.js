// Desk, wall, poster and the stack of game boxes.
import { mk } from '../core/canvas.js';
export function buildRoom(kit, M) {
  const { T, std, add, plastic2, wood } = kit;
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
  add(new T.PlaneGeometry(12, 6), out.wallMat, 0, 1.4, -0.75, scene, false);

  // poster on the wall
  var pc = mk(320, 420),
    pg = pc.getContext('2d');
  var pgr = pg.createLinearGradient(0, 0, 0, 420);
  pgr.addColorStop(0, '#0c0d1c');
  pgr.addColorStop(0.6, '#2a1430');
  pgr.addColorStop(1, '#0c0d1c');
  pg.fillStyle = pgr;
  pg.fillRect(0, 0, 320, 420);
  pg.fillStyle = '#e8634f';
  pg.beginPath();
  pg.arc(160, 200, 80, Math.PI, 0);
  pg.fill();
  pg.fillStyle = '#0c0d1c';
  for (var k = 0; k < 6; k++) pg.fillRect(70, 150 + k * 9 + k * k, 180, 2 + k);
  pg.strokeStyle = 'rgba(226,122,160,0.55)';
  pg.lineWidth = 1.5;
  for (var gx = -10; gx <= 10; gx++) {
    pg.beginPath();
    pg.moveTo(160 + gx * 8, 202);
    pg.lineTo(160 + gx * 40, 420);
    pg.stroke();
  }
  for (var gy = 0; gy < 7; gy++) {
    var yy = 202 + Math.pow(gy / 6, 2) * 218;
    pg.beginPath();
    pg.moveTo(0, yy);
    pg.lineTo(320, yy);
    pg.stroke();
  }
  pg.font = '14px "Press Start 2P", monospace';
  pg.fillStyle = '#e9e4d8';
  pg.textBaseline = 'top';
  pg.fillText('INSERT COIN', 84, 40);
  out.posterCanvas = pc;
  var ptex = new T.CanvasTexture(pc);
  ptex.encoding = T.sRGBEncoding;
  out.posterTex = ptex;
  var poster = new T.Group();
  poster.position.set(0.82, 0.78, -0.735);
  scene.add(poster);
  add(new T.BoxGeometry(0.46, 0.6, 0.02), plastic2, 0, 0, 0, poster);
  add(new T.PlaneGeometry(0.4, 0.54), std({ map: ptex, roughness: 0.6 }), 0, 0, 0.0105, poster, false);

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
