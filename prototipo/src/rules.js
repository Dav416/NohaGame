// Game rules only: no graphics, no DOM, no clock. Everything advances through step().

export const LANES = [-1.55, 0, 1.55];
export const MAX_HP = 6; // three hearts, two halves each

/**
 * The two ways to play, both without an end. Pairs go from the first metre towards a limit that is never quite reached.
 * pace: metres to cover about two thirds of the way there. gear: metres between one shift and the next.
 * base, top: metres per second. She climbs from one towards the other with every metre, and part of it arrives at once with each gear.
 * react: seconds between groups of obstacles. link: seconds between the obstacles of one group.
 * chain: chance that a group has more than one. longest: most obstacles in a group.
 * warn: seconds to hold her once she pulls. escape: seconds left to dodge if you could not.
 * hard: chance that a solid obstacle closes two lanes.
 * bones: metres before the first piece of a bone. guard: obstacles in a row before the last piece.
 * Competitive uses half the pace and gear of free, so it gets hard twice as fast, and its limits are higher.
 */
export const ENDLESS = {
  free: { pace: 1600, gear: 600, base: 9.5, top: 20, react: [1.5, 0.85], link: [1.05, 0.76], chain: [0.2, 0.65], longest: 3, warn: [1, 0.7], escape: [1.05, 0.8], hard: 0.4, bones: 1000, guard: 4 },
  competitive: { pace: 800, gear: 300, base: 12.5, top: 29.5, react: [0.74, 0.36], link: [0.76, 0.5], chain: [0.6, 0.97], longest: 5, warn: [0.68, 0.42], escape: [0.74, 0.56], hard: 0.75, bones: 1000, guard: 6 },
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
  busy: [0.4, 0.75], // chance that an obstacle arrives during a simple pull; the long ones always bring one
  hitSlow: 0.5,
  pile: 0.24, // seconds she takes to cross a pile of logs: the jump has to be well timed
  bonePieces: 3, // pieces that make a bone
  boneEvery: 200, // metres from one place for a piece to the next
  boneWait: 800, // metres without pieces after the first bone
  boneLonger: 200, // and how many more after each one that follows
  boneEarly: 60, // places are not exactly where planned: one this close to the end of the wait already counts
  boneReach:[0.65, 0.8], // seconds from the obstacle before a piece to the piece: the first ones, and the last
  boneTrap: 0.6, // seconds from one of the first pieces to the obstacle that closes its lane
  yankEvery: [2, 1], // least groups between pulls, at the start and at the end
  yankChance: [0.55, 0.7],
};

/** Chance for the path, and only for it: nothing that depends on the player may use it, so everyone with the same seed meets the same path. */
function nextRandom(g) {
  g.rng = (g.rng * 48271) % 2147483647;
  return g.rng / 2147483647;
}

/** mode: one of ENDLESS. */
export function createGame({ mode = 'free', seed = 1 } = {}) {
  const g = {
    mode, spec: ENDLESS[mode], rng: (seed * 7919 + 104729) % 2147483647 || 1,
    phase: 'walk', t: 0, dist: 0, speed: TUNING.walkSpeed, hp: MAX_HP,
    lane: 1, x: LANES[1], y: 0, vy: 0, duck: 0, safe: 0,
    rows: [], nextRowAt: 0, sinceYank: 0, free: 1, wantJump: 0, stumble: 0, wantSide: 0, surge: 0, surgeEnd: 0, gear: 0, yank: null, nextPlace: ENDLESS[mode].bones, places: 0, boneFrom: ENDLESS[mode].bones, pieces: 0, bones: 0, events: [], nextId: 1,
  };
  g.nextRowAt = TUNING.walkSpeed * TUNING.walkTime + 22;
  return g;
}

/** How far the difficulty has come at that metre, from 0 to 1. */
export const progress = (g, z = g.dist) => 1 - Math.exp(-Math.max(0, z) / g.spec.pace);

