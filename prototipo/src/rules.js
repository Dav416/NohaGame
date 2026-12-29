// Game rules only: no graphics, no DOM, no clock. Everything advances through step().

export const LANES = [-1.55, 0, 1.55];
export const MAX_HP = 6; // three hearts, two halves each

/**
 * Pairs are [start of the level, end of the level].
 * base, top: metres per second. She climbs from one to the other with every metre; gears are added on top.
 * react: seconds between groups of obstacles. link: seconds between the obstacles of one group.
 * chain: chance that a group has more than one. longest: most obstacles in a group.
 * warn: seconds to hold her once she pulls. escape: seconds left to dodge if you could not.
 */
export const LEVELS = [
  { goal: 700, base: 11.5, top: 18.5, react: [0.74, 0.52], link: [0.76, 0.64], chain: [0.6, 0.9], longest: 3, warn: [0.68, 0.54], escape: [0.74, 0.64], hard: 0.5 },
  { goal: 1200, base: 17, top: 23.5, react: [0.76, 0.42], link: [0.72, 0.57], chain: [0.6, 0.95], longest: 4, warn: [0.6, 0.47], escape: [0.67, 0.59], hard: 0.68 },
  { goal: 1500, base: 20.5, top: 26.5, react: [0.72, 0.36], link: [0.69, 0.5], chain: [0.6, 0.97], longest: 5, warn: [0.54, 0.42], escape: [0.64, 0.56], hard: 0.8 },
];

/**
 * The walks without an end. Pairs go from the first metre towards a limit that is never quite reached.
 * pace: metres to cover about two thirds of the way there. gear: metres between one shift and the next.
 * Competitive uses half of both, so it gets hard twice as fast; its limit is the end of the last level.
 */
export const ENDLESS = {
  free: { pace: 1600, gear: 600, base: 9.5, top: 20, react: [1.5, 0.85], link: [1.05, 0.76], chain: [0.2, 0.65], longest: 3, warn: [1, 0.7], escape: [1.05, 0.8], hard: 0.4 },
  competitive: { pace: 800, gear: 300, base: 12.5, top: 29.5, react: [0.74, 0.36], link: [0.76, 0.5], chain: [0.6, 0.97], longest: 5, warn: [0.68, 0.42], escape: [0.74, 0.56], hard: 0.75 },
};

export const TUNING = {
  walkSpeed: 1.4,
  walkTime: 3.4,
  spotTime: 2.5, // the animal shows up this long into the walk
  laneTime: 0.2, // seconds to slide one lane
  jumpSpeed: 6.3,
  gravity: 19,
  duckTime: 0.62,
  clearHeight: 0.5, // feet above this pass over a low obstacle
  halfDepth: 0.35,
  halfWidth: 0.9,
  safeTime: 1,
  jumpMemory: 0.16, // a jump pressed this long before landing still counts
  jumpLink: 0.72, // two jumps in a row need at least this many seconds
  throwTime: 0.1, // seconds to be thrown one lane by a pull you did not hold
  stumble: 0.36, // and then this long without control
  surge: 1.4,
  surgeTime: 1.7,
  gears: [0.25, 0.5, 0.75], // where in the level she shifts up
  gearBoost: 1, // extra m/s each gear adds, for good, on top of the steady climb
  busy: [0.4, 0.75], // chance that an obstacle arrives during a simple pull; the long ones always bring one
  hitSlow: 0.5,
  yankEvery: [2, 1], // least groups between pulls, at the start and at the end
  yankChance: [0.55, 0.7],
};

function nextRandom(g) {
  g.rng = (g.rng * 48271) % 2147483647;
  return g.rng / 2147483647;
}

/** mode: 'levels', which uses `level`, or one of ENDLESS. */
export function createGame({ mode = 'levels', level = 1, seed = 1 } = {}) {
  const spec = ENDLESS[mode] ?? LEVELS[Math.min(level, LEVELS.length) - 1];
  const g = {
    mode, level, spec, goal: spec.goal ?? Infinity, rng: (seed * 7919 + level * 104729) % 2147483647 || 1,
    phase: 'walk', t: 0, dist: 0, speed: TUNING.walkSpeed, hp: MAX_HP,
    lane: 1, x: LANES[1], y: 0, vy: 0, duck: 0, safe: 0,
    rows: [], nextRowAt: 0, sinceYank: 0, free: 1, wantJump: 0, stumble: 0, wantSide: 0, surge: 0, surgeEnd: 0, gear: 0, yank: null, events: [], nextId: 1,
  };
  g.nextRowAt = TUNING.walkSpeed * TUNING.walkTime + 22;
  return g;
}

