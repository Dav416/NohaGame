import test from 'node:test';
import assert from 'node:assert/strict';
import { EVERY, ROUTE, landscapeAt, piece } from '../src/landscapes.js';

test('it starts in the autumn park, and the snow comes at 600 m', () => {
  for (const m of [-20, 0, 300, 599.9]) assert.equal(landscapeAt(m), 'autumn');
  assert.equal(landscapeAt(600), 'snow'); assert.equal(landscapeAt(1199), 'snow');
});
test('after the last landscape the first one comes back', () => {
  for (let k = 0; k < 40; k++) assert.equal(landscapeAt(k * EVERY + 1), ROUTE[k % ROUTE.length]);
});
test('every landscape holds a whole number of the 20 m that trees and ground move at once', () => assert.equal(EVERY % 20, 0));
test('the piece of snow in sight is always the right one', () => {
  for (let m = 0; m < 9000; m += 7) for (const ahead of [-9, 0, 60, 146]) {
    const { from, to } = piece('snow', m), at = Math.max(0, m + ahead);
    assert.equal(at >= from && at < to, landscapeAt(at) === 'snow', `${m} + ${ahead}`);
  }
});
test('the light is whole inside, none outside, and never jumps', () => {
  assert.equal(piece('snow', 0).light, 0); assert.equal(piece('snow', 900).light, 1); assert.equal(piece('snow', 1500).light, 0);
  for (let m = 0, before = 0; m < 5000; m++) { const { light } = piece('snow', m); assert.ok(Math.abs(light - before) < 0.02, String(m)); before = light; }
});
