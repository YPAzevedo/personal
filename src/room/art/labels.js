// Cartridge label artwork: six period styles drawn on canvas.
import { mk, pix, seeded, hexMix, fitText, rrect } from '../core/canvas.js';
import { ICON } from './icons.js';
export var STYLES = {
  pocket: { shell: 'pocket', w: 0.1, h: 0.115, lw: 0.084, lh: 0.074, ly: 0.05, ridge: 'top' },
  blackbox: { shell: 'grey', w: 0.12, h: 0.14, lw: 0.1, lh: 0.084, ly: 0.094, ridge: 'bottom' },
  textlabel: { shell: 'black', w: 0.13, h: 0.12, lw: 0.114, lh: 0.07, ly: 0.044, ridge: 'top' },
  picture: { shell: 'black', w: 0.13, h: 0.12, lw: 0.114, lh: 0.07, ly: 0.044, ridge: 'top' },
  silver: { shell: 'black', w: 0.13, h: 0.12, lw: 0.114, lh: 0.07, ly: 0.044, ridge: 'top' },
  designer: { shell: 'black', w: 0.13, h: 0.12, lw: 0.114, lh: 0.07, ly: 0.044, ridge: 'top' },
};
export var LABEL_FONTS = [
  '8px "Press Start 2P"',
  '600 20px Inter',
  '20px Bungee',
  '700 20px Jost',
  'italic 700 20px Jost',
  '500 12px Jost',
  '800 20px Nunito',
  '500 10px "IBM Plex Mono"',
];
export var HERO = [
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
export function stars(g, x, y, w, h, n, seed, col) {
  var r = seeded(seed);
  g.fillStyle = col || '#ffffff';
  for (var i = 0; i < n; i++) {
    g.globalAlpha = 0.3 + r() * 0.7;
    var sz = r() < 0.15 ? 2 : 1;
    g.fillRect(Math.round(x + r() * w), Math.round(y + r() * h), sz, sz);
  }
  g.globalAlpha = 1;
}
export function poly(g, pts, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
}
export function ridgeLine(x0, x1, base, seed, amp, n) {
  var r = seeded(seed),
    pts = [x0, base],
    step = (x1 - x0) / n;
  for (var i = 0; i <= n; i++) pts.push(x0 + i * step, base - amp * (0.35 + r() * 0.65));
  pts.push(x1, base);
  return pts;
}
export function labelLines(c) {
  var out = [];
  c.rows.forEach(function (r) {
    if (r.t === 'item') out.push(r.title);
    else if (r.t === 'kv') out.push(r.k.charAt(0) + r.k.slice(1).toLowerCase());
    else out.push(r.text);
  });
  return out.slice(0, 3).map(function (l) {
    return l.replace(/^\[|\]$/g, '').slice(0, 30);
  });
}
export function sceneOf(icon) {
  return { sword: 'castle', flag: 'castle', chest: 'treasure', heart: 'signal', note: 'signal' }[icon] || 'space';
}

/* painted art, like the airbrushed labels of 1981-84 */
export function paintScene(g, x, y, w, h, c, seed) {
  g.save();
  rrect(g, x, y, w, h, 3);
  g.clip();
  var kind = sceneOf(c.icon),
    r = seeded(seed);
  if (kind === 'castle') {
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
  } else if (kind === 'treasure') {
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
  } else if (kind === 'signal') {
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
  } else {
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
  g.restore();
}

/* sprite art, like the black-box and handheld labels */
export function pixelScene(g, x, y, w, h, c, full, seed) {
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

/* age: edge rub, scuffs, paper grain */
export function wear(g, W, H, seed) {
  var r = seeded(seed);
  for (var i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.fillRect(r() * W, r() * H, 1, 1);
  }
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 2.5;
  g.setLineDash([18, 7, 4, 12]);
  g.strokeRect(1, 1, W - 2, H - 2);
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,0.07)';
  g.lineWidth = 0.8;
  for (var k = 0; k < 6; k++) {
    var sx = r() * W,
      sy = r() * H;
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx + (r() - 0.5) * 40, sy + (r() - 0.5) * 12);
    g.stroke();
  }
  var v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

export function drawLabel(g, W, H, c, name) {
  var st = c.style,
    nm =
      String(name)
        .replace(/[\[\]]/g, '')
        .toUpperCase() || 'STUDIO',
    code = 'VC-' + c.ch + '0',
    seed = parseInt(c.ch, 10) * 97;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  if (st === 'textlabel') {
    /* 1977 text label: matte black, grey border, coloured title, numbered game variations */
    g.fillStyle = '#0e0e10';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#8d8d93';
    g.lineWidth = 3;
    g.strokeRect(7, 7, W - 14, H - 14);
    var s = fitText(g, c.title.toLowerCase(), '800 {s}px Nunito', W - 44, 44, 16);
    g.fillStyle = c.color;
    g.fillText(c.title.toLowerCase(), 20, 14);
    g.font = '500 13px Jost, sans-serif';
    g.fillStyle = '#e6e2d8';
    labelLines(c).forEach(function (l, i) {
      g.fillStyle = c.color;
      g.fillText(String(i + 1), 22, 22 + s + i * 18);
      g.fillStyle = '#e6e2d8';
      g.fillText(l, 40, 22 + s + i * 18);
    });
    g.font = '500 10px Jost, sans-serif';
    g.fillStyle = '#9c9ca3';
    g.fillText(c.kind === 'game' ? 'Use with mouse or keyboard' : 'Use with mouse controllers', 20, H - 36);
    g.fillText(code + '   © [YEAR] ' + nm.slice(0, 22), 20, H - 23);
  } else if (st === 'picture') {
    /* 1981 picture label: black, title across the top, painting, big maker mark lower-left, number lower-right */
    g.fillStyle = '#0b0b0c';
    g.fillRect(0, 0, W, H);
    fitText(g, c.title, '700 {s}px Jost', W - 30, 26, 12);
    g.fillStyle = c.color;
    g.fillText(c.title, 14, 8);
    var py = 40,
      ph = H - py - 8;
    paintScene(g, 10, py, W - 20, ph, c, seed);
    g.font = 'italic 700 24px Jost, sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.fillText(nm.split(' ')[0].slice(0, 10), 18, py + ph - 30);
    g.font = '700 10px Jost, sans-serif';
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText(code, W - 18, py + ph - 16);
    g.textAlign = 'left';
  } else if (st === 'silver') {
    /* 1982 silver label: brushed silver, header line, centred picture, title on a full-width red stripe, credits */
    var sv = g.createLinearGradient(0, 0, W, H);
    sv.addColorStop(0, '#d9dbe0');
    sv.addColorStop(0.5, '#a9adb6');
    sv.addColorStop(1, '#cfd2d8');
    g.fillStyle = sv;
    g.fillRect(0, 0, W, H);
    for (var b = 0; b < H; b += 2) {
      g.fillStyle = b % 4 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
      g.fillRect(0, b, W, 1);
    }
    g.font = '700 10px Jost, sans-serif';
    g.fillStyle = '#1b1b20';
    g.fillText('VIDEO GAME CARTRIDGE', 14, 8);
    g.textAlign = 'right';
    g.fillText(nm.slice(0, 16) + ' 2600', W - 14, 8);
    g.textAlign = 'left';
    var ix = 40,
      iy = 24,
      iw = W - 80,
      ih = H - 64;
    paintScene(g, ix, iy, iw, ih, c, seed);
    var sy = iy + ih - 22;
    g.fillStyle = '#c8202b';
    g.fillRect(0, sy, W, 26);
    fitText(g, c.title, '700 {s}px Jost', W - 30, 20, 10);
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.fillText(c.title, W / 2, sy + 3);
    g.font = '500 9px Jost, sans-serif';
    g.fillStyle = '#26262c';
    g.fillText('Use with mouse controllers  ·  ' + code + '  ·  © [YEAR] ' + nm.slice(0, 16), W / 2, H - 14);
    g.textAlign = 'left';
  } else if (st === 'designer') {
    /* early-80s third-party label: one solid colour, maker mark + rainbow on top, white title, painting, designer credit */
    g.fillStyle = c.color;
    g.fillRect(0, 0, W, H);
    g.font = 'italic 700 13px Jost, sans-serif';
    g.fillStyle = '#ffffff';
    var mk2 = nm.split(' ')[0].slice(0, 12);
    g.fillText(mk2, 14, 8);
    var mw = g.measureText(mk2).width;
    ['#ffd35c', '#ff8a3d', '#e8634f', '#c84a8a', '#6c5ce7'].forEach(function (col, i) {
      g.fillStyle = col;
      g.fillRect(18 + mw + i * 9, 12, 7, 8);
    });
    fitText(g, c.title, '700 {s}px Jost', W * 0.42, 24, 10);
    g.fillStyle = '#ffffff';
    g.fillText(c.title, 14, 30);
    g.font = '500 11px Jost, sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText(c.tag.slice(0, 22), 14, 60);
    g.font = 'italic 500 10px Jost, sans-serif';
    g.fillText('Designed by', 14, H - 36);
    g.font = 'italic 700 11px Jost, sans-serif';
    g.fillText(String(name).slice(0, 22), 14, H - 22);
    paintScene(g, W * 0.48, 10, W * 0.52 - 10, H - 20, c, seed);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    rrect(g, W * 0.48, 10, W * 0.52 - 10, H - 20, 3);
    g.stroke();
  } else if (st === 'blackbox') {
    /* 1985 black box: black field, enlarged sprites, slanted title, series badge bottom-left */
    g.fillStyle = '#050506';
    g.fillRect(0, 0, W, H);
    pixelScene(g, 16, H * 0.3, W - 32, H * 0.52, c, false, seed);
    var s3 = fitText(g, c.title, '{s}px Bungee', W - 60, 38, 14);
    g.save();
    g.translate(20, 22 + s3 + 14);
    g.rotate(-0.12);
    g.font = s3 + 'px Bungee, sans-serif';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.lineWidth = 8;
    g.strokeStyle = '#ffffff';
    g.strokeText(c.title, 0, 0);
    g.lineWidth = 4;
    g.strokeStyle = '#050506';
    g.strokeText(c.title, 0, 0);
    g.fillStyle = c.color;
    g.fillText(c.title, 0, 0);
    g.restore();
    g.textBaseline = 'top';
    var bY = H - 34;
    g.fillStyle = c.color;
    g.fillRect(16, bY, 24, 22);
    if (ICON[c.icon]) pix(g).spr(ICON[c.icon], 18, bY + 3, { o: '#050506', w: '#ffffff' }, 2);
    g.font = '700 13px Jost, sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(c.tag.slice(0, 20), 46, bY + 4);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1;
    g.strokeRect(16.5, bY + 0.5, 24, 22);
  } else {
    /* handheld: fixed system band on top, full-colour art, title logo over the art, product code */
    g.fillStyle = '#cfcbc2';
    g.fillRect(0, 0, W, H);
    g.font = 'italic 700 17px Jost, sans-serif';
    g.fillStyle = '#18181c';
    g.fillText('POCKET SYSTEM', 14, 8);
    g.font = '500 8px Jost, sans-serif';
    g.fillText('TM', 14 + 136, 8);
    var ay = 34,
      ah = H - ay - 10;
    pixelScene(g, 10, ay, W - 20, ah, c, true, seed);
    g.save();
    var s5 = fitText(g, c.title, '{s}px Bungee', W - 48, 34, 12);
    g.lineJoin = 'round';
    g.lineWidth = 7;
    g.strokeStyle = '#18181c';
    g.strokeText(c.title, 22, ay + 10);
    g.fillStyle = '#ffd35c';
    g.fillText(c.title, 22, ay + 10);
    g.lineWidth = 0;
    g.fillStyle = c.color;
    g.fillRect(22, ay + 14 + s5, Math.min(W - 48, g.measureText(c.title).width), 4);
    g.restore();
    g.font = '500 9px "IBM Plex Mono", monospace';
    g.fillStyle = '#ffffff';
    g.fillText('PKT-' + c.title.replace(/[^A-Z]/g, '').slice(0, 4) + '-USA', 16, H - 24);
    g.fillStyle = '#d8b24a';
    g.beginPath();
    g.ellipse(W - 34, H - 24, 16, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.font = '700 7px Jost, sans-serif';
    g.fillStyle = '#4a3a10';
    g.textAlign = 'center';
    g.fillText('QUALITY', W - 34, H - 28);
    g.textAlign = 'left';
  }
  wear(g, W, H, seed + 5);
}