/** How far the difficulty has come at that metre, from 0 to 1. */
export const progress = (g, z = g.dist) => (g.spec.pace ? 1 - Math.exp(-Math.max(0, z) / g.spec.pace) : Math.min(1, z / g.goal));

/** Her speed at that metre, bursts aside. */
export function cruise(g, z = g.dist) {
  const p = progress(g, z), { gear } = g.spec;
  if (gear) { // part of the climb is saved up and arrives at once with each gear
    const n = Math.floor(z / gear), from = progress(g, (n - 1) * gear), to = progress(g, n * gear);
    return g.spec.base + (g.spec.top - g.spec.base) * (0.65 * p + 0.35 * (from + (to - from) * Math.min(1, (z - n * gear) / 20)));
  }
  const shifted = TUNING.gears.reduce((sum, at) => sum + Math.min(1, Math.max(0, (p - at) / 0.03)), 0);
  return g.spec.base + (g.spec.top - g.spec.base) * p + shifted * TUNING.gearBoost;
}
const along = (g, [from, to], z) => from + (to - from) * progress(g, z);
const pick = (g, list) => list[Math.floor(nextRandom(g) * list.length)];

const put = (g, z, row) => g.rows.push({ id: g.nextId++, z, hit: false, passed: false, ...row });
/** Metres she covers in some seconds at that point of the level, bursts included. */
const metres = (g, z, seconds) => cruise(g, z) * (z < g.surgeEnd ? TUNING.surge : 1) * seconds;

/** One obstacle to jump, duck, sidestep, or sidestep and jump at once. `near`: the open lane must be one step away. */
function addGate(g, z, move, { near = false, trap = false } = {}) {
  if (move === 'jump') return put(g, z, { type: 'low', lanes: [0, 1, 2], look: 'log' });
  if (move === 'duck') return put(g, z, { type: 'high', lanes: [0, 1, 2], look: 'branch' });
  // With only a side lane open, wherever she pulls from, she pulls into trouble.
  let choices = trap ? [0, 2] : [0, 1, 2].filter((l) => l !== g.free);
  if (near) choices = choices.filter((l) => Math.abs(l - g.free) < 2);
  const free = pick(g, choices.length ? choices : [1]), look = pick(g, ['tree', 'bin', 'rock']);
  const two = move === 'both' || trap || nextRandom(g) < g.spec.hard;
  put(g, z, { type: 'solid', lanes: two ? [0, 1, 2].filter((l) => l !== free) : [g.free], look });
  if (move === 'both') put(g, z, { type: 'low', lanes: [free], look: 'bench' });
  g.free = two ? free : g.free === 1 ? pick(g, [0, 2]) : 1;
}

const jumps = (move) => move === 'jump' || move === 'both';
function pickMove(g, last) {
  const bag = { jump: 0.29, duck: 0.27, both: 0.18, side: 0.26 };
  if (last) bag[last] *= last === 'jump' ? 0.8 : 0.45; // the same thing twice is allowed, but not the rule
  let roll = nextRandom(g) * Object.values(bag).reduce((a, b) => a + b);
  for (const move in bag) if ((roll -= bag[move]) <= 0) return move;
  return 'jump';
}

/** Adds the next group: sometimes a pull first, then one obstacle or a chain of them. */
function addGroup(g) {
  let z = g.nextRowAt, trap = false;
  if (g.sinceYank >= Math.round(along(g, TUNING.yankEvery, z)) && z < g.goal - cruise(g, z) * 5 && nextRandom(g) < along(g, TUNING.yankChance, z)) {
    g.sinceYank = 0;
    const roll = nextRandom(g), kind = roll < 0.36 ? 'pull' : roll < 0.6 ? 'feint' : roll < 0.8 ? 'double' : 'surge';
    // Never the same warning twice, so it cannot be learnt by heart
    const warn = along(g, g.spec.warn, z) * (0.85 + 0.45 * nextRandom(g));
    put(g, z, { type: 'yank', kind, warn, dir: nextRandom(g) < 0.5 ? -1 : 1, lanes: [] });
    if (kind === 'surge') { g.surgeEnd = z + cruise(g, z) * TUNING.surge * (TUNING.surgeTime + 0.4); z += metres(g, z, 0.7); }
    else {
      const escape = along(g, g.spec.escape, z), wait = { pull: warn, feint: warn * 1.55, double: warn * 2 + 0.15 }[kind];
      // Now and then the obstacle arrives while she is still pulling: two things at once
      if (kind !== 'pull' || nextRandom(g) < along(g, TUNING.busy, z)) {
        const early = Math.max(0.42, warn * 0.6);
        z += metres(g, z, early); addGate(g, z, pick(g, ['jump', 'duck']));
        z += metres(g, z, Math.max(wait - early, warn * 0.4) + escape + 0.15);
      }
      else z += metres(g, z, wait + escape + (kind === 'double' ? 0.2 : 0));
      trap = true;
    }
  } else g.sinceYank++;

  let count = 1;
  while (count < g.spec.longest && nextRandom(g) < along(g, g.spec.chain, z) / count ** 0.4) count++;
  let last = null;
  for (let i = 0; i < count && z < g.goal - 6; i++) {
    const move = trap && i === 0 ? (nextRandom(g) < 0.35 ? 'both' : 'side') : pickMove(g, last ?? g.lastMove);
    if (i) z += metres(g, z, Math.max(along(g, g.spec.link, z), jumps(last) && jumps(move) ? TUNING.jumpLink : 0) * (1 + 0.12 * nextRandom(g)));
    addGate(g, z, move, { near: i > 0, trap: trap && i === 0 });
    last = move;
  }
  g.lastMove = last ?? g.lastMove;
  g.nextRowAt = z + metres(g, z, Math.max(along(g, g.spec.react, z) * (1 + 0.3 * nextRandom(g)), TUNING.jumpLink));
}

