import test from 'node:test';
import assert from 'node:assert/strict';
import { PANEL, drag, ending, slide } from '../src/ending.js';
import { autopilot, createGame, step } from '../src/rules.js';

const SPEEDS = [4, 9.5, 14, 20, 29.5];
/** Metres and seconds until they stop. */
function run(speed, metres) { const { speedAt } = slide(speed, metres); let d = 0, t = 0; while (speedAt(t) > 0) { d += speedAt(t) * 0.001; t += 0.001; } return { d, t }; }

test('she drags him some metres, slowly enough to be seen, and then stops', () => {
  for (const speed of SPEEDS) {
    const metres = drag(speed, 100, []), { d, t } = run(speed, metres), { stops } = slide(speed, metres);
    assert.equal(metres, 6); assert.ok(d > metres && Math.abs(t - stops) < 0.01, `${speed}: ${d} ${t} ${stops}`); assert.ok(metres / Math.min(speed, 6) >= 1);
  }
});

test('they never stop on an obstacle when there is a gap', () => {
  for (const speed of SPEEDS) for (let at = 0; at < 40; at += 0.5) {
    const metres = drag(speed, 100, [{ z: 100 + at }]), left = at - run(speed, metres).d;
    assert.ok(metres >= 3 && metres <= 14); assert.ok(left <= -2.35 || left >= 3.55, `${speed} ${at}: ${left}`);
  }
});

test('without a gap it still ends', () => { const d = drag(12, 0, Array.from({ length: 60 }, (_, i) => ({ z: i }))); assert.ok(d >= 3 && d <= 14); });

test('in real runs of both modes there is nearly always room', () => {
  for (const mode of ['free', 'competitive']) {
    let tight = 0; const n = 300;
    for (let k = 0; k < n; k++) {
      const g = createGame({ mode, seed: k + 1 }); for (let i = 0; i < 60 * (8 + (k % 60)); i++) { g.hp = 6; step(g, 1 / 60, autopilot(g)); }
      const at = g.dist + run(g.speed, drag(g.speed, g.dist, g.rows)).d; if (g.rows.some((r) => r.z - at > -2.3 && r.z - at < 3.5)) tight++;
    }
    assert.ok(tight / n < 0.05, `${mode}: ${tight} of ${n}`);
  }
});

test('she turns once she has stopped, and pants looking back for a while before the panel', () => {
  assert.equal(ending(-0.1).turned, 0); assert.ok(ending(-0.1).tired > 0); assert.equal(ending(0).close, false);
  const back = ending(1.1); assert.deepEqual([back.turned, back.tired, back.close, back.done], [1, 1, true, false]);
  assert.ok(PANEL - 1.1 >= 1.5); assert.ok(ending(PANEL + 0.01).done);
});

test('the panel never takes too long', () => { for (const speed of SPEEDS) { assert.ok(slide(speed, 6).stops + PANEL < 5.5); assert.ok(slide(speed, 14).stops + PANEL < 7); } });
