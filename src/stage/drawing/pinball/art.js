// What is printed on the machine: the playfield, the header and the card by the plunger.
import { mk, seeded } from '../canvas.js';
import { ARCH, BUMPERS, CENTRE, FIELD, KICKERS, LANE, ROLLOVERS } from './layout.ts';

const INK = '#10122e',
  NIGHT = '#1b1f52',
  PLUM = '#54307f',
  ORANGE = '#f2662b',
  SUN = '#ffc02e',
  CREAM = '#f5ead0',
  TEAL = '#35b0a7',
  RED = '#d8342c';
const PX = 50; // per centimetre

const at = ([x, y]) => [x * PX, (FIELD.height - y) * PX];
const path = (g, points, close = true) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
};
const disc = (g, x, y, r, color) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = color;
  g.fill();
};
const outlined = (g, text, x, y, fill, line = INK, width = 10) => {
  g.lineJoin = 'round';
  g.strokeStyle = line;
  g.lineWidth = width;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
};
/** Screen-print dots that thin out toward `y0`. */
const fade = (g, color, y0, y1, gap = 11) => {
  g.fillStyle = color;
  for (let row = 0, y = Math.min(y0, y1); y < Math.max(y0, y1); row++, y += gap * 0.86) {
    const r = Math.sqrt(Math.max(0, (y - y0) / (y1 - y0))) * gap * 0.62;
    for (let x = (row % 2) * gap * 0.5; x < FIELD.width * PX + gap; x += gap) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }
};
const burst = (g, x, y, outer, inner, points, turn, color) => {
  const p = [];
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points,
      r = i % 2 ? inner : outer * (i % 4 ? 0.82 : 1);
    p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  path(g, p);
  g.fillStyle = color;
  g.fill();
};

export function paintPlayfield() {
  const W = FIELD.width * PX,
    H = FIELD.height * PX,
    c = mk(W, H),
    g = c.getContext('2d'),
    r = seeded(12);
  g.fillStyle = NIGHT;
  g.fillRect(0, 0, W, H);
  fade(g, INK, 560, 0);
  fade(g, PLUM, 640, 1330);

  // stars, and a few that twinkle
  for (let i = 0; i < 190; i++) disc(g, r() * W, r() * 1080, 1 + r() ** 4 * 5, r() < 0.8 ? CREAM : SUN);
  for (let i = 0; i < 9; i++) {
    const x = 60 + r() * (W - 120),
      y = 60 + r() * 860,
      s = 10 + r() * 14;
    burst(g, x, y, s, s * 0.16, 4, 0, CREAM);
  }

  satelliteAndBeam(g);

  // rings going out from each bumper, broken where the signal drops
  BUMPERS.forEach((bumper, i) => {
    const [x, y] = at(bumper);
    burst(g, x, y, 158, 112, 14, i * 0.2, i === 2 ? RED : ORANGE);
    burst(g, x, y, 134, 100, 14, i * 0.2 + 0.1, SUN);
    disc(g, x, y, 98, INK);
    g.strokeStyle = CREAM;
    for (let k = 0; k < 3; k++) {
      g.lineWidth = 7 - k * 1.6;
      g.beginPath();
      const from = i * 2 + k * 1.1;
      g.arc(x, y, 178 + k * 22, from, from + 1.5 - k * 0.2);
      g.stroke();
      g.beginPath();
      g.arc(x, y, 178 + k * 22, from + 3.2, from + 4.4);
      g.stroke();
    }
  });

  planet(g, r);
  lanes(g);
  title(g);

  // the launch lane, with a ruler for the brave
  g.fillStyle = INK;
  g.fillRect(LANE.left * PX, 0, W, H);
  g.fillStyle = CREAM;
  for (let i = 0; i < 16; i++) {
    const y = 620 + i * 48;
    path(g, [[LANE.x * PX - 17, y + 18], [LANE.x * PX, y], [LANE.x * PX + 17, y + 18], [LANE.x * PX + 17, y + 27], [LANE.x * PX, y + 9], [LANE.x * PX - 17, y + 27]]);
    g.fillStyle = i < 4 ? ORANGE : i < 9 ? SUN : CREAM;
    g.fill();
  }
  // years of a steel ball on paint
  g.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const x = r() * W,
      y = r() * H,
      a = Math.PI / 2 + (r() - 0.5) * 1.6,
      l = 20 + r() * 90;
    g.strokeStyle = r() < 0.6 ? 'rgba(245,234,208,.07)' : 'rgba(8,8,24,.13)';
    g.lineWidth = 1 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return c;
}

