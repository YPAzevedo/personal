// Cartridge models: shell, label, moulded back, screws, seam and contacts.
import { mk, rrect, seeded, fitText } from '../canvas.js';
import { paintLabel } from '../art/paint.ts';
import { labelSize, SHELLS } from './shells.ts';
import { wearLabel, wearOf, wornPlastic } from '../art/wear.js';

function shellMaterial(T, S, wear) {
  const { color, roughness } = S;
  const map = new T.CanvasTexture(wornPlastic(wear));
  map.encoding = T.sRGBEncoding;
  // old plastic yellows, the pale shells most of all
  const aged = new T.Color(color).lerp(new T.Color(0xc2a468), S.shell === 'black' ? 0.05 * wear.age : 0.12 + 0.36 * wear.age);
  return new T.MeshStandardMaterial({ color: aged, roughness: roughness + 0.12 * wear.age, map });
}

// The label, with one upper corner that may have started to come away.
function peeling(T, S, { corner, peel }) {
  const geometry = new T.PlaneGeometry(S.label.w, S.label.h, 16, 16);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const near = (corner * at.getX(i)) / S.label.w + at.getY(i) / S.label.h; // 1 at the corner
    at.setZ(i, peel * Math.pow(Math.max(0, (near - 0.66) / 0.34), 2));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Shares geometry, back plates and small textures between cartridges.
export class CartridgeFactory {
  constructor(T, env) {
    this.T = T;
    this.env = env;
    this.geoCache = {};
  }

  // Textures with lettering must be repainted once the web fonts arrive.
  forgetTextures() {
    this.backCache = null;
    this.bits = null;
  }

  build(c, ownerName) {
    const T = this.T,
      cache = this.geoCache;
    const geo = (key, make) => cache[key] || (cache[key] = make());
    var S = { shell: c.design.shell, ...SHELLS[c.design.shell] },
      g = new T.Group(),
      wear = wearOf(c.title),
      sm = shellMaterial(T, S, wear);
    var b = new T.Mesh(
      geo('b' + S.w + S.h, function () {
        return new T.RoundedBoxGeometry(S.w, S.h, 0.022, 3, 0.005);
      }),
      sm,
    );
    b.position.y = S.h / 2;
    b.castShadow = true;
    b.receiveShadow = true;
    g.add(b);
    var rgeo = geo('r' + S.w, function () {
      return new T.BoxGeometry(S.w * 0.82, 0.003, 0.003);
    });
    var r0 = S.ridge === 'top' ? S.label.y + S.label.h / 2 + 0.008 : 0.008,
      r1 = S.ridge === 'top' ? S.h - 0.006 : S.label.y - S.label.h / 2 - 0.006;
    for (var ry = r0; ry <= r1 + 1e-6; ry += 0.007) {
      var rg = new T.Mesh(rgeo, sm);
      rg.position.set(0, ry, 0.0115);
      g.add(rg);
    }
    this.detailCart(T, g, S, sm, geo);
    var lt = this.labelTex(T, c, ownerName, wear);
    var mat = new T.MeshPhysicalMaterial({
      map: lt,
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
      emissive: 0xffffff,
      emissiveMap: lt,
      emissiveIntensity: 0.32,
    });
    var lab = new T.Mesh(
      peeling(T, S, wear),
      mat,
    );
    lab.position.set(0, S.label.y, 0.0113);
    lab.rotation.z = wear.crooked;
    g.add(lab);
    var et = this.endTex(T, c),
      emat = new T.MeshStandardMaterial({
        map: et,
        roughness: 0.5,
        emissive: 0xffffff,
        emissiveMap: et,
        emissiveIntensity: 0.25,
      });
    var end = new T.Mesh(
      geo('e' + S.w, function () {
        return new T.PlaneGeometry(S.w * 0.86, 0.0165);
      }),
      emat,
    );
    end.rotation.set(-Math.PI / 2, 0, wear.crooked * 0.6);
    end.position.set(0, S.h + 0.0006, 0);
    g.add(end);
    return {
      object: g,
      parts: [b, lab, end],
      label: mat,
      dispose() {
        [sm, sm.map, mat, lt, emat, et, lab.geometry].forEach((x) => x.dispose());
      },
    };
  }
  labelTex(T, cart, ownerName, wear) {
    const { w: W, h: H } = labelSize(cart.design.shell, 320),
      c = mk(W, H);
    paintLabel(c.getContext('2d'), W, H, { ...cart, owner: ownerName });
    wearLabel(c.getContext('2d'), W, H, wear);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  }
  endTex(T, c) {
    var cv = mk(256, 36),
      g = cv.getContext('2d');
    g.fillStyle = '#121214';
    g.fillRect(0, 0, 256, 36);
    g.fillStyle = c.color;
    g.fillRect(0, 0, 6, 36);
    fitText(g, c.title, '700 {s}px Jost', 196, 24, 10);
    g.textBaseline = 'middle';
    g.fillStyle = '#f1ede4';
    g.fillText(c.title, 16, 19);
    g.font = '500 13px "IBM Plex Mono", monospace';
    g.fillStyle = c.color;
    g.textAlign = 'right';
    g.fillText(c.ch, 246, 19);
    var t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  }
  /* moulded back plate: colour (white = bare plastic) and height map, shared by every cartridge with the same shell */
  backMats(T, S, shellColor) {
    this.backCache = this.backCache || {};
    var key = S.shell;
    if (this.backCache[key]) return this.backCache[key];
    var K = 7000,
      W = Math.round((S.w - 0.009) * K),
      H = Math.round((S.h - 0.009) * K),
      c = mk(W, H),
      b = mk(W, H),
      g = c.getContext('2d'),
      h = b.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    h.fillStyle = '#808080';
    h.fillRect(0, 0, W, H);
    var u = W / 100; // 1 unit = 1% of the width
    var panel = function (x, y, w, hh, r, depth) {
      // recessed area with a soft inner edge
      h.fillStyle = depth;
      rrect(h, x, y, w, hh, r);
      h.fill();
      g.save();
      rrect(g, x, y, w, hh, r);
      g.clip();
      g.fillStyle = 'rgba(0,0,0,.1)';
      g.fillRect(x, y, w, hh);
      g.shadowColor = 'rgba(0,0,0,.75)';
      g.shadowBlur = 2.4 * u;
      g.shadowOffsetY = 0.8 * u;
      g.lineWidth = 0.8 * u;
      g.strokeStyle = 'rgba(0,0,0,.6)';
      rrect(g, x, y, w, hh, r);
      g.stroke();
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.5)';
      g.lineWidth = 0.35 * u;
      g.beginPath();
      g.moveTo(x + r, y + hh + 0.3 * u);
      g.lineTo(x + w - r, y + hh + 0.3 * u);
      g.stroke();
    };
    var mould = function (t, x, y, px, font) {
      // raised lettering
      [g, h].forEach(function (q) {
        q.font = (font || '600') + ' ' + px + 'px Inter, sans-serif';
        q.textAlign = 'center';
        q.textBaseline = 'middle';
      });
      g.fillStyle = 'rgba(0,0,0,.42)';
      g.fillText(t, x + 0.25 * u, y + 0.35 * u);
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillText(t, x - 0.15 * u, y - 0.2 * u);
      h.fillStyle = '#e8e8e8';
      h.fillText(t, x, y);
    };
    var well = function (x, y) {
      // countersunk screw hole
      var r = 4.4 * u,
        gr = g.createRadialGradient(x, y - 0.5 * u, r * 0.5, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,.85)');
      gr.addColorStop(0.85, 'rgba(0,0,0,.5)');
      gr.addColorStop(1, 'rgba(0,0,0,.12)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      h.fillStyle = '#303030';
      h.beginPath();
      h.arc(x, y, r, 0, 7);
      h.fill();
    };
    var groove = function (x, y, w, t) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(x, y, w, t);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(x, y + t, w, t * 0.35);
      h.fillStyle = '#383838';
      h.fillRect(x, y, w, t);
    };
    var cx2 = W / 2,
      screws = [],
      i;
    if (S.shell === 'grey') {
      for (i = 0; i < 6; i++) groove(9 * u, (5 + i * 3) * u, 82 * u, 1.1 * u);
      panel(15 * u, 31 * u, 70 * u, 50 * u, 2 * u, '#5a5a5a');
      screws = [
        [8, 28],
        [92, 28],
        [8, 88],
        [92, 88],
        [50, 91],
      ];
      mould('MADE FOR YAGO SYSTEMS', cx2, 101 * u, 3.4 * u);
      mould('YGO-002', cx2, 107 * u, 3.4 * u);
    } else if (S.shell === 'pocket') {
      for (i = 0; i < 4; i++) groove(12 * u, (6 + i * 3.6) * u, 76 * u, 1.3 * u);
      panel(12 * u, 40 * u, 76 * u, 46 * u, 5 * u, '#5c5c5c');
      mould('POCKET SYSTEM', cx2, 52 * u, 6.2 * u, '700');
      mould('YGO-P01', cx2, 62 * u, 4 * u);
      mould('KEEP DRY  \u00b7  KEEP CONTACTS CLEAN', cx2, 74 * u, 3 * u);
      screws = [[50, 29]];
      mould('\u25bc', cx2, 102 * u, 7 * u);
    } else {
      panel(6 * u, 6 * u, 88 * u, 34 * u, 3 * u, '#606060');
      mould('yago', cx2, 19 * u, 13 * u, 'italic 700');
      mould('VIDEO GAME CARTRIDGE', cx2, 32 * u, 3.6 * u);
      for (i = 0; i < 8; i++) groove(20 * u, (47 + i * 3.6) * u, 60 * u, 1.3 * u);
      mould('KEEP DRY. DO NOT TOUCH CONTACTS.', cx2, 82 * u, 2.9 * u);
      screws = [
        [10, 60],
        [90, 60],
      ];
    }
    screws.forEach(function (q) {
      well(q[0] * u, q[1] * u);
    });
    // hairline handling scratches
    var r = seeded(41);
    g.lineWidth = 1;
    for (i = 0; i < 22; i++) {
      var sx = r() * W,
        sy = r() * H;
      g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.12)';
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + (r() - 0.5) * 18 * u, sy + (r() - 0.5) * 5 * u);
      g.stroke();
    }
    var map = new T.CanvasTexture(c),
      bump = new T.CanvasTexture(b);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = bump.anisotropy = 8;
    var mat = new T.MeshStandardMaterial({
      color: shellColor,
      map: map,
      bumpMap: bump,
      bumpScale: 0.0011,
      roughness: 0.52,
    });
    // screw positions in metres, seen from behind
    var pos = screws.map(function (q) {
      return [-(q[0] * u - W / 2) / K, S.h / 2 + (H / 2 - q[1] * u) / K];
    });
    return (this.backCache[key] = { mat: mat, screws: pos });
  }
  /* small shared textures: screw head, contact edge, warning sticker */
  cartBits(T) {
    if (this.bits) return this.bits;
    var tex = function (c) {
      var t = new T.CanvasTexture(c);
      t.encoding = T.sRGBEncoding;
      t.anisotropy = 8;
      return t;
    };
    var sc = mk(96, 96),
      g = sc.getContext('2d'),
      i;
    g.fillStyle = '#a9adb5';
    g.fillRect(0, 0, 96, 96);
    for (i = 0; i < 40; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.12)';
      g.beginPath();
      g.arc(48, 48, i * 1.2, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#17181b';
    g.save();
    g.translate(48, 48);
    g.rotate(0.4);
    g.fillRect(-26, -6, 52, 12);
    g.fillRect(-6, -26, 12, 52);
    g.restore();
    var pc = mk(1024, 96),
      q = pc.getContext('2d');
    q.fillStyle = '#050506';
    q.fillRect(0, 0, 1024, 96);
    q.fillStyle = '#1d5a38';
    q.fillRect(40, 34, 944, 30);
    q.fillStyle = '#0c2a1a';
    q.fillRect(40, 60, 944, 6);
    for (i = 0; i < 30; i++) {
      var gd = q.createLinearGradient(0, 34, 0, 60);
      gd.addColorStop(0, '#f6dc8a');
      gd.addColorStop(1, '#a87a24');
      q.fillStyle = gd;
      q.fillRect(56 + i * 30.6, 34, 20, 26);
    }
    var wc = mk(700, 500),
      w = wc.getContext('2d');
    w.fillStyle = '#d9d6cc';
    w.fillRect(0, 0, 700, 500);
    w.strokeStyle = '#1c1c1f';
    w.lineWidth = 5;
    w.strokeRect(16, 16, 668, 468);
    w.fillStyle = '#b3231c';
    w.fillRect(16, 16, 668, 84);
    w.fillStyle = '#fff';
    w.textAlign = 'center';
    w.textBaseline = 'middle';
    w.font = '700 46px Jost, sans-serif';
    w.fillText('CARE OF THIS CARTRIDGE', 350, 60);
    w.fillStyle = '#1c1c1f';
    w.textAlign = 'left';
    w.font = '600 29px Inter, sans-serif';
    [
      '1. Switch the power off before you insert it.',
      '2. Do not touch the metal contacts.',
      '3. Keep it dry and away from heat.',
      '4. Do not blow into it. (We all did.)',
      '5. No parts inside that you can repair.',
    ].forEach(function (t, k) {
      w.fillText(t, 46, 142 + k * 52);
    });
    w.fillRect(46, 398, 608, 3);
    w.font = '500 24px "IBM Plex Mono", monospace';
    w.fillText('YAGO VIDEO ENTERTAINMENT SYSTEM', 46, 428);
    w.fillText('MODEL YGO-002', 46, 460);
    var st = tex(wc);
    this.bits = {
      screw: new T.MeshStandardMaterial({ map: tex(sc), roughness: 0.32, metalness: 0.75, envMap: this.env || null }),
      pins: new T.MeshStandardMaterial({ map: tex(pc), roughness: 0.4, metalness: 0.25 }),
      sticker: new T.MeshStandardMaterial({ map: st, roughness: 0.5 }),
      dark: new T.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 }),
    };
    return this.bits;
  }
  /* everything that turns the plain block into two moulded halves screwed together */
  detailCart(T, g, S, sm, geo) {
    var B = this.cartBits(T),
      back = this.backMats(T, S, sm.color.getHex()),
      k = S.shell + S.w + S.h;
    var put = function (geom, mat, x, y, z) {
      var m = new T.Mesh(geom, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    var round = function (w, h, r) {
      var q = new T.Shape(),
        x = -w / 2,
        y = -h / 2;
      q.moveTo(x + r, y);
      q.lineTo(x + w - r, y);
      q.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
      q.lineTo(x + w, y + h - r);
      q.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
      q.lineTo(x + r, y + h);
      q.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
      q.lineTo(x, y + r);
      q.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
      return q;
    };
    // seam where the two halves of the shell meet
    put(
      geo('seam' + k, function () {
        return new T.ExtrudeGeometry(round(S.w + 0.0003, S.h + 0.0003, 0.005), {
          depth: 0.0006,
          bevelEnabled: false,
          curveSegments: 6,
        });
      }),
      B.dark,
      0,
      S.h / 2,
      -0.0018,
    );
    // raised frame around the front label
    put(
      geo('bez' + k, function () {
        var o = round(S.label.w + 0.0045, S.label.h + 0.0045, 0.002);
        o.holes.push(round(S.label.w + 0.0004, S.label.h + 0.0004, 0.0006));
        return new T.ExtrudeGeometry(o, { depth: 0.0011, bevelEnabled: false, curveSegments: 4 });
      }),
      sm,
      0,
      S.label.y,
      0.0109,
    );
    // back plate, screws and the open connector edge
    var bp = put(
      geo('back' + k, function () {
        return new T.PlaneGeometry(S.w - 0.009, S.h - 0.009);
      }),
      back.mat,
      0,
      S.h / 2,
      -0.0112,
    );
    bp.rotation.y = Math.PI;
    bp.receiveShadow = true;
    var sg = geo('screw', function () {
      return new T.CircleGeometry(0.003, 20);
    });
    back.screws.forEach(function (q, i) {
      var m = put(sg, B.screw, q[0], q[1], -0.01135);
      m.rotation.set(0, Math.PI, i * 0.9);
    });
    var pin = put(
      geo('pin' + S.w, function () {
        return new T.PlaneGeometry(S.w * 0.8, 0.0105);
      }),
      B.pins,
      0,
      -0.0003,
      0,
    );
    pin.rotation.x = Math.PI / 2;
    if (S.shell === 'grey') {
      var stp = put(
        geo('stick', function () {
          return new T.PlaneGeometry(0.074, 0.0525);
        }),
        B.sticker,
        0,
        S.h / 2 + 0.0033,
        -0.0114,
      );
      stp.rotation.y = Math.PI;
    }
    // finger grips down both sides
    var gg = geo('grip' + S.shell, function () {
        return new T.BoxGeometry(0.0014, 0.0022, S.shell === 'pocket' ? 0.009 : 0.013);
      }),
      n = S.shell === 'pocket' ? 4 : 6,
      gy = S.shell === 'grey' ? 0.02 : S.h * 0.55;
    for (var i = 0; i < n; i++) {
      put(gg, sm, S.w / 2, gy + i * 0.0045, 0);
      put(gg, sm, -S.w / 2, gy + i * 0.0045, 0);
    }
    // insert arrow under the label
    if (S.shell === 'pocket')
      put(
        geo('arrow', function () {
          var a = new T.Shape();
          a.moveTo(-0.004, 0.002);
          a.lineTo(0.004, 0.002);
          a.lineTo(0, -0.002);
          return new T.ExtrudeGeometry(a, { depth: 0.0008, bevelEnabled: false });
        }),
        sm,
        0,
        0.0072,
        0.0109,
      );
  }
}