/** Her speed at that metre, bursts aside. */
export function cruise(g, z = g.dist) {
  const { base, top, gear } = g.spec, n = Math.floor(z / gear), from = progress(g, (n - 1) * gear), to = progress(g, n * gear);
  // Part of the climb is saved up and arrives at once with each gear
  return base + (top - base) * (0.65 * progress(g, z) + 0.35 * (from + (to - from) * Math.min(1, (z - n * gear) / 20)));
}
const along = (g, [from, to], z) => from + (to - from) * progress(g, z);
const pick = (g, list) => list[Math.floor(nextRandom(g) * list.length)];

const put = (g, z, row) => g.rows.push({ id: g.nextId++, z, hit: false, passed: false, ...row });
/** Metres she covers in some seconds at that point, bursts included. */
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

/** Leaves a breath after a group that ends at z. */
function rest(g, z) { g.nextRowAt = z + metres(g, z, Math.max(along(g, g.spec.react, z) * (1 + 0.3 * nextRandom(g)), TUNING.jumpLink)); }

/**
 * A place for a piece, in a lane next to the open one. The path always has it, and plans the next here: they keep their pace even if a long group delayed this one.
 * Only the piece depends on the player: whether something is there to heal, the wait after a bone, and whether it is the last one.
 */
function addPlace(g, z, from, last) {
  g.free = pick(g, [0, 1, 2].filter((l) => Math.abs(l - g.free) === 1));
  if (g.hp < MAX_HP && z >= g.boneFrom - TUNING.boneEarly && last === (g.pieces === TUNING.bonePieces - 1)) put(g, z, { type: 'bone', look: 'bone', lanes: [g.free], from });
  else g.nextId++; // the rows that follow keep their numbers
  g.nextPlace = Math.max(g.nextPlace, z - 60) + TUNING.boneEvery;
}

/** Where the first pieces go: past an obstacle, in a lane that closes right behind it. */
function addBait(g) {
  const from = g.nextRowAt; let z = from;
  addGate(g, z, pickMove(g, g.lastMove));
  z += metres(g, z, TUNING.boneReach[0]); addPlace(g, z, from, false);
  z += metres(g, z, TUNING.boneTrap); addGate(g, z, 'side', { near: true });
  g.lastMove = 'side';
  rest(g, z);
}

/** Where the last piece goes: behind a super obstacle, or many in a row. */
function addTrial(g) {
  const from = g.nextRowAt, first = g.rows.length; let z = from, last = null;
  if (nextRandom(g) < 0.5) {
    const depth = metres(g, z, TUNING.pile) / 2;
    z += depth; put(g, z, { type: 'low', lanes: [0, 1, 2], look: 'pile', depth }); z += depth; last = 'jump';
  } else for (let i = 0; i < g.spec.guard; i++) {
    const move = pickMove(g, last ?? g.lastMove);
    if (i) z += metres(g, z, Math.max(along(g, g.spec.link, z), jumps(last) && jumps(move) ? TUNING.jumpLink : 0) * (1 + 0.12 * nextRandom(g)));
    addGate(g, z, move, { near: i > 0 }); last = move;
  }
  for (const row of g.rows.slice(first)) row.trial = true;
  g.lastMove = last;
  z += metres(g, z, TUNING.boneReach[1]); addPlace(g, z, from, true);
  rest(g, z);
}

/** What to show of the bone: nothing, 'open' while pieces can come, or 'rest' while they cannot. It opens a little before the first piece. */
export function boneState(g) {
  const open = g.dist >= g.boneFrom - TUNING.boneEarly;
  return g.hp >= MAX_HP || (!open && !g.bones) ? null : open ? 'open' : 'rest';
}