/** The lost satellite, tumbling, and the beam that is looking for it. */
const satelliteAndBeam = (g) => {
  const dish = at([CENTRE, 6.4]);
  path(g, [dish, at([3.4, 23.4]), at([15.9, 23.4])]);
  g.save();
  g.clip();
  g.fillStyle = 'rgba(53,176,167,.17)';
  g.fillRect(0, 0, 1050, 1500);
  g.fillStyle = 'rgba(53,176,167,.55)';
  for (let y = 1180; y > 300; y -= 34) g.fillRect(0, y, 1050, 3);
  g.restore();

  g.save();
  g.translate(196, 372);
  g.rotate(-0.62);
  g.scale(0.82, 0.82);
  g.lineWidth = 7;
  g.strokeStyle = INK;
  for (const side of [-1, 1]) {
    g.fillStyle = CREAM;
    g.fillRect(side * 34 - 6 + (side < 0 ? -26 : 0), -5, 38, 10);
    for (let k = 0; k < 3; k++) {
      const x = side * (66 + k * 36) - (side < 0 ? 32 : 0);
      g.fillStyle = side > 0 && k === 2 ? INK : TEAL;
      g.fillRect(x, -26, 32, 52);
      g.strokeRect(x, -26, 32, 52);
    }
  }
  g.fillStyle = CREAM;
  g.fillRect(-30, -36, 60, 72);
  g.strokeRect(-30, -36, 60, 72);
  g.fillStyle = RED;
  g.fillRect(-30, -4, 60, 12);
  g.beginPath();
  g.arc(0, -44, 26, Math.PI, 0);
  g.closePath();
  g.fillStyle = SUN;
  g.fill();
  g.stroke();
  g.restore();
};

/** Home: the curve of a planet with a dish on it, under the flippers. */
const planet = (g, r) => {
  const x = CENTRE * PX,
    y = 2160;
  disc(g, x, y, 948, INK);
  disc(g, x, y, 934, TEAL);
  g.save();
  g.beginPath();
  g.arc(x, y, 934, 0, 7);
  g.clip();
  disc(g, x + 40, y + 70, 934, '#1f7f86');
  disc(g, x + 70, y + 150, 930, '#17566b');
  for (let i = 0; i < 26; i++) {
    g.fillStyle = CREAM;
    const a = -Math.PI / 2 + (r() - 0.5) * 0.9,
      d = 905 - r() * 120;
    g.save();
    g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
    g.rotate(a + Math.PI / 2);
    g.fillRect(0, 0, 20 + r() * 70, 6);
    g.restore();
  }
  g.restore();
  // the dish
  g.save();
  g.translate(x, 1226);
  g.lineWidth = 8;
  g.strokeStyle = INK;
  path(g, [[-34, 24], [-12, -28], [12, -28], [34, 24]]);
  g.fillStyle = CREAM;
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(0, -40, 78, 26, 0, 0, Math.PI);
  g.ellipse(0, -40, 78, 12, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = ORANGE;
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -30);
  g.lineTo(0, -82);
  g.stroke();
  disc(g, 0, -86, 11, SUN);
  g.restore();
};

const lanes = (g) => {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ROLLOVERS.forEach((lane) => {
    const [x, y] = at(lane);
    path(g, [[x - 64, y + 118], [x - 64, y - 70], [x, y - 104], [x + 64, y - 70], [x + 64, y + 118]]);
    g.fillStyle = INK;
    g.fill();
    g.strokeStyle = SUN;
    g.lineWidth = 5;
    g.stroke();
  });
  // names along the kickers
  g.font = 'italic 700 46px Jost, sans-serif';
  KICKERS.filter(({ kind }) => kind === 'kicker').forEach(({ from, to }, i) => {
    const low = from[1] < to[1] ? from : to,
      high = from[1] < to[1] ? to : from,
      [ax, ay] = at(low),
      [bx, by] = at(high),
      out = i ? 1 : -1;
    path(g, [[ax, ay], [bx, by], [i ? 965 : 0, by - 100], [i ? 965 : 0, ay + 70]]);
    g.fillStyle = PLUM;
    g.fill();
    path(g, [[ax - out * 96, ay - 6], [bx - out * 84, by + 6], [bx - out * 34, by + 6], [ax - out * 40, ay - 6]]);
    g.fillStyle = CREAM;
    g.fill();
    g.save();
    g.translate((ax + bx) / 2 - out * 64, (ay + by) / 2);
    g.rotate(Math.atan2(by - ay, bx - ax) + (out < 0 ? 0 : Math.PI));
    g.fillStyle = INK;
    g.font = '700 34px Jost, sans-serif';
    g.fillText('STATIC', 0, 3);
    g.restore();
  });
  // where balls go to be forgotten
  for (const [x, turn] of [[0.85, 0.0], [2 * CENTRE - 0.85, 0.0]]) {
    const [px, py] = at([x, 5.6]);
    g.save();
    g.translate(px, py);
    g.rotate(turn - Math.PI / 2);
    g.fillStyle = RED;
    g.fillRect(-104, -30, 208, 60);
    g.fillStyle = CREAM;
    g.font = '700 38px Jost, sans-serif';
    g.fillText('LOST', 0, 3);
    g.restore();
  }
};

