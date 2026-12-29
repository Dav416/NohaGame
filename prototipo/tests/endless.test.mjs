import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, autopilot, cruise, progress, ENDLESS, LEVELS } from '../src/rules.js';

const DT = 1 / 60, MODES = Object.keys(ENDLESS);
/** Plays without ever losing until `metres`, and returns every obstacle seen. */
function run(mode, seed, metres, play = autopilot) {
  const g = createGame({ mode, seed }), rows = new Map(); let gears = 0;
  while (g.dist < metres && g.phase !== 'lost') { step(g, DT, play(g)); gears += g.events.filter((e) => e === 'gear').length; for (const r of g.rows) rows.set(r.id, r); }
  return { g, gears, rows: [...rows.values()] };
}
const obstacles = (rows, from, to) => new Set(rows.filter((r) => r.type !== 'yank' && r.z >= from && r.z < to).map((r) => r.z)).size;

test('there is a free mode and a competitive one, and neither has an end', () => {
  assert.deepEqual(MODES.sort(), ['competitive', 'free']);
  for (const mode of MODES) {
    const { g } = run(mode, 3, 6000);
    assert.equal(g.goal, Infinity); assert.equal(g.phase, 'chase'); assert.ok(g.dist >= 6000);
  }
});

test('it can always be played without a single hit, however far she gets', () => {
  for (const mode of MODES) for (let seed = 1; seed <= 40; seed++) { const { g } = run(mode, seed, 5000); assert.equal(g.hp, 6, `${mode} seed ${seed} at ${g.dist.toFixed(0)} m`); }
});

test('she never stops speeding up, and never goes past her limit', () => {
  for (const mode of MODES) {
    const g = createGame({ mode }); let last = cruise(g, 0);
    for (let z = 25; z <= 8000; z += 25) { const now = cruise(g, z); assert.ok(now > last, `${mode} at ${z}`); last = now; }
    assert.ok(last < ENDLESS[mode].top);
  }
});

test('competitive gets hard twice as fast as free, and further', () => {
  const free = createGame({ mode: 'free' }), hard = createGame({ mode: 'competitive' });
  for (const z of [100, 400, 1000, 2500]) {
    assert.ok(Math.abs(progress(hard, z) - progress(free, 2 * z)) < 1e-9, `at ${z}`);
    assert.ok(cruise(hard, z) > cruise(free, z) * 1.2, `speed at ${z}`);
    assert.ok(cruise(hard, z) - cruise(hard, 0) > (cruise(free, z) - cruise(free, 0)) * 1.8, `climb at ${z}`);
  }
  assert.ok(ENDLESS.competitive.top > ENDLESS.free.top);
});

test('obstacles come faster and faster in both modes', () => {
  for (const mode of MODES) {
    let early = 0, late = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { rows } = run(mode, seed, 3200), g = createGame({ mode });
      early += obstacles(rows, 100, 500) / (400 / cruise(g, 300)); late += obstacles(rows, 2700, 3100) / (400 / cruise(g, 2900));
    }
    assert.ok(late > early * 1.15, `${mode}: ${(early / 20).toFixed(2)} then ${(late / 20).toFixed(2)} a second`);
  }
});

test('free is the relaxed one: fewer obstacles a second, and more time to hold her', () => {
  for (const [from, to] of [[100, 700], [1500, 2100]]) {
    const rate = Object.fromEntries(MODES.map((mode) => { let n = 0; for (let seed = 1; seed <= 20; seed++) n += obstacles(run(mode, seed, to + 100).rows, from, to); return [mode, n / 20 / ((to - from) / cruise(createGame({ mode }), (from + to) / 2))]; }));
    assert.ok(rate.competitive > rate.free * 1.35, `from ${from}: ${rate.competitive.toFixed(2)} against ${rate.free.toFixed(2)} a second`);
  }
  for (const end of [0, 1]) assert.ok(ENDLESS.free.warn[end] > ENDLESS.competitive.warn[end] * 1.3);
});

test('she shifts up again and again, twice as often in competitive', () => {
  const free = run('free', 5, 3100).gears, hard = run('competitive', 5, 3100).gears;
  assert.ok(free >= 4); assert.equal(hard, free * 2);
});

test('doing nothing loses in both modes', () => {
  for (const mode of MODES) assert.equal(run(mode, 2, 5000, () => ({})).g.phase, 'lost');
});

test('the levels are still there, and end where they did', () => {
  const g = createGame({ level: 2, seed: 4 });
  assert.equal(g.goal, LEVELS[1].goal); assert.equal(g.mode, 'levels');
  while (g.phase === 'walk' || g.phase === 'chase') step(g, DT, autopilot(g));
  assert.equal(g.phase, 'won');
});
