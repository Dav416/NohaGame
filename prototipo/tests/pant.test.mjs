import test from 'node:test';
import assert from 'node:assert/strict';
import { PANTS, cuts, pantWave } from '../src/pant.js';

// The numbers come from measuring real dogs: about five breaths a second and most of the sound below 1500 Hz
const RATE = 24000;
let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wave = pantWave(RATE, random);

test('she pants as fast as a real dog', () => {
  assert.ok(PANTS > 4.6 && PANTS < 6, String(PANTS));
  assert.equal(cuts.length % 2, 1); // breaths out and in come in pairs, plus the end
  assert.ok(Math.abs((cuts.length - 1) / 2 / (wave.length / RATE) - PANTS) < 0.01);
});

test('her breath is round and low, like a real one', () => {
  let low = 0, rest = 0, last = 0; const k = 1 - Math.exp(-2 * Math.PI * 1500 / RATE);
  for (const v of wave) { last += k * (v - last); low += last * last; rest += (v - last) ** 2; }
  assert.ok(low > rest * 2, `${low} against ${rest}`);
});

test('it is loud in every breath and quiet between them', () => {
  const power = (at) => { let s = 0; for (let i = -240; i < 240; i++) s += wave[(Math.round(at * RATE) + i + wave.length) % wave.length] ** 2; return Math.sqrt(s / 480); };
  const middle = cuts.slice(1).map((c, i) => power((c + cuts[i]) / 2)), edge = cuts.slice(1).map(power), mean = (a) => a.reduce((x, y) => x + y) / a.length;
  assert.ok(mean(middle) > mean(edge) * 1.8, `${mean(middle)} against ${mean(edge)}`);
});

test('it goes around without a click and never clips', () => {
  let step = 0; for (let i = 1; i < wave.length; i++) step = Math.max(step, Math.abs(wave[i] - wave[i - 1]));
  assert.ok(Math.abs(wave[0] - wave.at(-1)) <= step); assert.ok(wave.every((v) => Math.abs(v) <= 1));
});
