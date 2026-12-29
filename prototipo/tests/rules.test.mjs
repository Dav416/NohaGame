import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, autopilot, LEVELS, LANES, MAX_HP } from '../src/rules.js';

const DT = 1 / 60;
const NONE = {};

/** Skips the calm walk and removes generated rows so a test can place its own. */
function chasing(rows = []) {
  const g = createGame({ level: 1, seed: 1 });
  while (g.phase === 'walk') step(g, DT, NONE);
  g.rows = rows.map((r) => ({ hit: false, passed: false, ...r, z: g.dist + r.z }));
  g.nextRowAt = Infinity;
  g.events.length = 0;
  return g;
}
function run(g, seconds, input = () => NONE) {
  const seen = [];
  for (let t = 0; t < seconds && (g.phase === 'chase'); t += DT) {
    step(g, DT, input(g, t));
    seen.push(...g.events);
  }
  return seen;
}
const once = (name, when) => { let done = false; return (g) => (!done && when(g) ? ((done = true), { [name]: true }) : NONE); };

test('the walk starts calm and the animal turns it into a chase', () => {
  const g = createGame({ level: 1, seed: 1 });
  assert.equal(g.phase, 'walk');
  assert.ok(g.speed < 2);
  const seen = [];
  for (let i = 0; i < 60 * 8 && g.phase === 'walk'; i++) { step(g, DT, NONE); seen.push(...g.events); }
  assert.equal(g.phase, 'chase');
  assert.ok(seen.includes('spotted'));
});

test('six half hearts, and every hit takes exactly one', () => {
  assert.equal(MAX_HP, 6);
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }]);
  const seen = run(g, 3);
  assert.equal(g.hp, 5);
  assert.equal(seen.filter((e) => e === 'hit').length, 1);
});

test('a hit gives a moment of protection', () => {
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }, { z: 12, type: 'solid', lanes: [1] }]);
  run(g, 2);
  assert.equal(g.hp, 5);
});

test('the sixth hit ends the walk', () => {
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }]);
  g.hp = 1;
  const seen = run(g, 3);
  assert.equal(g.phase, 'lost');
  assert.ok(seen.includes('lost'));
});

test('moving the leash sideways dodges a solid obstacle', () => {
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }]);
  run(g, 3, once('left', () => true));
  assert.equal(g.lane, 0);
  assert.ok(Math.abs(g.x - LANES[0]) < 0.01);
  assert.equal(g.hp, MAX_HP);
});

test('the leash cannot leave the path', () => {
  const g = chasing();
  run(g, 1, () => ({ left: true }));
  assert.equal(g.lane, 0);
});

test('jumping clears a low obstacle, standing does not', () => {
  const jump = chasing([{ z: 10, type: 'low', lanes: [0, 1, 2] }]);
  run(jump, 3, once('jump', (g) => g.rows[0].z - g.dist < g.speed * 0.3));
  assert.equal(jump.hp, MAX_HP);
  const stand = chasing([{ z: 10, type: 'low', lanes: [0, 1, 2] }]);
  run(stand, 3);
  assert.equal(stand.hp, MAX_HP - 1);
});

test('ducking clears a branch, jumping does not', () => {
  const near = (g) => g.rows[0].z - g.dist < g.speed * 0.25;
  const duck = chasing([{ z: 10, type: 'high', lanes: [0, 1, 2] }]);
  run(duck, 3, once('duck', near));
  assert.equal(duck.hp, MAX_HP);
  const jump = chasing([{ z: 10, type: 'high', lanes: [0, 1, 2] }]);
  run(jump, 3, once('jump', near));
  assert.equal(jump.hp, MAX_HP - 1);
});

test('a solid obstacle cannot be jumped', () => {
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }]);
  run(g, 3, once('jump', (s) => s.rows[0].z - s.dist < s.speed * 0.3));
  assert.equal(g.hp, MAX_HP - 1);
});

test('the dog yanks you one lane unless you pull back in time', () => {
  const free = chasing([{ z: 5, type: 'yank', dir: 1, lanes: [] }]);
  assert.ok(run(free, 3).includes('yank'));
  assert.equal(free.lane, 2);
  const held = chasing([{ z: 5, type: 'yank', dir: 1, lanes: [] }]);
  assert.ok(run(held, 3, once('left', (g) => g.yank)).includes('held'));
  assert.equal(held.lane, 1);
});

