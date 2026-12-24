// The shared workshop: materials, textures and helpers every model is built from.
import { mk, seeded } from '../canvas.js';
function woodTex(T, seed, w, h) {
  var c = mk(w, h),
    g = c.getContext('2d'),
    r = seeded(seed);
  g.fillStyle = '#3a2214';
  g.fillRect(0, 0, w, h);
  for (var i = 0; i < 260; i++) {
    var y = r() * h,
      amp = 2 + r() * 6,
      f = 0.004 + r() * 0.01,
      ph = r() * 6;
    g.strokeStyle =
      r() < 0.75 ? 'rgba(20,10,4,' + (0.25 + r() * 0.35) + ')' : 'rgba(120,70,40,' + (0.12 + r() * 0.2) + ')';
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    for (var x = 0; x <= w; x += 8) {
      var yy = y + Math.sin(x * f + ph) * amp;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }
  var t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function createKit(T, renderer) {
  const std = (o) => new T.MeshStandardMaterial(o);
  const add = (geometry, material, x, y, z, parent, shadow) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow !== false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const RB = (w, h, d, r, s) => new T.RoundedBoxGeometry(w, h, d, s || 3, r);

  // brushed metal and the little fake room it reflects
  const brushed = std({ color: 0xb9bec7, roughness: 0.3, metalness: 0.95 });
  let env = null;
  var bc = mk(16, 256),
    bgx = bc.getContext('2d');
  for (var bi = 0; bi < 256; bi++) {
    var v = 120 + Math.round(Math.random() * 60);
    bgx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    bgx.fillRect(0, bi, 16, 1);
  }
  var ec = mk(512, 256),
    eg = ec.getContext('2d'),
    eGr = eg.createLinearGradient(0, 0, 0, 256);
  eGr.addColorStop(0, '#59627a');
  eGr.addColorStop(0.2, '#2e3548');
  eGr.addColorStop(0.45, '#2a3142');
  eGr.addColorStop(0.52, '#3a2c26');
  eGr.addColorStop(1, '#0b0908');
  eg.fillStyle = eGr;
  eg.fillRect(0, 0, 512, 256);
  eg.fillStyle = '#9fb0d8';
  for (var ei = 0; ei < 5; ei++) eg.fillRect(40, 40 + ei * 14, 110, 6);
  var ew = eg.createRadialGradient(330, 130, 0, 330, 130, 90);
  ew.addColorStop(0, 'rgba(255,214,150,.9)');
  ew.addColorStop(1, 'rgba(255,214,150,0)');
  eg.fillStyle = ew;
  eg.fillRect(200, 30, 260, 200);
  eg.fillStyle = '#e4e8f0';
  eg.fillRect(0, 0, 512, 7);
  eg.fillRect(250, 10, 160, 12);
  var etx = new T.CanvasTexture(ec);
  etx.encoding = T.sRGBEncoding;
  var envS = new T.Scene();
  envS.add(new T.Mesh(new T.SphereGeometry(5, 48, 24), new T.MeshBasicMaterial({ map: etx, side: T.BackSide })));
  try {
    var pmg = new T.PMREMGenerator(renderer);
    brushed.envMap = env = pmg.fromScene(envS, 0.01).texture;
    brushed.envMapIntensity = 1.1;
    pmg.dispose();
  } catch (er) {
    brushed.metalness = 0.6;
  }
  brushed.roughnessMap = new T.CanvasTexture(bc);
  brushed.roughnessMap.wrapS = brushed.roughnessMap.wrapT = T.RepeatWrapping;
  brushed.roughnessMap.repeat.set(1, 3);

  // soft dark patches where things touch the desk
  const cs = mk(128, 128),
    g = cs.getContext('2d'),
    fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(0.45, '#9a9a9a');
  fade.addColorStop(1, '#000000');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const contactTexture = new T.CanvasTexture(cs);
  const contact = (parent, x, z, w, d, turn, opacity) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        color: 0x000000,
        alphaMap: contactTexture,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    mesh.rotation.set(-Math.PI / 2, 0, turn);
    mesh.position.set(x, 0.0008, z);
    mesh.renderOrder = 1;
    parent.add(mesh);
    return mesh;
  };

  return {
    T,
    std,
    add,
    RB,
    brushed,
    env,
    contact,
    contactTexture,
    wood: woodTex(T, 11, 1024, 512),
    wood2: woodTex(T, 29, 512, 256),
    plastic: std({ color: 0x16161b, roughness: 0.42, metalness: 0.05 }),
    plastic2: std({ color: 0x0c0c10, roughness: 0.35, metalness: 0.05 }),
    chrome: std({ color: 0x9aa0ac, roughness: 0.22, metalness: 0.9 }),
    body: std({ color: 0x141418, roughness: 0.62, metalness: 0.05 }),
  };
}

/** @typedef {ReturnType<typeof createKit>} Kit */
