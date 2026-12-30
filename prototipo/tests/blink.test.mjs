import test from 'node:test';
import assert from 'node:assert/strict';
import { blink } from '../src/blink.js';
import { TUNING } from '../src/rules.js';

const second = (calm) => Array.from({ length: 201 }, (_, i) => blink(TUNING.safeTime * (1 - i / 200), calm));

test('three soft blinks while nothing can hurt him, starting and ending dark', () => {
  const v = second(), peaks = v.filter((x, i) => x > 0.9 && x > v[i - 1] && x >= v[i + 1]).length;
  assert.equal(peaks, 3); assert.ok(v[0] < 0.01 && v[200] === 0);
  assert.ok(peaks / TUNING.safeTime <= 3, 'more than three a second can harm people sensitive to light');
  for (let i = 1; i < 201; i++) assert.ok(Math.abs(v[i] - v[i - 1]) < 0.06, 'no sudden change');
});

test('with less motion it is a steady glow', () => { const v = second(true); assert.equal(new Set(v.slice(0, 200)).size, 1); assert.ok(v[0] > 0.3); assert.equal(v[200], 0); });
