import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, autopilot, boneState, TUNING, MAX_HP } from '../src/rules.js';

const DT = 1 / 60, FIRST = 1000, EVERY = 200, WAIT = 800, LONGER = 200;
/** Plays from the start with some hearts missing, and returns every row and event. `play` gets the game. */
function run(mode, seed, metres, { hp = 2, play = autopilot } = {}) {
  const g = createGame({ mode, seed }), rows = new Map(), events = []; g.hp = hp;
  while (g.dist < metres && g.phase !== 'lost') { step(g, DT, play(g)); for (const name of g.events) events.push({ name, at: g.dist, pieces: g.pieces, hp: g.hp }); for (const r of g.rows) rows.set(r.id, r); }
  return { g, events, rows: [...rows.values()], pieces: [...rows.values()].filter((r) => r.type === 'bone') };
}
const named = (events, name) => events.filter((e) => e.name === name);
/** A game about to meet a piece, with some already collected. */
function meet(seed, pieces) {
  const g = createGame({ mode: 'competitive', seed }); g.hp = 4; g.pieces = pieces; let bone;
  while (!(bone = g.rows.find((r) => r.type === 'bone')) || g.dist < bone.from - 60) { assert.ok(g.dist < 4000, 'no piece in 4 km'); step(g, DT, autopilot(g)); }
  return { g, bone };
}
const past = (g, metres, play) => { const events = []; while (g.dist < metres && g.phase !== 'lost') { step(g, DT, play(g)); events.push(...g.events); } return events; };
/** Leaves only a wall ahead and runs into it. */
const crash = (g) => { g.rows = [{ id: 9001, z: g.dist + 3, type: 'solid', look: 'rock', lanes: [0, 1, 2], hit: false, passed: false }]; g.nextRowAt = Infinity; g.yank = null; g.safe = 0; return past(g, g.dist + 5, () => ({})); };

test('the free mode has them too, with the same rules and a shorter last stretch', () => {
  let rows = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const { events, pieces, rows: all } = run('free', seed, 4000), got = events.filter((e) => e.name === 'piece' || e.name === 'bone');
    assert.ok(pieces[0].z >= FIRST && pieces[0].z < FIRST + 150, `seed ${seed}: the first at ${pieces[0].z.toFixed(0)}`);
    assert.deepEqual(got.slice(0, 3).map((e) => [e.name, e.pieces, e.hp]), [['piece', 1, 2], ['piece', 2, 2], ['bone', 0, 3]], `seed ${seed}`);
    assert.equal(named(events, 'hit').length, 0, `seed ${seed}`);
    const last = all.filter((r) => r.trial && r.z >= pieces[2].from && r.z < pieces[2].z); if (last.some((r) => r.look === 'pile')) continue;
    rows++; assert.equal(new Set(last.map((r) => r.z)).size, 4, `seed ${seed}`);
  }
  assert.ok(rows >= 5, String(rows));
});

test('there are none while no heart is missing', () => {
  for (const mode of ['free', 'competitive']) for (let seed = 1; seed <= 10; seed++) assert.equal(run(mode, seed, 4000, { hp: MAX_HP }).pieces.length, 0);
});

test('places start at 1000 m and come about every 200: two for the first pieces and one for the last', () => {
  let sum = 0, n = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const { pieces } = run('competitive', seed, 4000, { play: (g) => { g.hp = 2; g.pieces = 0; return autopilot(g); } });
    assert.ok(pieces[0].z >= FIRST && pieces[0].z < FIRST + 150, `seed ${seed}: the first at ${pieces[0].z.toFixed(0)}`);
    // With none collected every third place, the one of the last piece, stays empty
    for (let i = 1; i < pieces.length; i++) { const steps = i % 2 ? 1 : 2, gap = (pieces[i].z - pieces[i - 1].z) / steps; sum += gap; n++; assert.ok(gap > 130 && gap < 380, `seed ${seed}: ${gap.toFixed(0)}`); }
  }
  assert.ok(Math.abs(sum / n - EVERY) < 25, (sum / n).toFixed(0));
});

test('three pieces make a bone, which gives half a heart, and only then', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { g, events } = run('competitive', seed, 2400), got = events.filter((e) => e.name === 'piece' || e.name === 'bone');
    assert.deepEqual(got.slice(0, 3).map((e) => [e.name, e.pieces, e.hp]), [['piece', 1, 2], ['piece', 2, 2], ['bone', 0, 3]], `seed ${seed}`);
    assert.equal(g.phase, 'chase');
  }
});

