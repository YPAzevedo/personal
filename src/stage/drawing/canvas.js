// Small drawing and maths helpers shared by everything that paints a texture.
export function mk(w, h) {
  var c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
export function txt(ctx, s, x, y, col, size) {
  size = size || 8;
  ctx.font = size + 'px "Press Start 2P", monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
}
export function cx(s, size) {
  return Math.round((320 - s.length * (size || 8)) / 2);
}
export function thresh(c) {
  var g = c.getContext('2d'),
    im = g.getImageData(0, 0, c.width, c.height),
    d = im.data;
  for (var i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
  g.putImageData(im, 0, 0);
  return c;
}
export function hexMix(a, b, t) {
  var pa = parseInt(a.slice(1), 16),
    pb = parseInt(b.slice(1), 16);
  var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t),
    g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t),
    bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
export function okHex(c, d) {
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d;
}
export function mix3(a, b, t) {
  return a + (b - a) * t;
}
export function seeded(seed) {
  var s = seed;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
export function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export function fitText(g, text, font, maxW, maxS, minS) {
  var sz = maxS;
  for (; sz > minS; sz--) {
    g.font = font.replace('{s}', sz);
    if (g.measureText(text).width <= maxW) break;
  }
  g.font = font.replace('{s}', sz);
  return sz;
}
export function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
export function pix(ctx) {
  var R = function (c, x, y, w, h) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  var spr = function (rows, x, y, map, s) {
    s = s || 1;
    for (var j = 0; j < rows.length; j++)
      for (var i = 0; i < rows[j].length; i++) {
        var c = map[rows[j][i]];
        if (c) R(c, x + i * s, y + j * s, s, s);
      }
  };
  return { R: R, spr: spr };
}
export function wrap(text, n) {
  var out = [],
    cur = '';
  text.split(' ').forEach(function (w) {
    while (w.length > n) {
      if (cur) {
        out.push(cur);
        cur = '';
      }
      out.push(w.slice(0, n));
      w = w.slice(n);
    }
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
    else {
      out.push(cur);
      cur = w;
    }
  });
  if (cur) out.push(cur);
  return out;
}
