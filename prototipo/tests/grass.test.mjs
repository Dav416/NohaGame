import test from 'node:test';
import assert from 'node:assert/strict';
import { FAR_SHARE, bladeEdges, evenOut, farPatch, fullUntil } from '../src/grass.js';

/** `n` blades of five points, one metre apart, 2 cm wide along x. */
const lawn = (n) => new Float32Array([...Array(n).keys()].flatMap((i) => [[-1, 0], [1, 0], [-0.75, 0.1], [0.75, 0.1], [0, 0.2]].flatMap(([q, y]) => [i + q * 0.01, y, 0])));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} is not ${b}`);

test('taking its edge away from a point leaves the middle of the blade', () => {
  const p = lawn(4), e = bladeEdges(p);
  for (let v = 0; v < 20; v++) { near(p[v * 3] - e[v * 3], Math.floor(v / 5)); near(e[v * 3 + 2], Math.floor(v / 5) / 4); }
});
test('the far lawn keeps the first blades, whole and upright, with one triangle each', () => {
  const position = lawn(10), far = farPatch({ position, blade: bladeEdges(position) });
  assert.equal(far.position.length, 10 * FAR_SHARE * 9);
  for (let b = 0; b < 5; b++) { const at = b * 9; near((far.position[at] + far.position[at + 3]) / 2, b); near(far.position[at + 6], b); near(far.position[at + 7], 0.2); near(far.position[at] - far.blade[at], b); near(far.blade[at + 2], b / 10); }
});
test('short blades grow, tall ones hardly change, and the roots stay on the ground', () => {
  const p = lawn(2); p[4 * 3 + 1] = 0.05; p[9 * 3 + 1] = 0.5; evenOut(p);
  near(p[4 * 3 + 1], 0.13 + 0.75 * 0.05); near(p[9 * 3 + 1], 0.505); near(p[1], 0); near(p[5 * 3 + 1], 0);
});
test('no blade is missing where the far version starts, even with the camera 4 m behind the walker', () => {
  for (const detailed of [8, 32]) assert.ok(fullUntil(detailed) / (detailed + 4) <= FAR_SHARE);
});
