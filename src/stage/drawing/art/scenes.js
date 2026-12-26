// The pictures a label can have. Each paints into a box: (g, x, y, w, h, subject, seed), where the
// subject is the cartridge, for its colour and icon. Add one here and to `SceneName` in domain/Design.ts.
import { mk, pix, seeded, hexMix, rrect } from '../canvas.js';
import { ICON } from './icons.js';

var HERO = [
  '...oooooo...',
  '..occcccco..',
  '..ocweewco..',
  '..ocwwwwco..',
  '...oooooo...',
  '..oowwwwoo..',
  '.owowccwowo.',
  '.owowccwowo.',
  '..oowwwwoo..',
  '...ow..wo...',
  '..ooo..ooo..',
];

function stars(g, x, y, w, h, n, seed, col) {
  var r = seeded(seed);
  g.fillStyle = col || '#ffffff';
  for (var i = 0; i < n; i++) {
    g.globalAlpha = 0.3 + r() * 0.7;
    var sz = r() < 0.15 ? 2 : 1;
    g.fillRect(Math.round(x + r() * w), Math.round(y + r() * h), sz, sz);
  }
  g.globalAlpha = 1;
}
function poly(g, pts, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
}
function ridgeLine(x0, x1, base, seed, amp, n) {
  var r = seeded(seed),
    pts = [x0, base],
    step = (x1 - x0) / n;
  for (var i = 0; i <= n; i++) pts.push(x0 + i * step, base - amp * (0.35 + r() * 0.65));
  pts.push(x1, base);
  return pts;
}

// ── airbrushed, like the labels of 1981 to 84 ──

function castle(g, x, y, w, h, c, seed) {
  const r = seeded(seed);
  var sk = g.createLinearGradient(0, y, 0, y + h);
  sk.addColorStop(0, '#0b1430');
  sk.addColorStop(0.55, '#3b2a5a');
  sk.addColorStop(0.85, hexMix(c.color, '#3b2a5a', 0.3));
  sk.addColorStop(1, '#f2b46a');
  g.fillStyle = sk;
  g.fillRect(x, y, w, h);
  stars(g, x, y, w, h * 0.45, 30, seed);
  poly(g, ridgeLine(x, x + w, y + h, seed + 1, h * 0.5, 6), '#2a2446');
  var bx = x + w * 0.56,
    by = y + h * 0.78,
    cc = '#120f1e';
  g.fillStyle = cc;
  g.fillRect(bx, by - h * 0.22, w * 0.2, h * 0.22);
  g.fillRect(bx - w * 0.03, by - h * 0.36, w * 0.05, h * 0.36);
  g.fillRect(bx + w * 0.18, by - h * 0.32, w * 0.05, h * 0.32);
  g.fillRect(bx + w * 0.08, by - h * 0.45, w * 0.05, h * 0.45);
  [
    [bx - w * 0.03, 0.36],
    [bx + w * 0.18, 0.32],
    [bx + w * 0.08, 0.45],
  ].forEach(function (t) {
    poly(
      g,
      [t[0] - 2, by - h * t[1], t[0] + w * 0.025, by - h * t[1] - h * 0.12, t[0] + w * 0.05 + 2, by - h * t[1]],
      cc,
    );
  });
  g.fillStyle = '#ffd27a';
  for (var i = 0; i < 5; i++) g.fillRect(bx + w * 0.02 + r() * w * 0.16, by - h * (0.08 + r() * 0.3), 2, 3);
  poly(g, ridgeLine(x, x + w, y + h, seed + 2, h * 0.22, 9), '#0a0812');
  g.strokeStyle = 'rgba(242,180,106,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x + w * 0.2, y + h);
  g.quadraticCurveTo(x + w * 0.45, y + h * 0.86, bx + w * 0.1, by);
  g.stroke();
}

