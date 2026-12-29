import test from 'node:test';
import assert from 'node:assert/strict';
import { createSwipes } from '../src/swipes.js';

/** Moves a finger in steps, as a real screen reports it, and returns every action it caused. */
function drag(swipes, id, points, stepSize = 8) {
  const actions = [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / stepSize);
    for (let k = 1; k <= n; k++) { const a = swipes.move(id, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n); if (a) actions.push(a); }
  }
  return actions;
}
const swipe = (...points) => { const s = createSwipes(); s.down(1, ...points[0]); return drag(s, 1, points); };

test('each direction gives its action before the finger lifts', () => {
  assert.deepEqual(swipe([100, 100], [140, 100]), ['right']);
  assert.deepEqual(swipe([100, 100], [60, 100]), ['left']);
  assert.deepEqual(swipe([100, 100], [100, 60]), ['jump']);
  assert.deepEqual(swipe([100, 100], [100, 140]), ['duck']);
});

test('a tap or a small tremble does nothing', () => {
  assert.deepEqual(swipe([100, 100], [115, 108], [100, 100]), []);
});

test('one long swipe moves a single lane', () => {
  assert.deepEqual(swipe([20, 100], [380, 100]), ['right']);
});

test('a long swipe that drifts a little does not add a second action', () => {
  assert.deepEqual(swipe([20, 200], [380, 120]), ['right']);
});

test('turning without lifting the finger chains another action', () => {
  assert.deepEqual(swipe([100, 300], [180, 300], [180, 220]), ['right', 'jump']);
  assert.deepEqual(swipe([100, 300], [180, 300], [100, 300]), ['right', 'left']);
});

test('a small movement back at the end of a swipe is not a new action', () => {
  assert.deepEqual(swipe([100, 300], [180, 300], [155, 300]), ['right']);
});

test('lifting one thumb does not cancel the swipe of the other', () => {
  const s = createSwipes();
  s.down(1, 60, 300); s.down(2, 300, 300);
  assert.deepEqual(drag(s, 1, [[60, 300], [75, 300]]), []);
  s.up(2);
  assert.deepEqual(drag(s, 1, [[75, 300], [100, 300]]), ['right']);
});

test('two thumbs work at the same time', () => {
  const s = createSwipes();
  s.down(1, 60, 300); s.down(2, 300, 300);
  assert.deepEqual(drag(s, 1, [[60, 300], [100, 300]]), ['right']);
  assert.deepEqual(drag(s, 2, [[300, 300], [300, 260]]), ['jump']);
});

test('a finger that is not down, was lifted or was cleared does nothing', () => {
  const s = createSwipes();
  assert.equal(s.move(1, 500, 0), null);
  s.down(1, 0, 0); s.up(1);
  assert.equal(s.move(1, 500, 0), null);
  s.down(1, 0, 0); s.clear();
  assert.equal(s.move(1, 500, 0), null);
});
