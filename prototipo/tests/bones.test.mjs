import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, autopilot, TUNING, MAX_HP } from '../src/rules.js';

const DT = 1 / 60, FIRST = 700, APART = 600;
/** Plays from the start with some hearts missing, and returns every row and event. `play` gets the game. */
function run(mode, seed, metres, { hp = 2, play = autopilot } = {}) {
  const g = createGame({ mode, seed }), rows = new Map(), events = []; g.hp = hp;
  while (g.dist < metres && g.phase !== 'lost') { step(g, DT, play(g)); events.push(...g.events); for (const r of g.rows) rows.set(r.id, r); }
  return { g, events, rows: [...rows.values()], bones: [...rows.values()].filter((r) => r.type === 'bone') };
}
const count = (events, name) => events.filter((e) => e === name).length;
/** A game about to meet its first bone. */
function trial(seed) {
  const g = createGame({ mode: 'competitive', seed }); g.hp = 4; let bone;
  while (!(bone = g.rows.find((r) => r.type === 'bone')) || g.dist < bone.from - 60) { assert.ok(g.dist < 4000, 'no bone in 4 km'); step(g, DT, autopilot(g)); }
  return { g, bone };
}
const after = (g, bone, play) => { const events = []; while (g.dist < bone.z + 3 && g.phase !== 'lost') { step(g, DT, play(g)); events.push(...g.events); } return events; };

test('there are no bones in the free mode', () => {
  for (let seed = 1; seed <= 10; seed++) assert.equal(run('free', seed, 5000).bones.length, 0);
});

test('nor while no heart is missing', () => {
  for (let seed = 1; seed <= 10; seed++) assert.equal(run('competitive', seed, 4000, { hp: MAX_HP }).bones.length, 0);
});

test('in competitive they come after a good while, and far apart', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { bones } = run('competitive', seed, 4000, { hp: 1 });
    assert.ok(bones.length >= 2 && bones.length <= 6, `seed ${seed}: ${bones.length}`);
    assert.ok(bones[0].z >= FIRST, `seed ${seed}: the first at ${bones[0].z.toFixed(0)}`);
    for (let i = 1; i < bones.length; i++) assert.ok(bones[i].z - bones[i - 1].z >= APART, `seed ${seed}`);
  }
});

test('and each one makes the next rarer, so nobody lives on them', () => {
  const gaps = [0, 0, 0, 0]; for (let seed = 1; seed <= 25; seed++) { const { bones } = run('competitive', seed, 12000, { hp: 1, play: (g) => { g.hp = 1; return autopilot(g); } }); gaps.forEach((_, i) => { gaps[i] += (bones[i + 1].z - bones[i].z) / 25; }); }
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1] * 1.15, gaps.map(Math.round).join());
});

test('each waits behind a super obstacle or many in a row', () => {
  const kinds = { pile: 0, row: 0 };
  for (let seed = 1; seed <= 25; seed++) {
    const { rows, bones } = run('competitive', seed, 3000);
    for (const bone of bones) {
      const before = rows.filter((r) => r.trial && r.z >= bone.from && r.z < bone.z), gates = new Set(before.map((r) => r.z)).size;
      if (before.some((r) => r.look === 'pile')) { kinds.pile++; assert.equal(gates, 1); } else { kinds.row++; assert.ok(gates >= 6, `seed ${seed}: ${gates}`); }
      assert.ok(!rows.some((r) => r.type === 'yank' && r.z > bone.from && r.z <= bone.z), 'no pulls in the middle');
    }
  }
  assert.ok(kinds.pile >= 10 && kinds.row >= 10, JSON.stringify(kinds));
});

test('a careful player gets every one without a hit, half a heart each, never above three hearts', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { g, events, bones } = run('competitive', seed, 4000), met = bones.filter((b) => b.z < g.dist - 1).length;
    assert.equal(count(events, 'hit'), 0, `seed ${seed}`);
    assert.equal(count(events, 'bone'), met, `seed ${seed}`); assert.equal(g.hp, Math.min(MAX_HP, 2 + met));
  }
});

test('she smells it before the first obstacle', () => {
  const { g, bone } = trial(3); while (!g.events.includes('smell')) step(g, DT, autopilot(g)); assert.ok(g.dist < bone.from);
});

test('a hit on the way loses it', () => {
  let lost = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { g, bone } = trial(seed), events = after(g, bone, (s) => (s.dist < bone.from - 12 || s.dist > bone.from + 5 ? autopilot(s) : {}));
    if (!events.includes('hit')) continue;
    lost++; assert.equal(count(events, 'boneLost'), 1); assert.ok(!events.includes('bone') && bone.gone); assert.equal(g.hp, 4 - count(events, 'hit'));
  }
  assert.ok(lost >= 6, String(lost));
});

test('and it has to be caught: it is never straight ahead', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { g, bone } = trial(seed), events = after(g, bone, (s) => autopilot(s, { bones: false }));
    if (g.lane !== bone.lanes[0]) assert.ok(!events.includes('bone') && g.hp === 4, `seed ${seed}`);
  }
});

test('the super obstacle asks for a well timed jump', () => {
  const jumpAt = (eta) => {
    const g = createGame({ mode: 'competitive', seed: 1 }); while (g.phase === 'walk') step(g, DT); g.speed = 20; g.nextRowAt = Infinity; g.dist = 2000;
    g.rows = [{ id: 1, z: 2030, type: 'low', look: 'pile', lanes: [0, 1, 2], depth: (g.speed * TUNING.pile) / 2, hit: false, passed: false }]; let done = false;
    while (g.dist < 2040) { const now = !done && (2030 - g.dist) / g.speed < eta; step(g, DT, { jump: now }); done ||= now; }
    return g.hp === MAX_HP;
  };
  assert.ok(jumpAt(0.32)); assert.ok(!jumpAt(0.55), 'too early'); assert.ok(!jumpAt(0.15), 'too late');
});