test('the dog gets tired at the goal and the level is won', () => {
  const g = chasing();
  g.dist = g.goal - 1;
  assert.ok(run(g, 2).includes('won'));
  assert.equal(g.phase, 'won');
  assert.equal(Math.floor(g.dist), g.goal);
});

test('each level is longer and faster than the one before', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].goal > LEVELS[i - 1].goal);
    assert.ok(LEVELS[i].base > LEVELS[i - 1].base);
    assert.ok(LEVELS[i].top > LEVELS[i - 1].top);
  }
});

test('she keeps speeding up from the start of the level to the end', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const g = createGame({ level, seed: 4 }), at = [];
    while (g.phase === 'walk' || g.phase === 'chase') {
      step(g, DT, autopilot(g));
      for (const r of g.rows) if (r.kind === 'surge') r.passed = true; // bursts are measured on their own
      const part = Math.floor((g.dist / g.goal) * 5);
      if (part >= 1 && part <= 4) at[part - 1] ??= g.speed;
    }
    assert.equal(at.length, 4);
    for (let i = 1; i < 4; i++) assert.ok(at[i] > at[i - 1] + 0.3, `level ${level}: ${at}`);
  }
});

test('the climb alone, without gears, gains more than a quarter of the speed', () => {
  LEVELS.forEach((l, i) => assert.ok(l.top / l.base >= 1.28, `level ${i + 1}: x${(l.top / l.base).toFixed(2)}`));
});

test('three gear changes per level, each a jump in speed you can feel', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const g = createGame({ level, seed: 4 }), jumps = [], pace = [];
    while (g.phase === 'walk' || g.phase === 'chase') {
      step(g, DT, autopilot(g));
      for (const r of g.rows) if (r.kind === 'surge') r.passed = true;
      if (g.events.includes('gear')) jumps.push(g.dist / g.goal);
      pace.push([g.dist / g.goal, g.speed]);
    }
    assert.equal(jumps.length, 3, `level ${level}`);
    const at = (p) => pace.find((e) => e[0] >= p)[1], climb = (LEVELS[level - 1].top - LEVELS[level - 1].base) * 0.06;
    for (const j of jumps) assert.ok(at(j + 0.05) - at(j - 0.01) > climb + 0.8, `level ${level} at ${j.toFixed(2)}`);
  }
});

test('speed rises with every stretch of the level; gears come on top', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const g = createGame({ level, seed: 4 }), pace = [];
    while (g.phase === 'walk' || g.phase === 'chase') { step(g, DT, autopilot(g)); g.hp = MAX_HP; for (const r of g.rows) if (r.kind === 'surge') r.passed = true; pace.push([g.dist / g.goal, g.speed]); }
    const at = (p) => pace.find((e) => e[0] >= p)[1];
    for (const [a, b] of [[0.05, 0.24], [0.30, 0.49], [0.55, 0.74], [0.80, 0.99]]) assert.ok(at(b) - at(a) > 1, `level ${level}: ${at(a).toFixed(2)} -> ${at(b).toFixed(2)}`);
    for (let p = 0.1; p < 0.99; p += 0.05) assert.ok(at(p) - at(p - 0.05) > 0.2, `level ${level} stalls at ${p.toFixed(2)}`);
  }
});

test('a level starts clearly faster than the previous one did', () => {
  assert.ok(LEVELS[0].base >= 11);
  for (let i = 1; i < LEVELS.length; i++) assert.ok(LEVELS[i].base > LEVELS[i - 1].base + 3);
});

test('the dog pulls towards the next obstacle, and holding her saves you', () => {
  const rows = () => [{ z: 5, type: 'yank', dir: 1, lanes: [] }, { z: 24, type: 'solid', lanes: [0] }];
  const free = chasing(rows());
  assert.ok(run(free, 3).includes('hit'));
  assert.equal(free.lane, 0);
  const held = chasing(rows());
  assert.ok(run(held, 3, once('right', (g) => g.yank)).includes('held'));
  assert.equal(held.hp, MAX_HP);
});

test('a jump pressed just before landing still counts', () => {
  const g = chasing();
  step(g, DT, { jump: true });
  while (!(g.vy < 0 && g.y < 0.35)) step(g, DT, NONE);
  step(g, DT, { jump: true });
  const seen = run(g, 0.25);
  assert.ok(seen.includes('land') && seen.includes('jump'));
});