/** The name, with interference running through it. */
const title = (g) => {
  const c = mk(1050, 330),
    q = c.getContext('2d');
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.save();
  q.translate(CENTRE * PX, 84);
  q.transform(1, -0.05, -0.16, 1, 0, 0);
  q.font = '92px Bungee, sans-serif';
  outlined(q, 'LOST', -6, 9, INK, INK, 22);
  outlined(q, 'LOST', 0, 0, SUN, RED, 11);
  outlined(q, 'SIGNAL', -6, 95, INK, INK, 22);
  outlined(q, 'SIGNAL', 0, 86, CREAM, RED, 11);
  q.restore();
  const slip = [[0, 68, 0], [68, 7, 16], [75, 86, 0], [161, 7, -20], [168, 162, 0]];
  for (const [y, h, dx] of slip) g.drawImage(c, 0, y, 1050, h, dx, 822 + y, 1050, h);
};

/** The dark band across the header, with holes left for the counter and the lamp. */
export function paintHeader() {
  const c = mk(1240, 260),
    g = c.getContext('2d');
  g.fillStyle = INK;
  g.fillRect(0, 0, 1240, 260);
  g.strokeStyle = CREAM;
  g.lineWidth = 7;
  path(g, [[34, 14], [1206, 14], [1226, 34], [1226, 226], [1206, 246], [34, 246], [14, 226], [14, 34]]);
  g.stroke();
  g.fillStyle = CREAM;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'italic 700 34px Jost, sans-serif';
  g.fillText('YAGO  LOST SIGNAL  PINBALL', 620, 44);
  g.font = '700 25px Jost, sans-serif';
  g.fillText('MESSAGES RECEIVED', 326, 222);
  g.fillText('CARRIER', 746, 222);
  g.fillText('BALLS', 1010, 222);
  return c;
}

/** The card on the apron. */
export function paintCard() {
  const c = mk(980, 216),
    g = c.getContext('2d');
  g.fillStyle = NIGHT;
  g.fillRect(0, 0, 980, 216);
  g.fillStyle = ORANGE;
  g.fillRect(0, 0, 14, 216);
  g.fillStyle = CREAM;
  g.textBaseline = 'middle';
  g.font = '700 38px Jost, sans-serif';
  g.fillText('LIGHT  S \u00b7 O \u00b7 S  TO FIND THE SIGNAL', 60, 54);
  g.font = '500 29px "IBM Plex Mono", monospace';
  g.fillStyle = '#c9c6dc';
  g.fillText('3 balls. Pull the plunger to launch.', 60, 112);
  g.fillText('Every signal makes points worth more.', 60, 162);
  return c;
}

const SEGMENTS = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110, 0b1101011, 0b1111011, 0b0100101, 0b1111111, 0b1101111];
/** Five red digits, with the unlit segments just showing. */
export function paintCounter(canvas, value) {
  const g = canvas.getContext('2d');
  g.fillStyle = '#120205';
  g.fillRect(0, 0, 400, 100);
  String(value).padStart(5, '0').split('').forEach((digit, i) => {
    const on = SEGMENTS[+digit],
      x = 24 + i * 76;
    g.save();
    g.transform(1, 0, -0.08, 1, 6, 0);
    const bar = (bit, ...rect) => {
      g.fillStyle = on & (1 << bit) ? '#ff4a30' : '#2c070a';
      g.fillRect(...rect);
    };
    bar(0, x + 6, 14, 34, 7);
    bar(1, x, 20, 7, 28);
    bar(2, x + 39, 20, 7, 28);
    bar(3, x + 6, 46, 34, 7);
    bar(4, x, 52, 7, 28);
    bar(5, x + 39, 52, 7, 28);
    bar(6, x + 6, 79, 34, 7);
    g.restore();
  });
}
