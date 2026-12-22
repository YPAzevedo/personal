// The yago console: woodgrain wedge, badge, four working switches and a joystick.
import { mk, rrect } from '../canvas.js';
function drawFace(c, wood) {
  var g = c.getContext('2d'),
    W = c.width,
    H = c.height;
  for (var x = 0; x < W; x += 512) g.drawImage(wood, x, 0, 512, H);
  var sh = g.createLinearGradient(0, 0, 0, H);
  sh.addColorStop(0, 'rgba(255,230,200,.12)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#c9ccd4';
  g.fillRect(0, 0, W, 5);
  g.fillStyle = '#0a0a0c';
  g.fillRect(0, H - 10, W, 10);
  // black badge
  var bx = 640,
    bw = 768,
    by = 34,
    bh = H - 74;
  g.fillStyle = '#0c0c0f';
  rrect(g, bx, by, bw, bh, 14);
  g.fill();
  g.strokeStyle = 'rgba(210,214,222,.55)';
  g.lineWidth = 3;
  rrect(g, bx + 7, by + 7, bw - 14, bh - 14, 10);
  g.stroke();
  // logo: chrome italic wordmark with speed stripes
  g.save();
  g.font = 'italic 700 128px Jost, sans-serif';
  g.textBaseline = 'alphabetic';
  var lx = bx + 64,
    ly = by + 118,
    tw = g.measureText('yago').width;
  var ch = g.createLinearGradient(0, ly - 92, 0, ly + 30);
  ch.addColorStop(0, '#ffffff');
  ch.addColorStop(0.5, '#d4d8e2');
  ch.addColorStop(0.6, '#6d7180');
  ch.addColorStop(0.66, '#f4e6cf');
  ch.addColorStop(1, '#b98a52');
  g.fillStyle = '#000';
  g.fillText('yago', lx + 5, ly + 5);
  g.fillStyle = ch;
  g.fillText('yago', lx, ly);
  g.restore();
  var cols = ['#ff3b3b', '#ff8a1f', '#ffd21f', '#3fd16b', '#3fb8ff'],
    sx = lx + tw + 30,
    sy = ly - 80;
  for (var i = 0; i < 5; i++) {
    var y0 = sy + i * 19;
    g.fillStyle = cols[i];
    g.beginPath();
    g.moveTo(sx + 18, y0);
    g.lineTo(bx + bw - 44, y0);
    g.lineTo(bx + bw - 53, y0 + 12);
    g.lineTo(sx + 9, y0 + 12);
    g.closePath();
    g.fill();
  }
  g.font = '500 22px "IBM Plex Mono", monospace';
  g.fillStyle = '#aeb3c0';
  var sub = 'VIDEO ENTERTAINMENT SYSTEM';
  if (g.letterSpacing !== undefined) g.letterSpacing = '7px';
  g.fillText(sub, lx + 4, by + bh - 24);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  // switch and lamp labels
  g.font = '600 22px Inter, sans-serif';
  g.fillStyle = '#efe6d6';
  g.textAlign = 'center';
  var lab = function (t, x) {
    g.fillText(t, ((x + 0.29) / 0.58) * W, H - 28);
  };
  lab('MOTION', -0.245);
  lab('READ', -0.185);
  lab('OPEN', 0.185);
  lab('EJECT', 0.245);
  g.textAlign = 'left';
  g.fillText('ON', ((-0.135 + 0.29) / 0.58) * W - 16, H - 28);
}

/**
 * @param {any} kit
 * @returns {{ object: import("three").Group, redrawFace: () => void, conLed: import("three").MeshStandardMaterial, switches: Record<import("../../../domain/Target.ts").SwitchName, { group: import("three").Group, lever: import("three").Mesh, parts: import("three").Mesh[] }> }}
 */
export function buildConsole(kit) {
  const { T, std, add, RB, plastic2, chrome, wood2, body } = kit;
  /** @type {any} */
  const out = { object: new T.Group() };
  const scene = out.object;
  // console: wedge body like the 1977 woodgrain machines, rainbow badge like the 1982 ones
  var con = new T.Group();
  con.position.set(0, 0, 0.18);
  scene.add(con);
  out.con = con;
  var prof = new T.Shape(); // drawn in (−z, y) so it can be extruded across x
  prof.moveTo(0.14, 0);
  prof.lineTo(-0.14, 0);
  prof.lineTo(-0.14, 0.036);
  prof.lineTo(-0.06, 0.075);
  prof.lineTo(0.14, 0.075);
  prof.lineTo(0.14, 0);
  var bodyGeo = new T.ExtrudeGeometry(prof, {
    depth: 0.592,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 4,
  });
  var bm = add(bodyGeo, body, -0.296, 0, 0, con);
  bm.rotation.y = Math.PI / 2;
  // ribbed top either side of the slot
  var rib = new T.BoxGeometry(0.0055, 0.0035, 0.17);
  for (var rx = -0.27; rx <= 0.271; rx += 0.016)
    if (Math.abs(rx) > 0.12) add(rib, plastic2, rx, 0.0795, -0.045, con, false);
  // slot well with chrome rim and spring dust doors
  add(new T.BoxGeometry(0.21, 0.004, 0.075), std({ color: 0x0b0b0e, roughness: 0.8 }), 0, 0.077, -0.035, con, false);
  add(new T.BoxGeometry(0.19, 0.006, 0.045), chrome, 0, 0.079, -0.03, con, false);
  add(new T.BoxGeometry(0.175, 0.01, 0.03), new T.MeshBasicMaterial({ color: 0x020203 }), 0, 0.08, -0.03, con, false);
  [-1, 1].forEach(function (sd) {
    var d = add(
      new T.BoxGeometry(0.17, 0.002, 0.016),
      std({ color: 0x1c1c22, roughness: 0.5 }),
      0,
      0.0835,
      -0.03 + sd * 0.0075,
      con,
      false,
    );
    d.rotation.x = sd * 0.55;
  });
  // chrome trim along the top edge of the slanted face
  var trim = add(new T.CylinderGeometry(0.0018, 0.0018, 0.594, 10), chrome, 0, 0.0775, 0.063, con, false);
  trim.rotation.z = Math.PI / 2;
  // slanted woodgrain face with the badge
  var fc = mk(2048, 296);
  out.redrawFace = function () {
    drawFace(fc, wood2.image);
    out.conFaceTex.needsUpdate = true;
  };
  out.conFaceTex = new T.CanvasTexture(fc);
  out.conFaceTex.encoding = T.sRGBEncoding;
  out.conFaceTex.anisotropy = 8;
  out.redrawFace();
  var slant = Math.atan2(0.039, 0.08),
    face = add(
      new T.PlaneGeometry(0.58, 0.0875),
      std({ map: out.conFaceTex, roughness: 0.42, metalness: 0.05 }),
      0,
      0.0555 + Math.cos(slant) * 0.0045,
      0.1 + Math.sin(slant) * 0.0045,
      con,
      false,
    );
  face.rotation.x = -(Math.PI / 2 - slant);
  // four metal toggles on the slant, like the originals
  out.switches = {};
  var sw = function (name, x, up) {
    var g = new T.Group();
    g.position.set(x, 0.0555 + Math.cos(slant) * 0.004, 0.1 + Math.sin(slant) * 0.004);
    g.rotation.x = -(Math.PI / 2 - slant);
    con.add(g);
    add(new T.BoxGeometry(0.03, 0.022, 0.004), std({ color: 0x0c0c0f, roughness: 0.5 }), 0, 0.004, 0.002, g, false);
    var lever = add(new T.BoxGeometry(0.012, 0.007, 0.018), chrome, 0, 0.004 + (up ? 0.004 : -0.004), 0.011, g);
    lever.rotation.x = up ? -0.45 : 0.45;
    out.switches[name] = { group: g, lever: lever, parts: [g.children[0], lever], x: x };
  };
  sw('motion', -0.245, true);
  sw('read', -0.185, false);
  sw('open', 0.185, false);
  sw('eject', 0.245, false);
  out.conLed = new T.MeshStandardMaterial({ color: 0x220303, emissive: 0xff2a1a, emissiveIntensity: 0 });
  add(
    new T.SphereGeometry(0.0035, 12, 8),
    out.conLed,
    -0.135,
    0.0555 + Math.cos(slant) * 0.0065,
    0.1 + Math.sin(slant) * 0.0065,
    con,
    false,
  );
  // rubber feet
  [
    [-0.27, -0.12],
    [0.27, -0.12],
    [-0.27, 0.12],
    [0.27, 0.12],
  ].forEach(function (f) {
    add(
      new T.CylinderGeometry(0.012, 0.012, 0.004, 16),
      std({ color: 0x050505, roughness: 0.9 }),
      f[0],
      -0.001,
      f[1],
      con,
      false,
    );
  });
  con.position.y = 0.003;

  // joystick with its cable running back to the console
  var joy = new T.Group();
  joy.position.set(-0.19, 0, 0.53);
  joy.rotation.y = 0.32;
  scene.add(joy);
  add(RB(0.075, 0.024, 0.075, 0.007), body, 0, 0.012, 0, joy);
  add(new T.BoxGeometry(0.05, 0.002, 0.05), plastic2, 0, 0.0245, 0, joy, false);
  add(
    new T.CylinderGeometry(0.0085, 0.0085, 0.006, 24),
    std({ color: 0xd8341f, roughness: 0.35, emissive: 0x3a0800, emissiveIntensity: 0.4 }),
    -0.024,
    0.026,
    -0.024,
    joy,
  );
  add(new T.CylinderGeometry(0.007, 0.015, 0.018, 20), std({ color: 0x0d0d10, roughness: 0.85 }), 0, 0.033, 0, joy);
  var stick = add(
    new T.CylinderGeometry(0.0045, 0.005, 0.06, 16),
    std({ color: 0x0b0b0d, roughness: 0.4 }),
    0.004,
    0.06,
    0.002,
    joy,
  );
  stick.rotation.z = -0.12;
  add(new T.SphereGeometry(0.0058, 16, 10), std({ color: 0x0b0b0d, roughness: 0.35 }), 0.0076, 0.089, 0.002, joy);
  var cable = new T.CatmullRomCurve3([
    new T.Vector3(-0.19 - 0.012, 0.006, 0.53 - 0.038),
    new T.Vector3(-0.235, 0.004, 0.46),
    new T.Vector3(-0.3, 0.004, 0.43),
    new T.Vector3(-0.335, 0.004, 0.36),
    new T.Vector3(-0.328, 0.006, 0.26),
    new T.Vector3(-0.306, 0.014, 0.21),
  ]);
  add(new T.TubeGeometry(cable, 64, 0.0022, 8, false), std({ color: 0x08080a, roughness: 0.6 }), 0, 0, 0, scene, false);

  kit.contact(scene, 0, 0.18, 0.72, 0.4, 0, 0.55);
  kit.contact(scene, -0.19, 0.53, 0.14, 0.14, 0.32, 0.6);
  return out;
}