test('a pull you do not hold throws you across and leaves you stumbling', () => {
  const g = chasing([{ z: 5, type: 'yank', kind: 'pull', dir: 1, warn: 0.5, lanes: [] }]);
  while (!g.events.includes('yank')) step(g, DT, NONE);
  assert.equal(g.lane, 2);
  run(g, 0.12); assert.ok(g.x > LANES[2] - 0.05, 'thrown across faster than a normal side step');
  step(g, DT, { left: true, jump: true });
  assert.equal(g.lane, 2, 'no control while stumbling');
  assert.equal(g.y, 0);
  run(g, 0.4);
  assert.equal(g.lane, 1, 'the side you asked for is taken as soon as you recover');
});

test('holding the pull leaves you in full control', () => {
  const g = chasing([{ z: 5, type: 'yank', kind: 'pull', dir: 1, warn: 0.5, lanes: [] }]);
  while (!g.yank) step(g, DT, NONE);
  step(g, DT, { left: true });
  assert.ok(g.events.includes('held'));
  step(g, DT, { left: true });
  assert.equal(g.lane, 0);
});

test('a feint switches sides, and must be held again', () => {
  const rows = () => [{ z: 5, type: 'yank', kind: 'feint', dir: 1, warn: 0.6, lanes: [] }];
  const fooled = chasing(rows());
  const seen = run(fooled, 3);
  assert.ok(seen.includes('feint') && seen.includes('yank'));
  assert.equal(fooled.lane, 0);
  const held = chasing(rows());
  assert.ok(run(held, 3, (g) => (g.yank ? (g.yank.dir > 0 ? { left: true } : { right: true }) : NONE)).includes('held'));
  assert.equal(held.lane, 1);
});

test('a double pull comes back right after the first', () => {
  const g = chasing([{ z: 5, type: 'yank', kind: 'double', dir: 1, warn: 0.6, lanes: [] }]);
  const seen = run(g, 4, (s) => (s.yank && s.yank.t > 0.2 ? (s.yank.dir > 0 ? { left: true } : { right: true }) : NONE));
  assert.equal(seen.filter((e) => e === 'pull').length, 2);
  assert.equal(seen.filter((e) => e === 'held').length, 2);
});

test('a burst makes her faster for a moment, then it passes', () => {
  const g = chasing([{ z: 20, type: 'yank', kind: 'surge', dir: 1, lanes: [] }]);
  for (let i = 0; i < 300 && !g.events.includes('surge'); i++) step(g, DT, NONE);
  assert.ok(g.events.includes('surge'));
  const before = g.speed;
  run(g, 0.8); assert.ok(g.speed > before * 1.33);
  run(g, 2.5); assert.ok(g.speed < before * 1.1);
});

/** Plays every level and records what was met: gates (everything at one distance), pulls and hits. */
function survey(level, seeds, play = autopilot) {
  const out = { gates: [], kinds: {}, pulls: 0, aimed: 0, hits: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const g = createGame({ level, seed }), met = new Map();
    while (g.phase === 'walk' || g.phase === 'chase') {
      step(g, DT, play(g));
      if (g.events.includes('hit')) out.hits++;
      for (const e of g.events) if (['pull', 'feint', 'surge'].includes(e)) out.kinds[e] = (out.kinds[e] || 0) + 1;
      if (g.events.includes('pull')) {
        const next = g.rows.find((r) => !r.passed && r.type !== 'yank');
        if (next && next.lanes.length < 3) { out.pulls++; if (next.lanes.includes(g.lane + g.yank.dir)) out.aimed++; }
      }
      for (const r of g.rows) if (r.passed && r.type !== 'yank' && !r.seen) {
        r.seen = true;
        const gate = met.get(r.z) || { t: g.t, part: r.z / g.goal, types: new Set(), wide: r.lanes.length === 3 };
        gate.types.add(r.type); met.set(r.z, gate);
      }
    }
    out.gates.push([...met.values()]);
  }
  return out;
}
const act = (gate) => (gate.types.has('low') ? 'jump' : gate.types.has('high') ? 'duck' : 'side');

