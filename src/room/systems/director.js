// The only owner of "what is the room doing": desk, browse, lamp, play, reader or busy.

export const Director = {
  name: 'Director',
  init: () => ({ mode: 'desk', rest: 'desk' }),
  on: {
    'mode.enter': (s, m) => (s.mode === 'busy' ? undefined : change(s, m.mode, m.shot)),
    'mode.leave': (s) => change(s, s.rest),
    'mode.rest': (s, m) => void (s.rest = m.mode),
    'target.miss': (s) => (s.mode === 'lamp' ? change(s, s.rest) : undefined),
    'content.changed': (s) => (s.mode === 'browse' ? change(s, s.rest) : undefined),
    'key.event'(s, m) {
      if (s.mode === 'reader') return m.down && m.key === 'Escape' ? change(s, s.rest) : undefined;
      if (['browse', 'lamp', 'play'].includes(s.mode)) return [{ type: `key.${s.mode}`, key: m.key, down: m.down }];
    },
  },
};

function change(s, mode, shot) {
  if (mode === s.mode) return;
  const was = s.mode;
  s.mode = mode;
  return [{ type: 'mode.changed', mode, was, shot: shot || (mode === 'busy' ? s.rest : null) }];
}
