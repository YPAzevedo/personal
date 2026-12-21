// The room around everything: walls, desk and the light that belongs to nobody else.
import { mk } from '../core/canvas.js';
import { Model } from '../behaviors/index.js';
import { buildRoom } from '../models/room.js';
import { MOODS } from '../content/moods.js';

export const moodOf = (props) => MOODS[props.mood] || MOODS.midnight;

export const room = () => ({
  id: 'room',
  behaviors: [Model((ctx) => buildRoom(ctx.kit, moodOf(ctx.props()))), Moonlight, Lettering],
});

const Moonlight = {
  name: 'Moonlight',
  init(ctx) {
    const { T, scene } = ctx;
    const s = {
      hemi: new T.HemisphereLight(0xffffff, 0x000000, 0.3),
      moon: new T.SpotLight(0xffffff, 2.5, 0, 0.42, 0.5, 1),
    };
    s.moon.position.set(1.7, 1.9, 1.3);
    s.moon.target.position.set(-0.25, 0.35, -0.7);
    s.moon.map = blinds(T);
    s.moon.castShadow = true;
    s.moon.shadow.mapSize.set(1024, 1024);
    s.moon.shadow.bias = -0.0004;
    Object.assign(s.moon.shadow.camera, { near: 0.5, far: 6 });
    const warm = new T.SpotLight(0xffd9b8, 0.9, 3, 0.5, 0.9, 2);
    warm.position.set(-0.6, 1.1, 1.3);
    warm.target.position.set(0.3, 0.05, 0.47);
    scene.add(s.hemi, s.moon, s.moon.target, warm, warm.target);
    scene.background = new T.Color();
    scene.fog = new T.FogExp2(0x000000, 0.22);
    tint(s, ctx);
    return s;
  },
  on: { 'props.changed': (s, m, ctx) => tint(s, ctx) },
};

function tint({ hemi, moon }, { scene, model, props }) {
  const M = moodOf(props());
  moon.color.set(M.moon);
  hemi.color.set(M.sky);
  hemi.groundColor.set(M.ground);
  scene.fog.color.set(M.fog);
  scene.background.set(M.fog);
  model.wallMat.color.set(M.wall);
}

// moonlight falls through window blinds: a striped mask on the light
function blinds(T) {
  const c = mk(256, 256),
    g = c.getContext('2d'),
    fade = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, '#000');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#000';
  for (let y = 0; y < 256; y += 22) g.fillRect(0, y, 256, 9);
  g.fillRect(124, 0, 8, 256);
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  return t;
}

// repaints the poster once its font has loaded
const Lettering = {
  name: 'Lettering',
  on: {
    'props.changed'(s, m, { model }) {
      const g = model.posterCanvas.getContext('2d');
      g.font = '14px "Press Start 2P", monospace';
      g.fillStyle = '#e9e4d8';
      g.textBaseline = 'top';
      g.fillText('INSERT COIN', 84, 40);
      model.posterTex.needsUpdate = true;
    },
  },
};
