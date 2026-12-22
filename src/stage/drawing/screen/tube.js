// The physics of the picture tube: persistence, power curves, sync faults, and the light it throws.
import { mk } from '../canvas.js';
import { CRT_VS, CRT_FS } from '../shaders/crt.js';

export class Tube {
  constructor(T) {
    this.T = T;
    // both pictures are read back or uploaded every frame, so they live in main memory
    this.input = mk(320, 240); //  what programs draw on
    this.ctx = /** @type {CanvasRenderingContext2D} */ (this.input.getContext('2d', { willReadFrequently: true }));
    this.glow = mk(320, 240); //   the same picture after phosphor persistence
    this.glowCtx = this.glow.getContext('2d', { willReadFrequently: true });
    this.glowCtx.fillRect(0, 0, 320, 240);
    this.probe = mk(16, 12).getContext('2d', { willReadFrequently: true });
    this.texture = new T.CanvasTexture(this.glow);
    Object.assign(this.texture, { minFilter: T.LinearFilter, flipY: false, generateMipmaps: false });
    const names = ['apl', 'abl', 'field', 'deg', 'jit', 'roll', 'time', 'vs', 'hs', 'fl', 'st', 'gli'];
    const uniforms = { t: { value: this.texture } };
    names.forEach((n) => (uniforms[n] = { value: 0 }));
    this.material = new T.ShaderMaterial({
      uniforms,
      vertexShader: CRT_VS,
      fragmentShader: CRT_FS,
      extensions: { derivatives: true },
    });
    this.level = 0; //  average brightness, smoothed
    this.color = new T.Color(0.6, 0.65, 0.75);
    this.on = 1;
    this.flash = 0;
    this.switching = null;
    this.roll = 0;
    this.frames = 0;
    this.degaussAt = this.glitchUntil = -1e9;
  }

  power(on, ms, now) {
    this.switching = { on, t0: now, ms: Math.max(1, ms) };
    if (on) this.degaussAt = now;
  }
  glitch(now, ms) {
    this.glitchUntil = now + ms;
  }

  update({ now, dt }, { still, noisy, strength }) {
    this.persist(dt, still);
    this.measure(dt);
    const { v, h, flash } = this.beam(now);
    this.on = v * h;
    this.flash = flash;
    this.slip(now, dt, still, noisy);
    const U = this.material.uniforms,
      wobble = Math.max(0, 1 - (now - this.degaussAt) / 1100);
    const values = {
      time: still ? 1 : now / 1000,
      vs: v,
      hs: h,
      fl: flash,
      st: strength,
      apl: this.level,
      abl: Math.max(0, this.level - 0.25),
      field: still ? 0 : this.frames % 2,
      deg: still ? 0 : wobble * wobble,
      jit: still ? 0 : noisy ? 1 : 0.12,
      roll: this.roll > 0 ? (this.roll % 1) + 0.0001 : 0,
      gli: now < this.glitchUntil ? 1 : 0,
    };
    for (const name in values) U[name].value = values[name];
  }

  // phosphor keeps glowing for a few milliseconds after the beam moves on
  persist(dt, still) {
    const g = this.glowCtx;
    if (!still) {
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(0,0,0,${(1 - Math.pow(0.45, dt / 0.0167)).toFixed(3)})`;
      g.fillRect(0, 0, 320, 240);
      g.globalCompositeOperation = 'lighten';
    }
    g.drawImage(this.input, 0, 0);
    g.globalCompositeOperation = 'source-over';
    this.texture.needsUpdate = true;
  }

  // average picture level and colour: this is what lights the room
  measure(dt) {
    if (++this.frames % 2 === 0) {
      this.probe.drawImage(this.glow, 0, 0, 16, 12);
      const d = this.probe.getImageData(0, 0, 16, 12).data,
        sum = [0, 0, 0];
      for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4] += d[i];
      this.rgb = sum.map((v) => v / ((d.length / 4) * 255));
    }
    if (!this.rgb) return;
    const [r, g, b] = this.rgb,
      top = Math.max(r, g, b, 0.05);
    this.level += (0.3 * r + 0.59 * g + 0.11 * b - this.level) * Math.min(1, dt * 7);
    this.color.lerp(new this.T.Color(r / top, g / top, b / top), Math.min(1, dt * 5));
  }

  // switching off squeezes the picture to a line, then a dot; switching on does the reverse
  beam(now) {
    const s = this.switching;
    if (!s) return { v: 1, h: 1, flash: 0 };
    const k = Math.min(1, Math.max(0, (now - s.t0) / s.ms));
    if (!s.on) {
      if (k >= 1) return { v: 0, h: 0, flash: 0 };
      if (k < 0.55) return { v: 1 - (k / 0.55) * 0.996, h: 1, flash: (k / 0.55) * 0.5 };
      return { v: 0.004, h: 1 - (k - 0.55) / 0.45, flash: 0.5 + ((k - 0.55) / 0.45) * 0.5 };
    }
    if (k >= 1) {
      this.switching = null;
      return { v: 1, h: 1, flash: 0 };
    }
    if (k < 0.3) return { v: 0.004, h: k / 0.3, flash: 1 - k };
    const a = (k - 0.3) / 0.7;
    return { v: 0.004 + (1 - Math.pow(1 - a, 3)) * 0.996, h: 1, flash: 0.7 * (1 - a) };
  }

  // with no signal the picture loses vertical hold every few seconds
  slip(now, dt, still, noisy) {
    if (still || !noisy) return void (this.roll = this.nextRoll = 0);
    if (!this.nextRoll) this.nextRoll = now + 5000 + Math.random() * 7000;
    if (now > this.nextRoll) this.roll += dt * 0.8;
    if (now > this.nextRoll + 1600) {
      this.roll = 0;
      this.nextRoll = now + 6000 + Math.random() * 9000;
    }
  }
}