test('obstacles crowd in as the level goes on', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const rate = (a, b) => { let n = 0, time = 0; for (const run of survey(level, 30).gates) { const part = run.filter((x) => x.part >= a && x.part < b); n += part.length - 1; time += part.at(-1).t - part[0].t; } return n / time; };
    const early = rate(0, 1 / 3), late = rate(2 / 3, 1);
    assert.ok(late > early * 1.15, `level ${level}: ${early.toFixed(2)} -> ${late.toFixed(2)} per second`);
  }
});

test('every level chains moves: jump-jump, jump-duck, duck-jump, and dodge plus jump at once', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const s = survey(level, 30), pairs = {}; let both = 0, sideOnly = 0, all = 0;
    for (const run of s.gates) run.forEach((gate, i) => {
      all++; if (act(gate) === 'side') sideOnly++;
      if (gate.types.has('low') && gate.types.has('solid')) both++;
      if (i && gate.t - run[i - 1].t < 1) { const k = act(run[i - 1]) + '-' + act(gate); pairs[k] = (pairs[k] || 0) + 1; }
    });
    for (const k of ['jump-jump', 'jump-duck', 'duck-jump', 'side-jump', 'jump-side']) assert.ok(pairs[k] >= 15, `level ${level}: ${k} ${pairs[k]}`);
    assert.ok(both >= 30, `level ${level}: both ${both}`);
    assert.ok(sideOnly / all < 0.4, `level ${level}: ${sideOnly}/${all} only need a side step`);
  }
});

test('pulls come in several kinds and aim at trouble', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const s = survey(level, 30);
    for (const k of ['pull', 'feint', 'surge']) assert.ok(s.kinds[k] >= 10, `level ${level}: ${k} ${s.kinds[k]}`);
    assert.ok(s.aimed / s.pulls > 0.7, `level ${level}: ${s.aimed}/${s.pulls}`);
  }
});

test('pulls you never hold can cost you, but quick feet still save most of them', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const s = survey(level, 60, (g) => autopilot(g, { resist: false })), share = s.hits / (s.kinds.pull || 1);
    assert.ok(share < 0.3, `level ${level}: ${s.hits} hits in ${s.kinds.pull} pulls`);
    if (level > 1) assert.ok(s.hits > 0, `level ${level}: letting go is free`);
  }
});

test('levels last long enough to be a challenge', () => {
  assert.deepEqual(LEVELS.map((l) => l.goal), [700, 1200, 1500]);
  LEVELS.forEach((l) => assert.ok(l.goal / ((l.base + l.top) / 2) > 35));
});

test('there is always something to do: no long empty stretches, and level 1 is busy too', () => {
  let before = 0;
  for (let level = 1; level <= LEVELS.length; level++) {
    let gates = 0, time = 0, widest = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = createGame({ level, seed }), met = new Set(); let last = null;
      while (g.phase === 'walk' || g.phase === 'chase') {
        step(g, DT, autopilot(g));
        if (g.phase !== 'chase') continue;
        time += DT; last ??= g.t;
        for (const r of g.rows) if (r.z <= g.dist && !met.has(r.z)) { met.add(r.z); if (r.type !== 'yank') gates++; widest = Math.max(widest, g.t - last); last = g.t; }
      }
    }
    assert.ok(gates / time > Math.max(0.95, before * 1.05), `level ${level}: ${(gates / time).toFixed(2)} per second`);
    assert.ok(widest < 2.3, `level ${level}: ${widest.toFixed(2)} s with nothing`);
    before = gates / time;
  }
});

test('every generated level can be finished without a single hit', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const g = createGame({ level, seed });
      for (let i = 0; i < 60 * 200 && (g.phase === 'walk' || g.phase === 'chase'); i++) step(g, DT, autopilot(g));
      assert.equal(g.phase, 'won', `level ${level} seed ${seed}`);
      assert.equal(g.hp, MAX_HP, `level ${level} seed ${seed}`);
    }
  }
});

test('doing nothing loses', () => {
  const g = createGame({ level: 1, seed: 3 });
  for (let i = 0; i < 60 * 200 && (g.phase === 'walk' || g.phase === 'chase'); i++) step(g, DT, NONE);
  assert.equal(g.phase, 'lost');
});

test('a slow frame does not skip an obstacle', () => {
  const g = chasing([{ z: 10, type: 'solid', lanes: [1] }]);
  for (let i = 0; i < 20; i++) step(g, 0.15, NONE);
  assert.equal(g.hp, MAX_HP - 1);
});
