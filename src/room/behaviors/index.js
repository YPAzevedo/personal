// Small behaviors that any entity can be composed from.
import { ease } from '../core/canvas.js';

// Builds a model once and puts it in the room. Other behaviors reach it through ctx.model.
export const Model = (build) => ({
  name: 'Model',
  init(ctx) {
    ctx.model = build(ctx);
    ctx.scene.add(ctx.model.object);
    return {};
  },
  stop(s, ctx) {
    ctx.scene.remove(ctx.model.object);
    if (ctx.model.dispose) ctx.model.dispose();
  },
});

// Travels to a pose along a chosen path, then keeps following it.
// A pose is a function returning { p, q, s?, lit? }, so what it follows may itself be moving.
export const Follower = (onPose) => ({
  name: 'Follower',
  init: () => ({ trip: null, pose: null }),
  on: {
    'motion.follow'(s, m, { model, clock }) {
      const o = model.object;
      s.pose = m.pose;
      s.trip =
        m.ms > 0 ? { ...m, p0: o.position.clone(), q0: o.quaternion.clone(), t0: clock.now + (m.delay || 0) } : null;
    },
  },
  frame(s, ctx) {
    if (!s.pose) return;
    const {
      clock,
      model: { object },
    } = ctx;
    const goal = s.pose();
    let k = 1;
    if (s.trip) {
      k = Math.max(0, Math.min(1, (clock.now - s.trip.t0) / s.trip.ms));
      travel(object, s.trip, goal, k);
      if (k >= 1) s.trip = null;
    } else {
      object.position.copy(goal.p);
      object.quaternion.copy(goal.q);
    }
    const scale = goal.s || 1;
    object.scale.setScalar(s.trip ? object.scale.x + (scale - object.scale.x) * Math.min(1, clock.dt * 8) : scale);
    if (onPose) onPose(ctx.model, s.trip ? {} : goal);
  },
});

function travel(object, trip, goal, k) {
  const e = trip.easeIn ? k * k : ease(k);
  if (trip.lift) {
    // over the rim of the box: a cubic curve that leaves and arrives from above
    const u = 1 - e,
      a = trip.p0.clone(),
      b = goal.p.clone();
    a.y += trip.lift[0];
    b.y += trip.lift[1];
    object.position
      .copy(trip.p0)
      .multiplyScalar(u * u * u)
      .addScaledVector(a, 3 * u * u * e)
      .addScaledVector(b, 3 * u * e * e)
      .addScaledVector(goal.p, e * e * e);
  } else {
    object.position.lerpVectors(trip.p0, goal.p, e);
    object.position.y += (trip.arc || 0) * Math.sin(Math.PI * e);
  }
  object.quaternion.slerpQuaternions(trip.q0, goal.q, e);
  if (trip.spin) object.rotateY(Math.sin(Math.PI * e) * trip.spin);
}
