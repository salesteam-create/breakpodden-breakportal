import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakState, fillerPrice, fillersSold, minFillerSlots, unsoldCount, unsoldValue } from '../src/lib/breaks.ts';
import type { Break } from '../src/lib/data.ts';

const base = { id: 't', number: 1, title: 't', box: 'b', image: '', boxPrice: 0, day: 0, time: '20:00', startsAt: '' };
const random = (sold: number, fillers: [string, number][], fillerSlots: number): Break => ({
  ...base, format: 'random', slotPrice: 199, spots: 18, orders: [{ order: '#1', buyer: 'a', qty: sold }], fillers, fillerSlots,
});
const pyt: Break = {
  ...base, format: 'pyt', spots: 3, teams: [['A', 399, null], ['B', 149, 'x'], ['C', 349, null]], fillers: [['f', 5]], fillerSlots: 8,
};
const flags = { override: false, fillerDone: false, teamDone: false };

test('unsold count and value', () => {
  const b = random(13, [], 20);
  assert.equal(unsoldCount(b), 5);
  assert.equal(unsoldValue(b), 5 * 199);
  assert.equal(unsoldCount(pyt), 2);
  assert.equal(unsoldValue(pyt), 748);
});

test('filler price rounds up so the fillers cover the unsold value', () => {
  assert.equal(fillerPrice(995, 20), 50);
  assert.equal(fillerPrice(748, 8), 94);
  assert.ok(fillerPrice(748, 8) * 8 >= 748);
  assert.equal(fillerPrice(500, 0), 0);
});

test('Y can not drop below the unsold count or the fillers already sold', () => {
  assert.equal(minFillerSlots(random(13, [['a', 3]], 20)), 5);
  assert.equal(minFillerSlots(random(13, [['a', 9]], 20)), 9);
});

test('status follows sales, fillers, override and finished draws', () => {
  const sold = random(18, [], 0);
  assert.equal(breakState(sold, { y: 1, ...flags }).status, 'ready');
  assert.equal(breakState(sold, { y: 1, ...flags, teamDone: true }).status, 'done');

  const short = random(13, [['a', 17]], 24);
  assert.equal(fillersSold(short), 17);
  const locked = breakState(short, { y: 24, ...flags });
  assert.equal(locked.status, 'fillers');
  assert.ok(locked.locked);
  assert.equal(breakState(short, { y: 24, ...flags, override: true }).locked, false);
  assert.equal(breakState(short, { y: 17, ...flags }).status, 'ready');
  assert.equal(breakState(short, { y: 24, ...flags, override: true, fillerDone: true }).status, 'filler-done');
  assert.equal(breakState(short, { y: 24, ...flags, fillerDone: true, teamDone: true }).status, 'done');

  // Pick your team has no team draw: the filler draw finishes it.
  assert.equal(breakState(pyt, { y: 8, ...flags }).status, 'fillers');
  assert.equal(breakState(pyt, { y: 5, ...flags }).status, 'ready');
  assert.equal(breakState(pyt, { y: 5, ...flags, fillerDone: true }).status, 'done');
});