function treasure(g, x, y, w, h, c, seed) {
  const r = seeded(seed);
  var cv = g.createRadialGradient(x + w * 0.5, y + h * 0.75, 4, x + w * 0.5, y + h * 0.7, w * 0.6);
  cv.addColorStop(0, '#ffcf6a');
  cv.addColorStop(0.25, '#9a5a1e');
  cv.addColorStop(0.6, '#2a160c');
  cv.addColorStop(1, '#0c0705');
  g.fillStyle = cv;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,214,120,0.18)';
  g.lineWidth = 3;
  for (var k = 0; k < 9; k++) {
    var a = -Math.PI * (0.15 + k * 0.085);
    g.beginPath();
    g.moveTo(x + w / 2, y + h * 0.66);
    g.lineTo(x + w / 2 + Math.cos(a) * w, y + h * 0.66 + Math.sin(a) * w);
    g.stroke();
  }
  poly(g, [x, y, x + w * 0.22, y, x + w * 0.12, y + h * 0.5, x, y + h], '#0c0705');
  poly(g, [x + w, y, x + w * 0.8, y, x + w * 0.9, y + h * 0.55, x + w, y + h], '#0c0705');
  var cx2 = x + w * 0.5,
    cw = w * 0.34,
    ch = h * 0.24,
    cy2 = y + h * 0.66;
  g.fillStyle = '#5a2e14';
  g.fillRect(cx2 - cw / 2, cy2, cw, ch);
  g.fillStyle = '#7a4420';
  g.beginPath();
  g.ellipse(cx2, cy2, cw / 2, ch * 0.45, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#e0b04a';
  g.fillRect(cx2 - cw / 2, cy2 - 1, cw, 3);
  g.fillRect(cx2 - 3, cy2 - 2, 6, 9);
  g.fillRect(cx2 - cw / 2, cy2 + ch - 3, cw, 3);
  var gems = ['#ffd35c', '#e8634f', '#5b97ee', '#55c2a4', '#ffffff'];
  for (var q = 0; q < 14; q++) {
    g.fillStyle = gems[q % 5];
    g.beginPath();
    g.ellipse(x + w * (0.2 + r() * 0.6), y + h * (0.88 + r() * 0.1), 2 + r() * 2, 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function signal(g, x, y, w, h, c, seed) {
  var ns = g.createLinearGradient(0, y, 0, y + h);
  ns.addColorStop(0, '#060b1f');
  ns.addColorStop(1, hexMix(c.color, '#14183a', 0.6));
  g.fillStyle = ns;
  g.fillRect(x, y, w, h);
  stars(g, x, y, w, h * 0.7, 40, seed);
  g.fillStyle = '#f4ead2';
  g.beginPath();
  g.arc(x + w * 0.18, y + h * 0.26, h * 0.1, 0, Math.PI * 2);
  g.fill();
  var tx = x + w * 0.62,
    ty = y + h * 0.2,
    tb = y + h * 0.78;
  g.strokeStyle = c.color;
  g.lineWidth = 1.5;
  for (var s2 = 1; s2 <= 4; s2++) {
    g.globalAlpha = 1 - s2 * 0.2;
    g.beginPath();
    g.arc(tx, ty, s2 * h * 0.12, -Math.PI * 0.85, -Math.PI * 0.15);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = '#0a0a14';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(tx, ty);
  g.lineTo(tx - w * 0.07, tb);
  g.moveTo(tx, ty);
  g.lineTo(tx + w * 0.07, tb);
  g.stroke();
  g.lineWidth = 1;
  for (var l = 1; l < 6; l++) {
    var yy = ty + ((tb - ty) * l) / 6,
      hw = (w * 0.07 * l) / 6;
    g.beginPath();
    g.moveTo(tx - hw, yy);
    g.lineTo(tx + hw, yy + (tb - ty) / 6);
    g.moveTo(tx + hw, yy);
    g.lineTo(tx - hw, yy + (tb - ty) / 6);
    g.stroke();
  }
  g.fillStyle = '#ff3b30';
  g.beginPath();
  g.arc(tx, ty, 2, 0, Math.PI * 2);
  g.fill();
  poly(g, ridgeLine(x, x + w, y + h, seed + 3, h * 0.3, 7), '#0a0a14');
}

function space(g, x, y, w, h, c, seed) {
  const r = seeded(seed);
  g.fillStyle = '#04040c';
  g.fillRect(x, y, w, h);
  var nb = g.createRadialGradient(x + w * 0.3, y + h * 0.4, 2, x + w * 0.3, y + h * 0.4, w * 0.5);
  nb.addColorStop(0, hexMix(c.color, '#000000', 0.4));
  nb.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = nb;
  g.fillRect(x, y, w, h);
  stars(g, x, y, w, h, 70, seed);
  var px = x + w * 0.74,
    py = y + h * 0.62,
    pr = h * 0.42,
    pg = g.createRadialGradient(px - pr * 0.5, py - pr * 0.5, 2, px, py, pr);
  pg.addColorStop(0, hexMix(c.color, '#ffffff', 0.55));
  pg.addColorStop(0.7, c.color);
  pg.addColorStop(1, hexMix(c.color, '#000000', 0.7));
  g.fillStyle = pg;
  g.beginPath();
  g.arc(px, py, pr, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,240,220,0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(px, py, pr * 1.5, pr * 0.28, -0.25, 0, Math.PI * 2);
  g.stroke();
  var rx = x + w * 0.3,
    ry = y + h * 0.45;
  g.save();
  g.translate(rx, ry);
  g.rotate(-0.6);
  g.fillStyle = '#ffb347';
  poly(g, [-4, 10, 0, 22 + r() * 4, 4, 10], '#ffb347');
  g.fillStyle = '#e9e4d8';
  g.fillRect(-5, -10, 10, 20);
  poly(g, [-5, -10, 0, -20, 5, -10], '#e9e4d8');
  g.fillStyle = c.color;
  g.fillRect(-5, 2, 10, 3);
  g.restore();
}

// ── sprites, like the black-box and handheld labels ──

function pixelScene(g, x, y, w, h, c, full, seed) {
  var LW = 96,
    LH = Math.max(32, Math.round((96 * h) / w)),
    o = mk(LW, LH),
    q = o.getContext('2d'),
    p = pix(q),
    r = seeded(seed);
  if (full) {
    var bands = ['#3a7bd5', '#5b97ee', '#8cc4ff'],
      bh = Math.floor(LH * 0.22);
    bands.forEach(function (col, i) {
      p.R(col, 0, i * bh, LW, bh + 2);
      if (i) for (var dx = 0; dx < LW; dx += 2) p.R(bands[i - 1], dx + (i % 2), i * bh, 1, 1);
    });
    p.R('#bfe3ff', 0, 3 * bh, LW, LH);
    [
      [12, 8],
      [60, 5],
      [78, 14],
    ].forEach(function (cl) {
      p.R('#ffffff', cl[0], cl[1], 14, 3);
      p.R('#ffffff', cl[0] + 3, cl[1] - 2, 7, 2);
    });
    poly(q, ridgeLine(0, LW, LH - 8, seed, LH * 0.35, 5), '#3fae5a');
    for (var hx = 0; hx < LW; hx += 3) p.R('#2f8a46', hx, LH - 10 - (hx % 7), 1, 2);
  } else {
    stars(q, 0, 0, LW, LH * 0.6, 26, seed);
  }
  for (var gx = 0; gx < LW; gx += 8) {
    p.R('#b85c2a', gx, LH - 8, 8, 8);
    p.R('#7a3416', gx, LH - 8, 8, 1);
    p.R('#7a3416', gx + (gx % 16 ? 4 : 0), LH - 8, 1, 4);
    p.R('#7a3416', gx, LH - 4, 8, 1);
    p.R('#7a3416', gx + (gx % 16 ? 0 : 4), LH - 4, 1, 4);
  }
  var by = LH - 32;
  [
    [52, by],
    [60, by],
    [68, by],
  ].forEach(function (b, i) {
    p.R('#1a1c22', b[0], b[1], 8, 8);
    p.R(i === 1 ? c.color : '#e0a040', b[0] + 1, b[1] + 1, 6, 6);
    p.R('#fff3c0', b[0] + 1, b[1] + 1, 6, 1);
    p.R('#1a1c22', b[0] + 3, b[1] + 3, 2, 2);
  });
  p.spr(HERO, 22, LH - 8 - 11 - 6, { o: '#1a1c22', c: c.color, w: '#f4f1e8', e: '#1a1c22' }, 1);
  if (ICON[c.icon]) p.spr(ICON[c.icon], 59, by - 12, { o: '#1a1c22', w: '#ffe9a8' }, 1);
  p.R('#ffffff', 40, LH - 26, 2, 2);
  p.R('#ffffff', 44, LH - 30, 1, 1);
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(o, x, y, w, h);
  g.restore();
}

const framed = (paint) => (g, x, y, w, h, c, seed) => {
  g.save();
  rrect(g, x, y, w, h, 3);
  g.clip();
  paint(g, x, y, w, h, c, seed);
  g.restore();
};

/** @type {Record<import('#domain/Design').SceneName, (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, subject: { color: string, icon: string }, seed: number) => void>} */
export const SCENES = {
  overworld: (g, x, y, w, h, c, seed) => pixelScene(g, x, y, w, h, c, true, seed),
  dungeon: (g, x, y, w, h, c, seed) => pixelScene(g, x, y, w, h, c, false, seed),
  castle: framed(castle),
  treasure: framed(treasure),
  signal: framed(signal),
  space: framed(space),
};
