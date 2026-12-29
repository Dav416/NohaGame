import test from 'node:test';
import assert from 'node:assert/strict';
import { LADDER, Quality, choose } from '../src/quality.js';

/** Plays some seconds in which every frame takes `ms`, and returns the changes asked for. */
function play(q, seconds, ms) {
  const changes = [];
  for (let t = 0; t < seconds * 1000; t += ms) if (q.frame(ms)) changes.push(q.step);
  return changes;
}

test('loading picks the best picture that fits in the time of a frame', async () => {
  const times = [22, 15, 11, 9, 8, 7, 6, 5];
  assert.equal(await choose((i) => times[i], 12), 2);
  assert.equal(await choose(() => 3, 12), 0);
  assert.equal(await choose(() => 90, 12), LADDER.length - 1);
});

test('the ladder only goes down in cost', () => {
  for (let i = 1; i < LADDER.length; i++) {
    const [a, b] = [LADDER[i - 1], LADDER[i]];
    assert.ok(b.scale <= a.scale && b.detail <= a.detail && b.sharp <= a.sharp);
    assert.ok(b.scale < a.scale || b.detail < a.detail || b.sharp < a.sharp);
  }
});

test('a run at 60 frames a second never changes the picture', () => {
  assert.deepEqual(play(new Quality(1), 60, 16.7), []);
});

test('a bit slow is left alone during the run and lowered after it', () => {
  const q = new Quality(1);
  assert.deepEqual(play(q, 30, 21), []);
  assert.equal(q.rest(), true);
  assert.equal(q.step, 2);
});

test('one hiccup changes nothing, not even after the run', () => {
  const q = new Quality(1);
  play(q, 10, 16.7); q.frame(180); play(q, 1, 40); play(q, 10, 16.7);
  assert.equal(q.rest(), false);
  assert.equal(q.step, 1);
});

test('when it is really struggling it is lowered during the run', () => {
  const q = new Quality(1);
  assert.deepEqual(play(q, 4, 40), [2]);
});

test('if lowering does not help, the picture comes back and is left alone', () => {
  const q = new Quality(1);
  assert.deepEqual(play(q, 30, 33.4), [2, 1]); // a phone saving battery at 30 frames a second
  assert.equal(q.rest(), false);
  assert.equal(q.step, 1);
});

test('after a smooth run it climbs back, but never above what loading chose', () => {
  const q = new Quality(1);
  play(q, 4, 40); assert.equal(q.step, 2);
  q.rest(); play(q, 20, 16.7);
  assert.equal(q.rest(), true); assert.equal(q.step, 1);
  play(q, 20, 16.7);
  assert.equal(q.rest(), false); assert.equal(q.step, 1);
});

test('it never leaves the ladder', () => {
  const q = new Quality(LADDER.length - 1);
  assert.deepEqual(play(q, 10, 60), []);
  assert.equal(q.rest(), false);
});

test('a screen that is slower by itself does not wear the picture down run after run', () => {
  const q = new Quality(0);
  play(q, 20, 20); assert.equal(q.rest(), true); assert.equal(q.step, 1);
  play(q, 20, 20); assert.equal(q.rest(), true); assert.equal(q.step, 0);
  play(q, 20, 20); assert.equal(q.rest(), false); assert.equal(q.step, 0);
});

test('a step up that turns out slow is not tried again', () => {
  const q = new Quality(0);
  play(q, 20, 21); q.rest(); play(q, 20, 16.7); assert.equal(q.rest(), true); assert.equal(q.step, 0);
  play(q, 20, 21); q.rest(); assert.equal(q.step, 1);
  play(q, 20, 16.7); assert.equal(q.rest(), false); assert.equal(q.step, 1);
});
