// What a cartridge can put on the screen. Every program has the same interface:
//   draw(ctx, pix, now)      paint one 320 × 240 frame
//   action                   label of its button, or null when pressing does nothing
//   press(now)               the screen was pressed
//   steer(paddle)            'up', 'still' or 'down', from the keyboard  (optional)
//   aim(y)                   pointer height on the screen; the camera holds still for programs that aim (optional)
// To add a new kind of cartridge, write one of these and register it in PROGRAMS.
import { mk, pix, wrap, txt, cx, thresh } from '../canvas.js';
import { ICON } from '../art/icons.js';
import { WHITE, GREY, SCRBG } from './palette.js';
import { Deuce } from './deuce.js';

const PROGRAMS = { page: (cart, env) => new Pages(cart, env), game: (cart, env) => new Deuce(cart, env) };
export const programFor = (cart, env) => (PROGRAMS[cart.kind] || PROGRAMS.page)(cart, env);

const still = (paint) => {
  const c = mk(320, 240),
    g = c.getContext('2d');
  paint(g, pix(g));
  return thresh(c);
};

// Real noise, made once. Every frame takes each line from a different place in it, which
// nobody can tell from new noise and costs a fraction of it.
const NOISE = 65536;
const noise = () => {
  const px = new Uint32Array(NOISE + 320);
  for (let i = 0; i < px.length; i++) {
    const v = (Math.random() * 150) | 0;
    px[i] = 0xff000000 | (Math.min(255, v + 14) << 16) | (v << 8) | v;
  }
  return px;
};
const dimmed = (px) =>
  px.map((p) => {
    const v = ((p & 255) * 0.7) | 0;
    return 0xff000000 | (Math.min(255, v + 14) << 16) | (v << 8) | v;
  });

// No cartridge: snow.
export class Snow {
  constructor(env) {
    this.env = env;
    this.action = null;
    this.image = mk(320, 240).getContext('2d').createImageData(320, 240);
    this.px = new Uint32Array(this.image.data.buffer);
    this.bright = noise();
    this.dim = dimmed(this.bright); // every third line is weaker
    this.fresh = true;
  }
  draw(ctx) {
    if (this.fresh || !this.env.still()) {
      for (let y = 0; y < 240; y++) {
        const from = (Math.random() * NOISE) | 0;
        this.px.set((y % 3 ? this.bright : this.dim).subarray(from, from + 320), y * 320);
      }
      this.fresh = false;
    }
    ctx.putImageData(this.image, 0, 0);
  }
}

// What comes through once the pinball machine finds the signal: a faint, rolling picture.
export class Broadcast {
  constructor(best, env) {
    this.best = best;
    this.env = env;
    this.action = null;
  }
  draw(ctx, p, now) {
    this.back =
      this.back ||
      still((g, q) => {
        q.R('#0b1030', 0, 0, 320, 240);
        for (let i = 0; i < 70; i++) q.R(i % 5 ? '#8f9ad0' : WHITE, (i * 97) % 320, (i * 53) % 150, 1 + (i % 7 === 0), 1 + (i % 7 === 0));
        q.R('#103c4a', 0, 196, 320, 44);
        q.R('#35b0a7', 0, 196, 320, 3);
        const satellite = ['..tt...w...tt..', 'tttt.wwwww.tttt', 'ttttswwrwwstttt', 'tttt.wwwww.tttt', '..tt...w...tt..'];
        q.spr(satellite, 100, 62, { t: '#35b0a7', w: '#f5ead0', r: '#d8342c', s: '#9aa3c0' }, 8);
        txt(g, 'WE CAN HEAR YOU', cx('WE CAN HEAR YOU'), 128, '#ffc02e');
        const best = `BEST ${String(this.best).padStart(5, '0')}`;
        txt(g, best, cx(best), 150, WHITE);
        const from = `${this.env.owner().toUpperCase().slice(0, 22)} / DEEP SPACE`;
        txt(g, from, cx(from), 214, '#8fd6cf');
      });
    const calm = this.env.still();
    ctx.drawImage(this.back, 0, 0);
    if (calm) return;
    // the picture tears where the signal is thin
    const y = Math.floor((now / 34) % 300) - 30;
    ctx.drawImage(this.back, 0, Math.max(0, y), 320, 14, Math.sin(now / 90) * 12, Math.max(0, y), 320, 14);
    if (Math.floor(now / 500) % 2) p.R('#d8342c', 154, 44, 8, 8);
    for (let i = 0; i < 90; i++) p.R(`rgba(230,236,255,${Math.random() * 0.4})`, Math.random() * 320, Math.random() * 240, 2, 1);
  }
}

