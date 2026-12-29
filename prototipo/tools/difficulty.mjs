// Estimates how hard each level is, and how far each endless mode goes, with simulated people: node tools/difficulty.mjs [games]
// They see everything late, by a time that varies, sometimes freeze, press too early or too late, and get worse when moves come in a row.
import { createGame, step, openLane, gateAhead, LEVELS, ENDLESS } from '../src/rules.js';

const GAMES = Number(process.argv[2]) || 200, DT = 1 / 60;
let seed = 7;
const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const normal = (m, s) => m + s * Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
const PLAYERS = {
  beginner: { react: 0.42, spread: 0.12, lapse: 0.09, timing: 0.085 },
  regular: { react: 0.33, spread: 0.08, lapse: 0.04, timing: 0.055 },
  skilled: { react: 0.26, spread: 0.05, lapse: 0.012, timing: 0.035 },
};

function play(options, who, id) {
  const g = createGame({ ...options, seed: id }), plan = new Map(); let pull = null, busy = 0, before = -9;
  while ((g.phase === 'walk' || g.phase === 'chase') && g.t < 900) {
    const input = {}, gate = gateAhead(g);
    if (g.yank && pull?.yank !== g.yank) pull = { yank: g.yank, dir: 0 };
    if (g.yank && pull.dir !== g.yank.dir) Object.assign(pull, { dir: g.yank.dir, at: g.t + Math.max(0.15, normal(who.react, who.spread)) + (rnd() < who.lapse * 3 ? 9 : 0) });
    if (!g.yank && pull) { pull = null; busy = g.t + Math.max(0.1, normal(who.react * 0.6, who.spread)); }
    if (g.yank && g.t >= pull.at) input[g.yank.dir > 0 ? 'left' : 'right'] = true;
    if (gate) {
      const eta = (gate.z - g.dist) / g.speed;
      if (!plan.has(gate.id)) {
        const rushed = g.t - before < 0.95 || g.yank ? 1.7 : 1; before = g.t + Math.max(0, eta);
        plan.set(gate.id, { lapse: rnd() < who.lapse * rushed, off: normal(0, who.timing * rushed), seen: g.t + Math.max(0.08, normal(who.react * 0.5, who.spread)), side: 0.75 + 0.3 * rnd() });
      }
      const p = plan.get(gate.id);
      if (!p.lapse && g.t >= p.seen) {
        if (!g.yank && g.t >= busy && gate.lanes.includes(g.lane) && eta < p.side) { input[openLane(gate, g.lane) < g.lane ? 'left' : 'right'] = true; busy = g.t + 0.13; }
        if (gate.high && !p.done && eta < 0.25 + p.off) { input.duck = true; p.done = true; }
        if (gate.low.includes(g.lane) && !p.done && eta < 0.3 + p.off) { input.jump = true; p.done = true; }
      }
    }
    step(g, DT, input);
  }
  return g;
}

for (let level = 1; level <= LEVELS.length; level++) for (const [name, who] of Object.entries(PLAYERS)) {
  let won = 0, clean = 0, lost = 0, time = 0;
  for (let i = 1; i <= GAMES; i++) { const g = play({ level }, who, i); time += g.t; if (g.phase === 'won') { won++; lost += 6 - g.hp; if (g.hp === 6) clean++; } }
  console.log(`level ${level} ${name.padEnd(8)} wins ${Math.round((won / GAMES) * 100)}%  without a hit ${Math.round((clean / GAMES) * 100)}%  hits when winning ${(lost / Math.max(1, won)).toFixed(1)}  avg ${Math.round(time / GAMES)} s`);
}
for (const mode of Object.keys(ENDLESS)) for (const [name, who] of Object.entries(PLAYERS)) {
  const games = Array.from({ length: GAMES }, (_, i) => play({ mode }, who, i + 1)), at = (list, k) => Math.round(list.sort((a, b) => a - b)[Math.floor(k * (GAMES - 1))]);
  const far = games.map((g) => g.dist), long = games.map((g) => g.t);
  console.log(`${mode.padEnd(11)} ${name.padEnd(8)} metres ${at(far, 0.1)} / ${at(far, 0.5)} / ${at(far, 0.9)}  seconds ${at(long, 0.5)}`);
}
