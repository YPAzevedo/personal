import { expect, test } from 'bun:test';
import * as THREE from 'three';
import { shelf } from '../src/room/entities/shelf.js';

// Pausing stops what moves by itself. It must never make a swipe jump.
test('the ring glides to the next cartridge even when motion is paused', () => {
  const browse = shelf().behaviors.find((b) => b.name === 'Browse');
  const s = Object.assign(browse.init(), { open: true, list: ['c1', 'c2'], front: 1, turn: 0 });
  const ctx = { T: THREE, clock: { now: 0, dt: 0.016 }, motion: { still: true, paused: true, reduced: false } };
  browse.frame(s, ctx);
  expect(s.turn).toBeGreaterThan(0);
  expect(s.turn).toBeLessThan(0.5);
  for (let i = 0; i < 120; i++) browse.frame(s, ctx);
  expect(s.turn).toBeCloseTo(1, 2);
});