/** Adds the next group: sometimes a pull first, then one obstacle or a chain of them. */
function addGroup(g) {
  let z = g.nextRowAt, trap = false;
  if (z >= g.nextPlace && z >= g.surgeEnd) return ++g.places % TUNING.bonePieces ? addBait(g) : addTrial(g); // two baits and a trial, over and over
  if (g.sinceYank >= Math.round(along(g, TUNING.yankEvery, z)) && nextRandom(g) < along(g, TUNING.yankChance, z)) {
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
  for (let i = 0; i < count; i++) {
    const move = trap && i === 0 ? (nextRandom(g) < 0.35 ? 'both' : 'side') : pickMove(g, last ?? g.lastMove);
    if (i) z += metres(g, z, Math.max(along(g, g.spec.link, z), jumps(last) && jumps(move) ? TUNING.jumpLink : 0) * (1 + 0.12 * nextRandom(g)));
    addGate(g, z, move, { near: i > 0, trap: trap && i === 0 });
    last = move;
  }
  g.lastMove = last ?? g.lastMove;
  rest(g, z);
}

/** The last piece completes the bone: half a heart, and a wait before the next. */
function takePiece(g) {
  if (++g.pieces < TUNING.bonePieces) { g.events.push('piece'); return; }
  g.pieces = 0;
  g.hp = Math.min(MAX_HP, g.hp + 1);
  g.boneFrom = g.dist + TUNING.boneWait + TUNING.boneLonger * g.bones++;
  g.events.push('bone');
}

function takeHit(g) {
  if (g.pieces > 0) { g.pieces--; g.events.push('boneLost'); }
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

const blocks = (row) => row.type !== 'yank' && row.type !== 'bone';

/** She runs straight at the next obstacle: that is where the smells are. At the edge of the path she can only pull inwards. */
function pullSide(g, fallback) {
  const next = g.rows.find((r) => !r.passed && blocks(r));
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
    if (g.dist >= (g.gear + 1) * g.spec.gear) { g.gear++; g.events.push('gear'); }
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
  while (g.nextRowAt < g.dist + 95) addGroup(g);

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
    const depth = row.depth ?? TUNING.halfDepth, touching = row.lanes.some((l) => Math.abs(g.x - LANES[l]) < TUNING.halfWidth);
    if (row.type === 'bone' && !row.told && g.dist > row.from - g.speed * 1.4) { row.told = true; g.events.push('smell'); }
    if (g.dist > row.z + depth) { row.passed = true; continue; }
    if (row.type === 'bone') {
      if (!touching || g.dist < row.z - depth) continue;
      row.passed = row.gone = true; takePiece(g); continue;
    }
    if (row.hit || g.safe > 0 || g.dist < row.z - depth) continue;
    if (!touching) continue;
    if (row.type === 'low' && g.y > TUNING.clearHeight) continue;
    if (row.type === 'high' && g.duck > 0) continue;
    row.hit = true;
    takeHit(g);
    if (g.phase === 'lost') return;
  }
  if (g.rows.length && g.rows[0].z < g.dist - 15) g.rows.shift();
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
  const first = g.rows.find((r) => blocks(r) && r.z > from);
  if (!first) return null;
  const at = g.rows.filter((r) => r.z === first.z && blocks(r)), lanes = (type) => at.filter((r) => r.type === type).flatMap((r) => r.lanes);
  return { id: first.id, z: first.z, lanes: lanes('solid'), low: lanes('low'), high: lanes('high').length > 0 };
}

/** The piece of bone to go for, once nothing stands before it. */
export function boneAhead(g) {
  const bone = g.rows.find((r) => r.type === 'bone' && !r.passed);
  return bone && !g.rows.some((r) => !r.passed && blocks(r) && r.z < bone.z) ? bone : null;
}

/** A careful player. Used by the tests and by the demo mode. */
export function autopilot(g, { resist = true, bones = true } = {}) {
  if (g.phase !== 'chase') return {};
  const gate = gateAhead(g), bone = bones && boneAhead(g), input = {};
  const eta = gate ? (gate.z - g.dist) / g.speed : 9;
  if (g.yank) {
    if (resist) input[g.yank.dir > 0 ? 'left' : 'right'] = true;
  } else if (bone) {
    if (g.lane !== bone.lanes[0]) input[bone.lanes[0] < g.lane ? 'left' : 'right'] = true;
  } else if (gate && gate.lanes.includes(g.lane) && eta < 1.1) input[openLane(gate, g.lane) < g.lane ? 'left' : 'right'] = true;
  if (gate?.high) { if (eta < 0.22 && g.duck < 0.2) input.duck = true; }
  else if (gate?.low.includes(g.lane) && eta < 0.32 && g.y === 0) input.jump = true;
  return input;
}
