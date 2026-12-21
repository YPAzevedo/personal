// DEUCE: a paddle duel with a breakable wall in the middle.
import { txt, cx } from '../core/canvas.js';
import { WHITE, GREY, SCRBG } from './palette.js';

export class Deuce {
  constructor(cart, env) {
    this.C = cart;
    this.env = env;
    this.keys = {};
    this.gameTarget = null;
  }

  // --- the interface every program shares ---
  get action() {
    const s = this.game && this.game.st;
    return s === 'play' ? 'Playing' : 'Serve';
  }
  get steady() {
    return true;
  } // keep the camera still while playing
  press() {
    this.gameClick();
  }
  aim(y) {
    this.gameTarget = y;
  }
  key(k, down) {
    if (k === 'ArrowUp' || k === 'w' || k === 'W') this.keys.up = down;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') this.keys.down = down;
    else return false;
    if (down) this.gameTarget = null;
    return true;
  }
  draw(ctx, p, now) {
    this.drawGame(ctx, p, now, this.C);
  }

  // --- rules ---
  newGame(now) {
    this.game = {
      st: 'title',
      ps: 0,
      cs: 0,
      py: 132,
      cy: 132,
      bx: 160,
      by: 132,
      vx: 0,
      vy: 0,
      sp: 150,
      t: now,
      last: now,
      err: 0,
      trail: [],
      fx: [],
      next: 1,
      win: '',
    };
    this.wall();
  }
  wall() {
    var g = this.game,
      r = Math.random;
    g.bricks = [];
    for (var i = 0; i < 15; i++) g.bricks.push(r() < 0.62);
  }
  serve(dir) {
    var g = this.game,
      a = Math.random() * 0.8 - 0.4;
    g.sp = 150;
    g.bx = dir > 0 ? 40 : 276;
    g.by = 60 + Math.random() * 140;
    g.vx = Math.cos(a) * g.sp * dir;
    g.vy = Math.sin(a) * g.sp;
    g.st = 'play';
    g.err = (Math.random() - 0.5) * 18;
  }
  gameClick() {
    var g = this.game;
    if (!g) return;
    this.env.beep(0);
    if (g.st === 'title' || g.st === 'over') {
      g.ps = 0;
      g.cs = 0;
      this.wall();
      this.serve(1);
    } else if (g.st === 'point') this.serve(g.next);
  }
  stepGame(dt, now) {
    var g = this.game,
      TOP = 30,
      BOT = 234;
    var tgt =
      this.keys.up || this.keys.down
        ? g.py + (this.keys.down ? 1 : -1) * 40
        : this.gameTarget != null
          ? this.gameTarget
          : g.py;
    var mv = Math.max(-420 * dt, Math.min(420 * dt, tgt - g.py));
    g.py = Math.max(TOP + 15, Math.min(BOT - 15, g.py + mv));
    var ct = g.vx > 0 ? g.by + 2 + g.err : 132 + (g.by - 132) * 0.25,
      cs = Math.min(230, 150 + g.sp * 0.25);
    g.cy = Math.max(TOP + 15, Math.min(BOT - 15, g.cy + Math.max(-cs * dt, Math.min(cs * dt, ct - g.cy))));
    if (g.st === 'point' && now - g.t > 1100) this.serve(g.next);
    if (g.st !== 'play') return;
    var steps = Math.ceil(dt * 480);
    for (var i = 0; i < steps; i++) {
      var h = dt / steps;
      g.bx += g.vx * h;
      g.by += g.vy * h;
      if (g.by < TOP) {
        g.by = TOP;
        g.vy = Math.abs(g.vy);
        this.env.beep(220);
      }
      if (g.by > BOT - 4) {
        g.by = BOT - 4;
        g.vy = -Math.abs(g.vy);
        this.env.beep(220);
      }
      if (g.bx + 4 >= 157 && g.bx <= 163) {
        var row = Math.floor((g.by + 2 - TOP) / 13.6);
        if (row >= 0 && row < 15 && g.bricks[row]) {
          g.bricks[row] = false;
          g.vx = -g.vx;
          g.bx = g.vx > 0 ? 164 : 152;
          this.env.beep(660);
          for (var f = 0; f < 6; f++)
            g.fx.push({
              x: 160,
              y: TOP + row * 13.6 + 6,
              vx: (Math.random() - 0.5) * 120,
              vy: (Math.random() - 0.5) * 120,
              t: 0.5,
            });
        }
      }
      var hitP = function (px, py) {
        return Math.abs(g.by + 2 - py) <= 18 && g.bx <= px + 4 && g.bx + 4 >= px;
      };
      if (g.vx < 0 && hitP(12, g.py)) {
        this.bounce(1, (g.by + 2 - g.py) / 16);
        g.bx = 16;
      }
      if (g.vx > 0 && hitP(304, g.cy)) {
        this.bounce(-1, (g.by + 2 - g.cy) / 16);
        g.bx = 300;
      }
      if (g.bx < -8 || g.bx > 328) {
        var you = g.bx > 328;
        if (you) g.ps++;
        else g.cs++;
        this.env.beep(110);
        g.next = you ? -1 : 1;
        g.t = now;
        this.wall();
        if (g.ps >= 7 || g.cs >= 7) {
          g.st = 'over';
          g.win = g.ps >= 7 ? 'YOU WIN!' : 'CPU WINS';
        } else g.st = 'point';
        this.env.say(
          g.st === 'over'
            ? (you ? 'You win' : 'The computer wins') + `, ${g.ps} to ${g.cs}`
            : `Point to ${you ? 'you' : 'the computer'}. ${g.ps} to ${g.cs}`,
        );
        break;
      }
    }
    g.trail.unshift({ x: g.bx, y: g.by });
    if (g.trail.length > 5) g.trail.pop();
  }
  bounce(dir, rel) {
    var g = this.game,
      a = Math.max(-1, Math.min(1, rel)) * 1.0;
    g.sp = Math.min(380, g.sp * 1.07);
    g.vx = Math.cos(a) * g.sp * dir;
    g.vy = Math.sin(a) * g.sp;
    g.err = (Math.random() - 0.5) * (30 + g.sp * 0.08);
    this.env.beep(440);
  }
  drawGame(ctx, p, now, C) {
    if (!this.game) this.newGame(now);
    var g = this.game,
      dt = Math.min(0.05, (now - g.last) / 1000);
    g.last = now;
    this.stepGame(dt, now);
    var blink = this.env.still() || Math.floor(now / 500) % 2 === 0;
    p.R(SCRBG, 0, 0, 320, 240);
    for (var x = 0; x < 320; x += 8) {
      p.R(GREY, x, 26, 4, 2);
      p.R(GREY, x, 234, 4, 2);
    }
    txt(ctx, String(g.ps), 120 - String(g.ps).length * 16, 4, WHITE, 16);
    txt(ctx, String(g.cs), 200, 4, WHITE, 16);
    txt(ctx, 'YOU', 16, 8, GREY);
    txt(ctx, 'CPU', 280, 8, GREY);
    g.bricks.forEach(function (on, i) {
      if (!on) return;
      var y = 30 + i * 13.6;
      p.R(C.color, 157, Math.round(y) + 1, 6, 11);
      p.R('#ffffff', 157, Math.round(y) + 1, 6, 1);
    });
    p.R(WHITE, 12, Math.round(g.py - 15), 4, 30);
    p.R(C.color, 304, Math.round(g.cy - 15), 4, 30);
    g.fx = g.fx.filter(function (f) {
      f.t -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.t > 0) p.R(C.color, Math.round(f.x), Math.round(f.y), 2, 2);
      return f.t > 0;
    });
    if (g.st === 'play') {
      g.trail.forEach(function (t, i) {
        ctx.globalAlpha = 0.5 - i * 0.1;
        p.R(WHITE, Math.round(t.x), Math.round(t.y), 4, 4);
      });
      ctx.globalAlpha = 1;
      p.R(WHITE, Math.round(g.bx), Math.round(g.by), 4, 4);
    }
    var box = function (h) {
      p.R('#000000', 40, 120 - h / 2, 240, h);
      p.R(C.color, 40, 120 - h / 2, 240, 1);
      p.R(C.color, 40, 120 + h / 2 - 1, 240, 1);
    };
    if (g.st === 'title') {
      box(104);
      txt(ctx, C.title, cx(C.title, 24), 76, C.color, 24);
      txt(ctx, 'BREAK THE WALL. BEAT THE CPU.', cx('BREAK THE WALL. BEAT THE CPU.'), 110, GREY);
      if (blink) txt(ctx, 'CLICK SCREEN TO SERVE', cx('CLICK SCREEN TO SERVE'), 130, WHITE);
      txt(ctx, 'MOUSE / TOUCH / W-S KEYS', cx('MOUSE / TOUCH / W-S KEYS'), 152, GREY);
    } else if (g.st === 'over') {
      box(70);
      txt(ctx, g.win, cx(g.win, 16), 98, g.ps >= 7 ? C.color : WHITE, 16);
      if (blink) txt(ctx, 'CLICK TO PLAY AGAIN', cx('CLICK TO PLAY AGAIN'), 128, WHITE);
    } else if (g.st === 'point' && blink) txt(ctx, 'GET READY', cx('GET READY'), 116, WHITE);
  }
}