// The loading screen of the first cartridge.
export class Boot {
  constructor(cart, env, now) {
    this.cart = cart;
    this.env = env;
    this.t0 = now;
    this.action = null;
  }
  draw(ctx, p, now) {
    const C = this.cart;
    this.back =
      this.back ||
      still((g, q) => {
        const owner = this.env.owner().toUpperCase().slice(0, 36);
        q.R(SCRBG, 0, 0, 320, 240);
        q.spr(ICON[C.icon] || [], 140, 44, { o: C.color, w: WHITE }, 4);
        txt(g, C.title, cx(C.title, 16), 92, C.color, 16);
        txt(g, owner, cx(owner), 124, GREY);
        [
          [96, 170, 128, 1],
          [96, 179, 128, 1],
          [96, 170, 1, 10],
          [223, 170, 1, 10],
        ].forEach((r) => q.R(WHITE, ...r));
        txt(g, 'LOADING', cx('LOADING'), 190, WHITE);
      });
    ctx.drawImage(this.back, 0, 0);
    const steps = Math.min(15, Math.floor(((now - this.t0) / 1300) * 15));
    for (let i = 0; i < steps; i++) p.R(C.color, 99 + i * 8, 173, 6, 4);
  }
}

// Text pages laid out from a cartridge's body.
class Pages {
  constructor(cart, env) {
    this.cart = cart;
    this.env = env;
    this.pages = paginate(cart.rows);
    this.backs = [];
    this.base = 0;
    this.since = env.now();
    this.action = this.pages.length > 1 ? 'Next page' : null;
  }
  index(now) {
    const auto = this.env.still() ? 0 : Math.floor((now - this.since) / 8000);
    return (this.base + auto) % this.pages.length;
  }
  press(now) {
    this.base = (this.index(now) + 1) % this.pages.length;
    this.since = now;
    this.env.say(`Page ${this.base + 1} of ${this.pages.length}`);
  }
  draw(ctx, p, now) {
    const i = this.index(now),
      page = this.pages[i],
      C = this.cart;
    ctx.drawImage((this.backs[i] = this.backs[i] || still((g, q) => this.paint(g, q, i))), 0, 0);
    if (!this.env.still() && Math.floor(now / 550) % 2) p.R(SCRBG, 0, 222, 320, 12);
    const items = page.filter((e) => e.row.t === 'item');
    if (!items.length) return;
    const y = 56 + items[this.env.still() ? 0 : Math.floor((now - this.since) / 1400) % items.length].y;
    [7, 5, 3, 1].forEach((h, k) => p.R(C.color, 8 + k, y + k, 1, h));
  }
  paint(g, q, i) {
    const C = this.cart,
      total = this.pages.length;
    q.R(SCRBG, 0, 0, 320, 240);
    txt(g, 'CH' + C.ch, 16, 8, C.color);
    txt(g, C.tag, 304 - C.tag.length * 8, 8, GREY);
    for (let x = 16; x < 304; x += 6) q.R(C.color, x, 20, 3, 1);
    txt(g, C.title, 18, 31, '#20243f', 16);
    txt(g, C.title, 16, 29, WHITE, 16);
    this.pages[i].forEach(({ row, y }) => LINE[row.t](g, row, 56 + y, C.color));
    const foot = total > 1 ? `PAGE ${i + 1}/${total} - TAP SCREEN` : 'EJECT TO SWAP';
    txt(g, foot, cx(foot), 224, GREY);
  }
}

// how each kind of row is drawn …
const LINE = {
  text: (g, r, y) => txt(g, r.line, 16, y, WHITE),
  kv(g, r, y) {
    txt(g, r.k, 16, y, GREY);
    r.lines.forEach((l, i) => txt(g, l, 88, y + i * 11, WHITE));
  },
  item(g, r, y, color) {
    txt(g, r.tag, 20, y, color);
    txt(g, r.title, 60, y, WHITE);
    r.lines.forEach((l, i) => txt(g, l, 60, y + 12 + i * 11, GREY));
  },
};
// … and how much room it needs
const MEASURE = {
  p: (r) => wrap(r.text, 36).map((line, i, all) => ({ t: 'text', line, h: i === all.length - 1 ? 17 : 11 })),
  kv(r) {
    const lines = wrap(r.v, 27);
    return [{ t: 'kv', k: r.k, lines, h: Math.max(13, lines.length * 11 + 2) }];
  },
  item(r) {
    const lines = r.desc ? wrap(r.desc, 31) : [];
    return [{ t: 'item', tag: r.tag, title: r.title.slice(0, 32), lines, h: 21 + lines.length * 11 }];
  },
};

function paginate(rows) {
  const pages = [[]];
  let y = 0,
    last = null;
  rows
    .flatMap((r) => MEASURE[r.t](r))
    .forEach((row) => {
      let gap = last && last !== row.t ? 6 : 0;
      if (y + gap + row.h > 158 && pages[pages.length - 1].length) {
        pages.push([]);
        y = 0;
        gap = 0;
      }
      pages[pages.length - 1].push({ row, y: y + gap });
      y += gap + row.h;
      last = row.t;
    });
  return pages;
}
