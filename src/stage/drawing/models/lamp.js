// Lava lamp: brushed base and cap, glass tube, its lights and halo.
import { mk } from '../canvas.js';
import { GLASS_R, LAMP, LAVA_R, LAVA_HT } from './lamp-size.js';
import { LAVA_VS, LAVA_FS } from '../shaders/lava.js';
/**
 * @param {any} kit
 * @param {any} M
 * @returns {{ object: import("three").Group, parts: import("three").Mesh[], lavaB: import("three").Vector4[], lava: import("three").ShaderMaterial & { uniforms: Record<"wax" | "liquid" | "heat" | "clear" | "glow", import("three").IUniform> }, lampLight: import("three").PointLight, heatLight: import("three").PointLight, halo: import("three").Sprite }}
 */
export function buildLamp(kit, M) {
  const { T, std, add, brushed } = kit;
  /** @type {any} */
  const out = { object: new T.Group() };
  const scene = out.object;
  // lava lamp: a glass tower on a flared brushed-metal base with a domed cap
  var lamp = new T.Group();
  lamp.position.set(LAMP.x, 0, LAMP.z);
  lamp.scale.setScalar(LAMP.s);
  scene.add(lamp);
  out.parts = [];

  var lpick = function (m) {
    out.parts.push(m);
    return m;
  };
  var prof = [
    new T.Vector2(0, 0),
    new T.Vector2(0.07, 0),
    new T.Vector2(0.073, 0.002),
    new T.Vector2(0.072, 0.006),
    new T.Vector2(0.067, 0.008),
  ];
  for (var pi = 1; pi <= 24; pi++) {
    var pt = pi / 24;
    prof.push(new T.Vector2(GLASS_R + (0.066 - GLASS_R) * Math.pow(1 - pt, 2.9), 0.008 + pt * 0.144));
  }
  prof.push(new T.Vector2(GLASS_R, 0.152), new T.Vector2(0, 0.152));
  lpick(add(new T.LatheGeometry(prof, 72), brushed, 0, 0, 0, lamp));
  out.lavaB = [];
  for (var lb = 0; lb < 9; lb++) out.lavaB.push(new T.Vector4(0, 0, 0, 1));
  out.lava = new T.ShaderMaterial({
    uniforms: {
      B: { value: out.lavaB },
      wax: { value: new T.Color(M.wax) },
      liquid: { value: new T.Color(M.liquid) },
      heat: { value: new T.Color(M.heat) },
      glow: { value: 1.1 },
      clear: { value: 1 },
      sc: { value: LAMP.s },
      rTop: { value: LAVA_R },
      rBot: { value: LAVA_R },
      hh: { value: LAVA_HT },
    },
    vertexShader: LAVA_VS,
    fragmentShader: LAVA_FS,
    transparent: true,
  });
  lpick(add(new T.CylinderGeometry(LAVA_R, LAVA_R, LAVA_HT, 48, 24), out.lava, 0, 0.152 + LAVA_HT / 2, 0, lamp, false));
  lpick(
    add(
      new T.CylinderGeometry(GLASS_R - 0.0004, GLASS_R - 0.0004, LAVA_HT + 0.002, 48, 1, true),
      new T.MeshPhysicalMaterial({
        color: 0x000000,
        roughness: 0.06,
        clearcoat: 1,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      0,
      0.152 + LAVA_HT / 2,
      0,
      lamp,
      false,
    ),
  );
  var capY = 0.152 + LAVA_HT;
  lpick(add(new T.CylinderGeometry(GLASS_R, GLASS_R, 0.038, 48), brushed, 0, capY + 0.019, 0, lamp));
  lpick(add(new T.SphereGeometry(GLASS_R, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), brushed, 0, capY + 0.038, 0, lamp));
  add(
    new T.TorusGeometry(GLASS_R - 0.0002, 0.0012, 6, 48),
    std({ color: 0x18181c, roughness: 0.6 }),
    0,
    capY + 0.001,
    0,
    lamp,
  ).rotation.x = Math.PI / 2;
  add(
    new T.TorusGeometry(GLASS_R - 0.0002, 0.0012, 6, 48),
    std({ color: 0x18181c, roughness: 0.6 }),
    0,
    0.1525,
    0,
    lamp,
  ).rotation.x = Math.PI / 2;
  out.lampLight = new T.PointLight(M.lamp, 1.8, 1.5, 2);
  out.lampLight.position.set(LAMP.x, 0.25 * LAMP.s, LAMP.z + 0.03);
  scene.add(out.lampLight);
  out.heatLight = new T.PointLight(M.heat, 0.7, 0.55 * LAMP.s, 2);
  out.heatLight.position.set(LAMP.x, 0.165 * LAMP.s, LAMP.z + 0.005);
  scene.add(out.heatLight);
  var hc = mk(128, 128),
    hg = hc.getContext('2d'),
    hgr = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  hgr.addColorStop(0, 'rgba(255,255,255,0.9)');
  hgr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  hgr.addColorStop(1, 'rgba(255,255,255,0)');
  hg.fillStyle = hgr;
  hg.fillRect(0, 0, 128, 128);
  out.halo = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(hc),
      color: new T.Color(M.lamp),
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  out.halo.scale.set(0.75 * LAMP.s, 0.75 * LAMP.s, 1);
  out.halo.position.set(LAMP.x, 0.28 * LAMP.s, LAMP.z - 0.06);
  scene.add(out.halo);

  kit.contact(scene, LAMP.x, LAMP.z, 0.2 * LAMP.s, 0.2 * LAMP.s, 0, 0.8);
  return out;
}