test('after a bone there is a wait, longer with each one, until the next place for a first piece', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const { events, pieces } = run('competitive', seed, 7500, { play: (g) => { g.hp = 2; return autopilot(g); } }), bones = named(events, 'bone');
    assert.ok(bones.length >= 3, `seed ${seed}: ${bones.length}`);
    bones.slice(0, 3).forEach((b, i) => { const next = pieces.find((p) => p.z > b.at + 5), wait = next.z - b.at, least = WAIT + LONGER * i; assert.ok(wait >= least - TUNING.boneEarly && wait < least + 3 * EVERY, `seed ${seed}, bone ${i + 1}: ${wait.toFixed(0)}`); });
  }
});

test('the last piece waits behind a super obstacle or many in a row, the others do not', () => {
  const kinds = { pile: 0, row: 0 };
  for (let seed = 1; seed <= 30; seed++) for (const pieces of [0, 1, 2]) {
    const { g, bone } = meet(seed, pieces), before = g.rows.filter((r) => r.trial && r.z >= bone.from && r.z < bone.z), gates = new Set(before.map((r) => r.z)).size;
    if (pieces < 2) assert.equal(gates, 0, `seed ${seed}`);
    else if (before.some((r) => r.look === 'pile')) { kinds.pile++; assert.equal(gates, 1); } else { kinds.row++; assert.ok(gates >= 6, `seed ${seed}: ${gates}`); }
    assert.ok(!g.rows.some((r) => r.type === 'yank' && r.z > bone.from && r.z <= bone.z), 'no pulls in the middle');
  }
  assert.ok(kinds.pile >= 8 && kinds.row >= 8, JSON.stringify(kinds));
});

test('the first ones are a temptation: their lane closes right behind them', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { g, bone } = meet(seed, seed % 2); past(g, bone.z - 1, autopilot);
    const next = g.rows.find((r) => r.type === 'solid' && r.z > bone.z); assert.ok(next?.lanes.includes(bone.lanes[0]) && next.z - bone.z < g.speed, `seed ${seed}`);
  }
});

test('a careful player gets every piece without a hit', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { g, events, pieces } = run('competitive', seed, 6000), met = pieces.filter((b) => b.z < g.dist - 1).length;
    assert.equal(named(events, 'hit').length, 0, `seed ${seed}`);
    assert.equal(named(events, 'piece').length + named(events, 'bone').length, met, `seed ${seed}`);
  }
});

test('and each has to be caught: it is never straight ahead', () => {
  let missed = 0;
  for (let seed = 1; seed <= 12; seed++) for (const pieces of [0, 2]) {
    const { g, bone } = meet(seed, pieces); past(g, bone.z + 0.5, (s) => autopilot(s, { bones: false }));
    if (g.lane === bone.lanes[0]) continue;
    missed++; assert.ok(g.pieces === pieces && g.hp === 4, `seed ${seed}`);
  }
  assert.ok(missed >= 12, String(missed));
});

test('she smells it before the first obstacle', () => {
  const { g, bone } = meet(3, 0); while (!g.events.includes('smell')) step(g, DT, autopilot(g)); assert.ok(g.dist < bone.from);
});

test('a hit drops one piece, and nothing when there are none', () => {
  for (const [had, left, lost] of [[2, 1, 1], [1, 0, 1], [0, 0, 0]]) {
    const { g } = meet(4, had), events = crash(g);
    assert.equal(events.filter((e) => e === 'hit').length, 1); assert.equal(events.filter((e) => e === 'boneLost').length, lost); assert.equal(g.pieces, left); assert.equal(g.hp, 3);
  }
});

test('the marker shows when pieces can come, and rests after a bone', () => {
  const g = createGame({ mode: 'competitive', seed: 2 }); g.hp = 4;
  past(g, FIRST - 100, autopilot); assert.equal(boneState(g), null, 'too early');
  while (!g.rows.some((r) => r.type === 'bone' && r.z - g.dist < 20)) step(g, DT, autopilot(g));
  assert.equal(boneState(g), 'open');
  while (!g.events.includes('bone')) step(g, DT, autopilot(g));
  assert.equal(g.hp, 5); assert.equal(boneState(g), 'rest');
  past(g, g.dist + WAIT, autopilot); assert.equal(boneState(g), 'open');
  g.hp = MAX_HP; assert.equal(boneState(g), null, 'nothing to heal');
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
