// Moves the camera between named shots. It knows modes, never objects.
import { shotFor } from './shots.js';

const SHOT = { desk: 'desk', browse: 'browse', lamp: 'lamp', play: 'play' }; // other modes keep the current shot
const SWAY = { desk: 1, browse: 0.35, lamp: 0.3, play: 0.25 };

export const CameraMan = {
  name: 'CameraMan',
  init(ctx) {
    const start = shotFor('desk', ctx);
    return { shot: 'desk', steady: false, pos: start.pos, look: start.look };
  },
  on: {
    'mode.changed': (s, m) => void (s.shot = m.shot || SHOT[m.mode] || s.shot),
    'camera.shot': (s, m) => void (s.shot = m.shot),
    'camera.steady': (s, m) => void (s.steady = m.on),
  },
  frame(s, ctx) {
    const { camera, clock, motion, pointer } = ctx;
    const goal = shotFor(s.shot, ctx);
    if (!motion.still) {
      const sway = s.steady && s.shot === 'play' ? 0 : SWAY[s.shot];
      goal.pos.x += pointer.nx * 0.07 * sway * (pointer.inside ? 1 : 0) + Math.sin(clock.now / 5000) * 0.02 * sway;
      goal.pos.y += pointer.ny * 0.04 * sway * (pointer.inside ? 1 : 0);
    }
    const k = motion.reduced ? 1 : 1 - Math.exp(-clock.dt * 2.4);
    s.pos.lerp(goal.pos, k);
    s.look.lerp(goal.look, k);
    camera.position.copy(s.pos);
    camera.lookAt(s.look);
    camera.updateMatrixWorld();
  },
};