function takeHit(g) {
  g.hp -= 1;
  g.safe = TUNING.safeTime;
  g.speed *= TUNING.hitSlow;
  g.events.push('hit');
  if (g.hp <= 0) {
    g.hp = 0;
    g.phase = 'lost';
    g.events.push('lost');
  }
}

function leap(g) {
  if (g.wantJump <= 0 || g.stumble > 0 || g.y > 0 || g.vy > 0) return;
  g.wantJump = 0;
  g.vy = TUNING.jumpSpeed;
  g.duck = 0;
  g.events.push('jump');
}

function startPull(g, row, kind, t = 0) {
  const dir = pullSide(g, row.dir);
  // A feint needs room on both sides
  g.yank = { dir, t, limit: row.warn ?? along(g, g.spec.warn, g.dist), again: kind === 'double', fake: kind === 'feint' && g.lane === 1, row };
  g.events.push('pull');
}
function switchSides(g) {
  Object.assign(g.yank, { dir: -g.yank.dir, t: 0, fake: false });
  g.events.push('feint');
  if (g.lane + g.yank.dir < 0 || g.lane + g.yank.dir > 2) g.yank = null;
}
function endPull(g) {
  const { again, row } = g.yank;
  g.yank = null;
  if (again) startPull(g, { ...row, dir: -row.dir }, 'pull', -0.15);
}

function applyInput(g, input) {
  let side = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (g.stumble > 0 && !g.yank) { // off balance: the last side asked for waits until the feet are back
    if (side) g.wantSide = side;
    side = 0;
  } else if (!side) side = g.wantSide;
  if (g.stumble <= 0) g.wantSide = 0;
  if (side) {
    if (g.yank && side === -g.yank.dir) {
      if (g.yank.fake) switchSides(g);
      else { g.events.push('held'); endPull(g); }
    } else {
      const lane = Math.max(0, Math.min(2, g.lane + side));
      if (lane !== g.lane) g.events.push('lane');
      g.lane = lane;
    }
  }
  if (input.jump) g.wantJump = TUNING.jumpMemory;
  leap(g);
  if (input.duck) {
    g.wantJump = 0;
    g.duck = TUNING.duckTime;
    if (g.y > 0) g.vy = Math.min(g.vy, -9); // drop fast, then stay low
    g.events.push('duck');
  }
}

/** She runs straight at the next obstacle: that is where the smells are. At the edge of the path she can only pull inwards. */
function pullSide(g, fallback) {
  const next = g.rows.find((r) => !r.passed && r.type !== 'yank');
  const sides = [fallback, -fallback].filter((d) => g.lane + d >= 0 && g.lane + d <= 2);
  return sides.find((d) => next && next.lanes.length < 3 && next.lanes.includes(g.lane + d)) ?? sides[0];
}

