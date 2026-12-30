import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, Quality, choose, drawingTime, recommend } from '../src/quality.js';

const STEPS = 8;
/** Plays some seconds in which every frame takes `ms`, and returns the changes asked for. */
function play(q, seconds, ms) {
  const changes = [];
  for (let t = 0; t < seconds * 1000; t += ms) if (q.frame(ms)) changes.push(q.step);
  return changes;
}

test('loading picks the best picture that fits in the time of a frame', async () => {
  const steps = [22, 15, 11, 9, 8];
  assert.equal(await choose(steps, (ms) => ms, 12), 2);
  assert.equal(await choose(steps, () => 3, 12), 0);
  assert.equal(await choose(steps, () => 90, 12), steps.length - 1);
});

test('the first time it recommends the best level that the device can keep', async () => {
  const at = (ms) => async (step) => ms[Object.keys(PRESETS).find((name) => PRESETS[name].includes(step))];
  assert.equal(await recommend(at({ low: 1, medium: 2, high: 3 }), 10), 'high');
  assert.equal(await recommend(at({ low: 1, medium: 2, high: 30 }), 10), 'medium');
  assert.equal(await recommend(at({ low: 1, medium: 20, high: 30 }), 10), 'low');
  assert.equal(await recommend(at({ low: 50, medium: 60, high: 70 }), 10), 'low');
});

test('medium is recommended up to its own limit, a bit over the one that high has to meet', async () => {
  const at = (medium, high) => async (step) => (PRESETS.high.includes(step) ? high : medium);
  assert.equal(await recommend(at(15, 40), 14, 16.7), 'medium');
  assert.equal(await recommend(at(17, 40), 14, 16.7), 'low');
  assert.equal(await recommend(at(12, 15), 14, 16.7), 'medium');
});

test('what waiting for the graphics chip takes is not counted as drawing', async () => {
  for (const waiting of [0, 5, 40]) for (const ms of [2, 9, 14, 40]) {
    let now = 0, batch = 0; const pause = () => (++batch === 2 ? 300 : 0); // the device stops for a moment once
    const got = await drawingTime(() => { now += ms; }, () => { now += waiting + pause(); }, 150, () => now);
    assert.ok(Math.abs(got - ms) < 0.01, `${ms} ms, waiting ${waiting}: ${got}`);
    assert.ok(now <= 300 + Math.max(150, 0) + 3 * (8 * ms + 2 * waiting), `took ${now} ms`);
  }
});

test('inside a level every step costs less than the one before', () => {
  for (const steps of Object.values(PRESETS)) for (let i = 1; i < steps.length; i++) {
    const [a, b] = [steps[i - 1], steps[i]];
    assert.ok(b.scale <= a.scale && b.detail <= a.detail && b.sharp <= a.sharp);
    assert.ok(b.scale < a.scale || b.detail < a.detail || b.sharp < a.sharp);
  }
});

test('high is always rich, medium keeps the characters whole and only low is light', () => {
  const looks = (name) => [...new Set(PRESETS[name].map((s) => s.look))];
  assert.deepEqual([looks('high'), looks('medium'), looks('low')], [['rich'], ['normal'], ['light']]);
  for (const { sharp } of [...PRESETS.high, ...PRESETS.medium]) assert.equal(sharp, 1);
  for (const { scale, detail } of PRESETS.high) { assert.ok(scale >= 0.85); assert.ok(detail >= PRESETS.medium[0].detail); }
});

test('a run at 60 frames a second never changes the picture', () => {
  assert.deepEqual(play(new Quality(1, STEPS), 60, 16.7), []);
});

test('a bit slow is left alone during the run and lowered after it', () => {
  const q = new Quality(1, STEPS);
  assert.deepEqual(play(q, 30, 21), []);
  assert.equal(q.rest(), true);
  assert.equal(q.step, 2);
});

test('one hiccup changes nothing, not even after the run', () => {
  const q = new Quality(1, STEPS);
  play(q, 10, 16.7); q.frame(180); play(q, 1, 40); play(q, 10, 16.7);
  assert.equal(q.rest(), false);
  assert.equal(q.step, 1);
});

test('when it is really struggling it is lowered during the run', () => {
  const q = new Quality(1, STEPS);
  assert.deepEqual(play(q, 4, 40), [2]);
});

test('if lowering does not help, the picture comes back and is left alone', () => {
  const q = new Quality(1, STEPS);
  assert.deepEqual(play(q, 30, 33.4), [2, 1]); // a phone saving battery at 30 frames a second
  assert.equal(q.rest(), false);
  assert.equal(q.step, 1);
});

test('after a smooth run it climbs back, but never above what loading chose', () => {
  const q = new Quality(1, STEPS);
  play(q, 4, 40); assert.equal(q.step, 2);
  q.rest(); play(q, 20, 16.7);
  assert.equal(q.rest(), true); assert.equal(q.step, 1);
  play(q, 20, 16.7);
  assert.equal(q.rest(), false); assert.equal(q.step, 1);
});

test('it never leaves the ladder', () => {
  const q = new Quality(STEPS - 1, STEPS);
  assert.deepEqual(play(q, 10, 60), []);
  assert.equal(q.rest(), false);
});

test('a screen that is slower by itself does not wear the picture down run after run', () => {
  const q = new Quality(0, STEPS);
  play(q, 20, 20); assert.equal(q.rest(), true); assert.equal(q.step, 1);
  play(q, 20, 20); assert.equal(q.rest(), true); assert.equal(q.step, 0);
  play(q, 20, 20); assert.equal(q.rest(), false); assert.equal(q.step, 0);
});

test('a step up that turns out slow is not tried again', () => {
  const q = new Quality(0, STEPS);
  play(q, 20, 21); q.rest(); play(q, 20, 16.7); assert.equal(q.rest(), true); assert.equal(q.step, 0);
  play(q, 20, 21); q.rest(); assert.equal(q.step, 1);
  play(q, 20, 16.7); assert.equal(q.rest(), false); assert.equal(q.step, 1);
});
