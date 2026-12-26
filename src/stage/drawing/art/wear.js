// Years of use. Every cartridge gets its own, always the same for the same title.
import { mk, seeded } from '../canvas.js';

/** What makes one cartridge's wear differ from another's. */
export const wearOf = (title) => {
  let seed = 7;
  for (const letter of title) seed = (seed * 31 + letter.charCodeAt(0)) % 99991;
  const random = seeded(seed + 1);
  for (let i = 0; i < 4; i++) random(); // small seeds start out alike
  return {
    seed: seed + 1,
    age: random(), // how far the plastic has yellowed
    crooked: (random() - 0.5) * 0.05, // how badly the label was stuck on, in radians
    peel: random() < 0.6 ? 0.0025 + random() * 0.003 : 0, // how far a corner of the label lifts, in metres
    corner: random() < 0.5 ? -1 : 1,
  };
};

/** Rubbed edges, scratches and a thumb mark, painted over a finished label. */
export const wearLabel = (g, w, h, { seed }) => {
  const r = seeded(seed);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  // sun-faded from one side
  const fade = g.createLinearGradient(0, 0, w, h);
  fade.addColorStop(0, 'rgba(244,226,186,.17)');
  fade.addColorStop(0.7, 'rgba(244,226,186,.03)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  // the print has rubbed off along the edges, most of all at the corners
  for (let i = 0; i < 240; i++) {
    const near = Math.pow(r(), 3) * 9,
      t = r() < 0.5 ? Math.pow(r(), 2.4) * 0.5 : 1 - Math.pow(r(), 2.4) * 0.5;
    g.fillStyle = `rgba(226,218,200,${0.25 + r() * 0.5})`;
    const size = 1 + r() * 3.4;
    if (r() < 0.55) g.fillRect(t * w, r() < 0.5 ? near : h - near - 1, size * 2, size * 0.7);
    else g.fillRect(r() < 0.5 ? near : w - near - 1, t * h, size * 0.7, size * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const x = r() * w,
      y = r() * h;
    g.strokeStyle = r() < 0.75 ? `rgba(240,234,220,${0.12 + r() * 0.34})` : 'rgba(0,0,0,.3)';
    g.lineWidth = 0.5 + r();
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r() * 20, y + r() * 10, x + (r() - 0.3) * 90, y + (r() - 0.5) * 50);
    g.stroke();
  }
  const x = w * (0.2 + r() * 0.6),
    y = h * (0.55 + r() * 0.35),
    thumb = g.createRadialGradient(x, y, 0, x, y, w * 0.17);
  thumb.addColorStop(0, 'rgba(60,44,24,.22)');
  thumb.addColorStop(1, 'rgba(60,44,24,0)');
  g.fillStyle = thumb;
  g.fillRect(0, 0, w, h);
  g.restore();
};

/** Scuffs and grime for the bare plastic. White is untouched. */
export const wornPlastic = ({ seed }) => {
  const c = mk(256, 256),
    g = c.getContext('2d'),
    r = seeded(seed + 5);
  g.fillStyle = '#f2f2f2';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) {
    const x = r() * 256,
      y = r() * 256,
      size = 30 + r() * 80,
      grime = g.createRadialGradient(x, y, 0, x, y, size);
    grime.addColorStop(0, `rgba(66,50,30,${0.1 + r() * 0.2})`);
    grime.addColorStop(1, 'rgba(66,50,30,0)');
    g.fillStyle = grime;
    g.fillRect(0, 0, 256, 256);
  }
  for (let i = 0; i < 46; i++) {
    const x = r() * 256,
      y = r() * 256;
    g.strokeStyle = r() < 0.6 ? `rgba(255,255,255,${0.25 + r() * 0.5})` : `rgba(20,16,12,${0.1 + r() * 0.25})`;
    g.lineWidth = 0.4 + r() * 1.1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24);
    g.stroke();
  }
  return c;
};

/* age: edge rub, scuffs, paper grain */
export function scuff(g, W, H, r) {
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
