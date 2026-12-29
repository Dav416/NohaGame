import test from 'node:test';
import assert from 'node:assert/strict';
import { breath, passed, tune, windAt } from '../src/sound.js';

test('a foot lands once every time the stride goes past its moment', () => {
  assert.equal(passed(0.2, 0.3, 0.25), true);
  assert.equal(passed(0.3, 0.4, 0.25), false);
  assert.equal(passed(0.1, 0.25, 0.25), true);
  assert.equal(passed(0.25, 0.3, 0.25), false);
});

test('it also counts when the stride starts over in the same frame', () => {
  assert.equal(passed(0.95, 0.05, 0.0), true);
  assert.equal(passed(0.95, 0.05, 0.98), true);
  assert.equal(passed(0.95, 0.05, 0.5), false);
});

test('standing still makes no steps', () => assert.equal(passed(0.25, 0.25, 0.25), false));

test('a whole second of strides gives the same steps at any frame rate', () => {
  for (const fps of [24, 60, 144]) {
    let steps = 0, phase = 0;
    for (let i = 0; i < fps * 2; i++) { const next = (phase + 3 / fps) % 1; if (passed(phase, next, 0.4)) steps++; phase = next; }
    assert.equal(steps, 6, `${fps} fps`);
  }
});

test('the wind is silent standing, always grows with speed and has a ceiling', () => {
  assert.equal(windAt(0).level, 0);
  let last = windAt(3);
  for (let v = 4; v <= 24; v++) { const now = windAt(v); assert.ok(now.level > last.level && now.pitch > last.pitch, `at ${v}`); last = now; }
  assert.ok(windAt(500).level <= 0.5);
});

test('she pants when she runs and more when she is tired', () => {
  assert.equal(breath({ gallop: 0, tired: 0 }), 0);
  assert.ok(breath({ gallop: 1, tired: 0 }) > 0);
  assert.ok(breath({ gallop: 0, tired: 1 }) > breath({ gallop: 1, tired: 0 }));
});

test('the music always stays in its key and starts over without a seam', () => {
  const key = [0, 2, 4, 5, 7, 9, 11], loop = 128;
  for (let i = 0; i < loop; i++) {
    for (const { note } of tune(i)) assert.ok(key.includes(((note % 12) + 12) % 12), `step ${i}: ${note}`);
    assert.deepEqual(tune(i), tune(i + loop));
  }
});

test('the music leaves room: the melody rests half of the time', () => {
  const sings = (from) => Array.from({ length: 64 }, (_, i) => tune(from + i)).flat().filter((n) => n.part === 'melody').length;
  assert.ok(sings(0) > 10);
  assert.equal(sings(64), 0);
});
