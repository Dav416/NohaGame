// Plays the same runs with the rules of the prototype and with those of the app, and compares every event: node app/tools/parity.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGame, step, autopilot, boneState } from '../../prototipo/src/rules.js';
import { drag, slide } from '../../prototipo/src/ending.js';
import { landscapeAt, piece } from '../../prototipo/src/landscapes.js';
import { createSwipes } from '../../prototipo/src/swipes.js';
import { standAt } from '../../prototipo/src/framing.js';

const out = [], n = (v, d) => v.toFixed(d);
for (const mode of ['free', 'competitive']) for (let s = 1; s <= 40; s++) {
  const g = createGame({ mode, seed: s * 37 }); let luck = s;
  for (let i = 0; i < 60 * 240; i++) {
    luck = (luck * 48271) % 2147483647;
    step(g, i % 7 ? 1 / 60 : 1 / 24, luck % 1000 < 90 ? {} : autopilot(g, { resist: luck % 5 > 0 }));
    if (g.events.length || i % 60 === 0) out.push([mode, s, i, n(g.dist, 7), n(g.x, 6), n(g.y, 6), n(g.speed, 6), g.hp, g.lane, g.rng, g.rows.length, g.events.join(), boneState(g) ?? ''].join(' '));
    if (g.phase === 'lost') { const d = drag(g.speed, g.dist, g.rows); out.push(`end ${n(d, 6)} ${n(slide(g.speed, d).stops, 6)}`); break; }
  }
}
for (let i = 0; i < 60; i++) { const p = piece('snow', i * 47); out.push(`land ${landscapeAt(i * 47)} ${n(p.from, 3)} ${n(p.to, 3)} ${n(p.light, 6)}`); }
const swipes = createSwipes(); let luck = 5;
for (let f = 0; f < 60; f++) { let x = 200, y = 400; swipes.down(f, x, y); for (let i = 0; i < 20; i++) { luck = (luck * 48271) % 2147483647; x += luck % 41 - 20; y += Math.floor(luck / 41) % 41 - 20; out.push(`swipe ${swipes.move(f, x, y) ?? ''}`); } }
out.push('stand ' + standAt([[-0.16, 0.45, -1], [0.16, 1.28, 0.2]], { right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1] }, { left: -0.9, right: 0.9, bottom: -0.2, top: 0.9 }, 50, 0.45).map((v) => n(v, 4)).join(' '));

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'noha-')), 'trace.txt');
const log = execFileSync('godot', ['--headless', '--path', app, '--script', 'res://tests/trace.gd', '--', file], { encoding: 'utf8' });
const theirs = fs.readFileSync(file, 'utf8').trimEnd().split('\n');
const close = (a, b) => a === b || (a !== '' && b !== '' && Math.abs(a - b) < 2e-5);
let bad = 0;
for (let i = 0; i < Math.max(out.length, theirs.length); i++) {
  const a = (out[i] ?? '').trimEnd().split(' '), b = (theirs[i] ?? '').trimEnd().split(' ');
  if (a.length !== b.length || a.some((v, k) => !close(v, b[k]))) { if (bad++ < 5) console.log(`line ${i}\n  js    ${out[i]}\n  godot ${theirs[i]}`); }
}
console.log(bad ? `DIFFERENT: ${bad} of ${out.length} lines` : `SAME: ${out.length} lines`); if (/ERROR/.test(log)) console.log(log);
process.exit(bad ? 1 : 0);