function advance(g, dt) {
  g.t += dt;
  if (g.phase === 'walk') {
    if (!g.spotted && g.t >= TUNING.spotTime) { g.spotted = true; g.events.push('spotted'); }
    if (g.t >= TUNING.walkTime) { g.phase = 'chase'; g.events.push('chase'); }
  } else {
    g.surge = Math.max(0, g.surge - dt);
    if (g.dist >= (g.spec.gear ? (g.gear + 1) * g.spec.gear : TUNING.gears[g.gear] * g.goal)) { g.gear++; g.events.push('gear'); }
    const want = cruise(g) * (g.surge > 0 ? TUNING.surge : 1);
    g.speed += Math.sign(want - g.speed) * Math.min(Math.abs(want - g.speed), 14 * dt);
  }

  g.dist += g.speed * dt;
  const tx = LANES[g.lane];
  const stride = ((LANES[2] - LANES[1]) / (g.stumble > 0 ? TUNING.throwTime : TUNING.laneTime)) * dt;
  g.x += Math.sign(tx - g.x) * Math.min(Math.abs(tx - g.x), stride);

  if (g.y > 0 || g.vy > 0) {
    g.y += g.vy * dt;
    g.vy -= TUNING.gravity * dt;
    if (g.y <= 0) { g.y = 0; g.vy = 0; g.events.push('land'); leap(g); }
  }
  g.wantJump = Math.max(0, g.wantJump - dt);
  g.duck = Math.max(0, g.duck - dt);
  g.safe = Math.max(0, g.safe - dt);
  g.stumble = Math.max(0, g.stumble - dt);

  if (g.yank) {
    g.yank.t += dt;
    if (g.yank.fake && g.yank.t >= g.yank.limit * 0.5) switchSides(g);
    else if (g.yank.t >= g.yank.limit) {
      g.lane = Math.max(0, Math.min(2, g.lane + g.yank.dir));
      g.stumble = TUNING.stumble;
      g.wantSide = 0;
      g.events.push('yank');
      endPull(g);
    }
  }

  if (g.phase !== 'chase') return;
  while (g.nextRowAt < g.dist + 95 && g.nextRowAt < g.goal - 6) addGroup(g);

  for (const row of g.rows) {
    if (row.passed) continue;
    if (row.type === 'yank') {
      if (g.dist >= row.z) {
        row.passed = true;
        if (row.kind === 'surge') { g.surge = TUNING.surgeTime; g.events.push('surge'); }
        else startPull(g, row, row.kind);
      }
      continue;
    }
    if (g.dist > row.z + TUNING.halfDepth) { row.passed = true; continue; }
    if (row.hit || g.safe > 0 || g.dist < row.z - TUNING.halfDepth) continue;
    const touching = row.lanes.some((l) => Math.abs(g.x - LANES[l]) < TUNING.halfWidth);
    if (!touching) continue;
    if (row.type === 'low' && g.y > TUNING.clearHeight) continue;
    if (row.type === 'high' && g.duck > 0) continue;
    row.hit = true;
    takeHit(g);
    if (g.phase === 'lost') return;
  }
  if (g.rows.length && g.rows[0].z < g.dist - 15) g.rows.shift();

  if (g.dist >= g.goal) {
    g.dist = g.goal;
    g.phase = 'won';
    g.events.push('won');
  }
}

/** Advances the game. `events` holds what happened during this call only. */
export function step(g, dt, input = {}) {
  g.events.length = 0;
  if (g.phase !== 'walk' && g.phase !== 'chase') return g;
  if (g.phase === 'chase') applyInput(g, input);
  // Small slices, so a slow frame cannot jump over an obstacle.
  const slices = Math.max(1, Math.ceil(dt / (1 / 60) - 1e-6));
  for (let i = 0; i < slices && (g.phase === 'walk' || g.phase === 'chase'); i++) advance(g, dt / slices);
  return g;
}

/** Lane nearest to `from` that is open in a solid or single-lane row. */
export function openLane(row, from) {
  const open = [0, 1, 2].filter((l) => !row.lanes.includes(l));
  return open.sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? from;
}

/** Everything waiting at the next obstacle's distance: closed lanes, lanes with something to jump, and whether to duck. */
export function gateAhead(g, from = g.dist - TUNING.halfDepth) {
  const first = g.rows.find((r) => r.type !== 'yank' && r.z > from);
  if (!first) return null;
  const at = g.rows.filter((r) => r.z === first.z && r.type !== 'yank'), lanes = (type) => at.filter((r) => r.type === type).flatMap((r) => r.lanes);
  return { id: first.id, z: first.z, lanes: lanes('solid'), low: lanes('low'), high: lanes('high').length > 0 };
}

/** A careful player. Used by the tests and by the demo mode. */
export function autopilot(g, { resist = true } = {}) {
  if (g.phase !== 'chase') return {};
  const gate = gateAhead(g), input = {};
  const eta = gate ? (gate.z - g.dist) / g.speed : 9;
  if (g.yank) {
    if (resist) input[g.yank.dir > 0 ? 'left' : 'right'] = true;
  } else if (gate && gate.lanes.includes(g.lane) && eta < 1.1) input[openLane(gate, g.lane) < g.lane ? 'left' : 'right'] = true;
  if (gate?.high) { if (eta < 0.22 && g.duck < 0.2) input.duck = true; }
  else if (gate?.low.includes(g.lane) && eta < 0.32 && g.y === 0) input.jump = true;
  return input;
}
