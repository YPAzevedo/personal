import { spyOn, test } from 'bun:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/room/core/stage.js';
import { PROTOCOLS, checkMessage } from '../src/room/core/protocols.js';
import { THINGS, LAST, WIRING } from '../src/room/room.js';
import { cartridge } from '../src/room/entities/cartridge.js';
import { Director } from '../src/room/systems/director.js';
import { buildList, readerLines } from '../src/room/content/cartridges.js';

const all = [...THINGS(), ...LAST(), cartridge({ id: 'c1' })];
const hears = (id, type) => all.find((e) => e.id === id).behaviors.some((b) => b.on && b.on[type]);

test('every wire carries a known message to something that listens for it', () => {
  for (const [type, ids] of Object.entries(WIRING)) {
    assert.ok(PROTOCOLS[type], `${type} is not in the protocols`);
    for (const id of ids) assert.ok(hears(id, type), `${id} is wired to ${type} but ignores it`);
  }
});

test('no entity listens for a shared message it is never sent', () => {
  const direct = ['target.press', 'target.hover', 'motion.follow', 'choice.made']; // sent to learned addresses
  for (const e of all)
    for (const b of e.behaviors)
      for (const type of Object.keys(b.on || {})) {
        if (PROTOCOLS[type] && !direct.includes(type))
          assert.ok((WIRING[type] || []).includes(e.id), `${e.id} expects ${type}`);
      }
});

function stageOf(behaviors, wiring = {}) {
  const clock = { now: 0, dt: 0.016 },
    stage = createStage({ wiring, clock });
  Object.entries(behaviors).forEach(([id, b]) => stage.add({ id, behaviors: [b] }, {}));
  return { clock, stage };
}

test('messages reach wired entities, replies reach the sender, delays wait', () => {
  const heard = [];
  const { clock, stage } = stageOf(
    {
      a: {
        name: 'a',
        on: {
          go: () => [{ type: 'ask' }, { type: 'late', after: 100 }],
          answer: (s, m) => void heard.push(`answer from ${m.from}`),
          late: () => void heard.push('late'),
        },
      },
      b: { name: 'b', on: { ask: (s, m) => [{ type: 'answer', to: m.from }] } },
    },
    { go: ['a'], ask: ['b'], late: ['a'] },
  );
  stage.post({ type: 'go' });
  stage.tick();
  assert.deepEqual(heard, ['answer from b']);
  clock.now = 120;
  stage.tick();
  assert.deepEqual(heard, ['answer from b', 'late']);
});

test('one failing behavior does not stop the others', () => {
  const quiet = spyOn(console, 'error').mockImplementation(() => {});
  let ran = false;
  const { stage } = stageOf({
    bad: {
      name: 'bad',
      frame() {
        throw new Error('no');
      },
    },
    good: {
      name: 'good',
      frame() {
        ran = true;
      },
    },
  });
  stage.tick();
  quiet.mockRestore();
  assert.ok(ran);
});

test('the director ignores new modes while busy, then returns to rest', () => {
  const s = Director.init(),
    on = Director.on;
  on['mode.enter'](s, { mode: 'busy' });
  assert.equal(on['mode.enter'](s, { mode: 'lamp' }), undefined);
  on['mode.rest'](s, { mode: 'play' });
  assert.equal(on['mode.leave'](s, {})[0].mode, 'play');
});

test('a message missing a field is refused', () => assert.throws(() => checkMessage({ type: 'say' }), /needs "text"/));

test('emails and web addresses become links in the text version', () => {
  const [cart] = buildList({ cartridges: [{ title: 'Contact', body: 'EMAIL: me@site.com\nWEB: site.com' }] });
  assert.deepEqual(
    readerLines(cart).map((l) => l.href),
    ['mailto:me@site.com', 'https://site.com'],
  );
});
