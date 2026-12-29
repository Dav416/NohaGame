import test from 'node:test';
import assert from 'node:assert/strict';
import { Records } from '../src/records.js';

test('each endless mode keeps its own record', () => {
  const r = new Records();
  assert.equal(r.best('free'), 0);
  assert.equal(r.beat('free', 320.9), true); assert.equal(r.best('free'), 320); assert.equal(r.best('competitive'), 0);
});

test('only going further counts', () => {
  const r = new Records(); r.beat('competitive', 500);
  assert.equal(r.beat('competitive', 500.7), false); assert.equal(r.beat('competitive', 120), false); assert.equal(r.best('competitive'), 500);
});

test('an unknown mode keeps no record', () => {
  const r = new Records(); assert.equal(r.beat('other', 700), false); assert.equal(r.best('other'), 0);
});

test('it is remembered, and strange saved data is ignored', () => {
  const r = new Records(); r.beat('free', 900);
  assert.equal(new Records(r.save()).best('free'), 900);
  for (const saved of [null, '', '{', 'null', '[]', '{"free":"far"}', '{"free":-5}', '{"free":null}']) assert.equal(new Records(saved).best('free'), 0, String(saved));
});
