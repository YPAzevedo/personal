// The only module that talks to the page: gathers what others report into one plain view object.

export const Overlay = {
  name: 'Overlay',
  init: () => ({ view: {} }),
  on: {
    'view.patch': (s, m, ctx) => patch(s, m.patch, ctx),
    'mode.changed': (s, m, ctx) => patch(s, { mode: m.mode }, ctx),
    'motion.changed': (s, m, ctx) => patch(s, { paused: m.paused }, ctx),
    say: (s, m, ctx) => patch(s, { say: m.text }, ctx),
  },
};

function patch(s, changes, ctx) {
  s.view = { ...s.view, ...changes };
  ctx.publish(s.view);
}

// The visitor's motion preference: the system setting, plus the MOTION switch on the console.
export const Preferences = {
  name: 'Preferences',
  start: (s, ctx) => [{ type: 'motion.changed', paused: ctx.motion.paused }],
  on: {
    'motion.toggle'(s, m, { motion }) {
      motion.setPaused(!motion.paused);
      return [
        { type: 'motion.changed', paused: motion.paused },
        { type: 'say', text: motion.paused ? 'Motion paused' : 'Motion playing' },
      ];
    },
  },
};
