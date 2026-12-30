import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, autopilot, ENDLESS, MAX_HP } from '../src/rules.js';

/** Everything on the path but the pieces of bone, which are for whoever needs them. */
function path(mode, seed, { fps = 60, play = autopilot, before = () => {} } = {}) {
  const g = createGame({ mode, seed }), rows = new Map(); let bones = 0;
  while (g.dist < 3500) { before(g); step(g, 1 / fps, play(g)); for (const r of g.rows) { if (r.type === 'bone') bones++; else rows.set(r.id, [r.id, r.z, r.type, r.look, r.lanes.join(), r.kind, r.dir, r.warn, r.depth].join(' ')); } }
  return { rows: [...rows.values()], bones };
}
/** Two players may be a little apart when the count stops. */
const same = (a, b, name) => { const n = Math.min(a.length, b.length); assert.ok(n > 80, `${name}: ${n}`); assert.deepEqual(a.slice(0, n), b.slice(0, n), name); };

test('the path is the same for everyone, whatever happens to each player', () => {
  for (const mode of Object.keys(ENDLESS)) for (let seed = 1; seed <= 12; seed++) {
    const whole = path(mode, seed), name = `${mode} seed ${seed}`; assert.equal(whole.bones, 0);
    const hurt = path(mode, seed, { before: (g) => { g.hp = 2; } }); assert.ok(hurt.bones > 0); same(whole.rows, hurt.rows, `${name}, hurt`);
    same(whole.rows, path(mode, seed, { before: (g) => { g.hp = 2; }, play: (g) => autopilot(g, { bones: false }) }).rows, `${name}, without catching any`);
    same(whole.rows, path(mode, seed, { before: (g) => { g.hp = MAX_HP - 1; }, play: () => ({}) }).rows, `${name}, crashing into everything`);
    same(whole.rows, path(mode, seed, { fps: 144 }).rows, `${name}, at 144 frames`);
  }
});

test('and another seed is another path', () => { assert.notDeepEqual(path('free', 1).rows.slice(0, 20), path('free', 2).rows.slice(0, 20)); });
