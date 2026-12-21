// Camera shots as data: what to look at, from which direction, and how much must fit in frame.
import { SCREEN } from '../models/tv.js';
import { LAMP, LAMP_H } from '../models/lamp-size.js';

const LAMP_TOP = LAMP_H * LAMP.s;

const SHOTS = {
  desk: () => ({ look: [0, 0.15, 0.06], from: [0, 0.34, 1], half: [0.62, 0.46] }),
  play: () => ({ look: [SCREEN.x, SCREEN.y - 0.025, SCREEN.z], from: [0, 0.05, 1], half: [0.3, 0.235] }),
  lamp: (phone) =>
    phone
      ? { look: [LAMP.x, LAMP_TOP * 0.29, LAMP.z], from: [0.26, 0.2, 1], half: [0.13, LAMP_TOP * 0.84] }
      : { look: [LAMP.x, LAMP_TOP * 0.34, LAMP.z], from: [0, 0.3, 1], half: [0.3, LAMP_TOP * 0.78] },
  ring: (phone, config) => {
    const c = ringCentre(config);
    return { look: [c[0], c[1] + 0.06, c[2] - 0.05], from: [0, 0.24, 1], half: [phone ? 0.14 : 0.34, 0.17] };
  },
};

export const ringCentre = (config) => [0.12, config.browse.height, 0.42];

export function shotFor(name, ctx) {
  const phone = ctx.camera.aspect < 1;
  if (name !== 'browse') return place(SHOTS[name](phone, ctx.config), ctx);
  // browsing sits between the desk view and a close-up of the ring
  const amount = Math.max(0, Math.min(1, ctx.config.browse.cameraMove + (phone ? 0.35 : 0)));
  const desk = place(SHOTS.desk(), ctx),
    ring = place(SHOTS.ring(phone, ctx.config), ctx);
  return { look: desk.look.lerp(ring.look, amount), pos: desk.pos.lerp(ring.pos, amount) };
}

function place({ look, from, half }, { T, camera }) {
  const f = Math.tan((camera.fov * Math.PI) / 360);
  const distance = Math.max(half[1] / f, half[0] / (f * camera.aspect)) + 0.05;
  const at = new T.Vector3(...look);
  return { look: at, pos: new T.Vector3(...from).normalize().multiplyScalar(distance).add(at) };
}
