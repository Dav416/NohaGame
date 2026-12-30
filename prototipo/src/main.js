import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { makeMaterials } from './materials.js';
import { World } from './world.js';
import { Stage, toActors, versionsOf } from './stage.js';
import { Noha, damp } from './noha.js';
import { Gnome } from './gnome.js';
import { createSwipes } from './swipes.js';
import { Records } from './records.js';
import { standAt } from './framing.js';
import { blink } from './blink.js';
import { drag, ending, slide } from './ending.js';
import { Sound } from './sound.js';
import { createVolumes, ICON } from './settings.js';
import { PRESETS, Quality, choose, drawingTime, recommend } from './quality.js';
import { createGame, step, autopilot, openLane, gateAhead, boneState, LANES, TUNING } from './rules.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const demo = query.has('demo'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAD = 2.3; // metres between the walker and the dog

/** Integrated graphics cannot afford smoothed edges over the whole screen, and it has to be decided before the canvas exists. */
const strong = (() => {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /NVIDIA|GeForce|Radeon RX|Apple M/i.test(name);
})();
// Opaque canvas: three.js always asks for a transparent one, and then the browser blends the whole screen with the page every frame.
const context = $('view').getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: query.has('aa') ? query.get('aa') === '1' : strong, powerPreference: 'high-performance', preserveDrawingBuffer: query.has('at') });
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), context });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 5000);

let stage, mat, world, noha, gnome, game, mode = 'menu', runs = 0;
let dogX = 0, dogDX = 0, endT = 0, fall = null, shake = 0, lastX = 0, clock = 0, stepSide = 0, press = {};
const jumped = new Set(), camAt = new THREE.Vector3(), camTo = new THREE.Vector3();

// ---------- quality: chosen while loading, see quality.js. The characters use every pixel of the screen until the last steps
const BUDGET = 10, ENOUGH = 16.7; // ms to draw a frame: 60 a second need 16.7, but a run adds obstacles, and phones slow down when they get hot. Medium is worth it even without that margin
const fixed = query.has('fixed') || query.has('at'); // for tests: the picture never adapts
let quality = null, sharp = 1;
function resize() { barWidth = $('bar').clientWidth; stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2) * sharp); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
let preset = PRESETS[query.get('quality')] ? query.get('quality') : null, look = 'normal', measuring = false, versions = [];
/** The simpler characters are only for the run: in the menu and after a fall the camera comes close. */
function dress() { const near = (mode === 'menu' || game?.phase === 'lost') && !measuring, version = near ? 'full' : { light: 'light', normal: 'matte', rich: 'run' }[look]; for (const change of versions) change(version); }
function apply(s) { world.quality(s.detail, s.look === 'rich'); world.scenery(game.dist); look = s.look; stage.look(s.look); dress(); stage.scale = s.scale; if (s.sharp === sharp) stage.setScale(s.scale); else { sharp = s.sharp; resize(); } }
/** Draws the view of a run for a moment and returns what a frame takes. */
async function cost(ms) {
  await new Promise(requestAnimationFrame);
  const pixel = new Uint8Array(4); return drawingTime(() => stage.render(camera), () => context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel), ms);
}
/** Finds the best step of the chosen level, or first the best level when nobody has chosen one. */
async function calibrate() {
  measuring = true; $('quality').disabled = $('go').disabled = $('defaults').disabled = true;
  const { fov } = camera, moved = mode === 'menu';
  if (moved) { camera.fov = camera.aspect < 1 ? 78 : 60; camera.updateProjectionMatrix(); camera.position.set(0.2, 2, 3); camera.lookAt(0, 0.85, -3.4); camera.updateMatrixWorld(); stage.speed = 0.03; }
  const draw = (ms) => async (s) => { const fresh = stage.style !== s.look; apply(s); if (fresh) await cost(0); const took = await cost(ms); if (query.has('log')) console.log(`COST ${s.look} ${s.scale} ${took.toFixed(1)} ms`); return took; }; // a new look is prepared before timing it
  await cost(250); // graphics cards idle slowly: wake it up first
  preset ??= await recommend(draw(150), BUDGET, ENOUGH);
  const step = await choose(PRESETS[preset], draw(150), BUDGET);
  if (moved) { camera.fov = fov; camera.updateProjectionMatrix(); snap = true; }
  quality = new Quality(step, PRESETS[preset].length); measuring = false; apply(PRESETS[preset][step]);
  $('quality').disabled = $('go').disabled = $('defaults').disabled = false; $('quality').querySelector(`[value=${preset}]`).checked = true;
}
// ---------- sound
const sound = new Sound(), MUTED = 'noha-muted';
try { sound.on = localStorage.getItem(MUTED) !== '1'; } catch { /* storage may be blocked: it starts with sound */ }
$('sound').checked = sound.on;
/** The music of the menu. Most browsers keep it silent until the first tap or key, so it is asked for again with each one. */
const TOUCHES = ['pointerup', 'click', 'keydown'];
function wake(e) {
  if (e?.target.closest?.('#tune')) return; // that button decides by itself
  if (sound.ctx?.state !== 'running' && mode === 'menu') { sound.start(); listen(); } if (mode !== 'menu' || sound.ctx?.state === 'running') for (const e of TOUCHES) removeEventListener(e, wake);
}
/** The speaker of the menu turns off the music there, and only there. */
const QUIET = 'noha-menu-quiet';
let humming = true; try { humming = localStorage.getItem(QUIET) !== '1'; } catch { /* storage may be blocked: it starts with music */ }
function hum(on) { humming = on; try { on ? localStorage.removeItem(QUIET) : localStorage.setItem(QUIET, '1'); } catch { /* it lasts until the page is closed */ } }
const heard = () => humming && sound.on && sound.ctx?.state === 'running' && sound.volumes.music > 0;
$('tune').innerHTML = ICON;
$('tune').onclick = () => { if (heard()) hum(false); else { hum(true); setSound(true); volumes.unmute('music'); sound.start(); } };
function tuneIn() {
  sound.sing(mode !== 'menu' || humming || $('settings').open); // the settings need it for their sample
  const b = $('tune'), hidden = mode !== 'menu' || !window.noha, off = String(!heard()); if (b.hidden !== hidden) b.hidden = hidden; if (b.getAttribute('aria-pressed') !== off) b.setAttribute('aria-pressed', off);
}
function setSound(on) { sound.toggle(on); $('sound').checked = on; try { on ? localStorage.removeItem(MUTED) : localStorage.setItem(MUTED, '1'); } catch { /* it lasts until the page is closed */ } }
$('sound').onchange = (e) => setSound(e.target.checked);
/** Silence with another tab in front, before starting and in the pause, but not while the settings play their samples. */
function listen() { sound.pause(document.hidden || (!$('settings').open && mode === 'pause')); }

// ---------- settings
const volumes = createVolumes($('volumes'), sound);
$('config').onclick = () => { $('settings').showModal(); $('settings').scrollTop = 0; sound.start(); sound.rehearse(true); };
$('close').onclick = () => $('settings').close();
$('settings').onclose = () => { sound.rehearse(false); listen(); };
$('defaults').onclick = async () => {
  volumes.reset(); setSound(true); hum(true); if (fixed) return;
  try { localStorage.removeItem(SAVED); } catch { /* there was nothing saved */ }
  preset = null; await calibrate(); $('defaults').focus({ preventScroll: true });
};

// ---------- how to play: it opens by itself the first time
const LEARNT = 'noha-guide';
$('help').onclick = () => { $('guide').showModal(); $('guide').scrollTop = 0; };
$('ready').onclick = () => $('guide').close();
$('guide').onclose = () => remember(LEARNT, '1');

const SAVED = 'noha-quality';
try { if (!preset && PRESETS[localStorage.getItem(SAVED)]) preset = localStorage.getItem(SAVED); } catch { /* storage may be blocked: it is measured again */ }
$('quality').onchange = async (e) => {
  preset = e.target.value; try { localStorage.setItem(SAVED, preset); } catch { /* it lasts until the page is closed */ }
  await calibrate(); e.target.focus({ preventScroll: true });
};
function tune(ms) {
  if (!quality || mode !== 'play' || document.hidden) return;
  const before = quality.seconds; if (quality.frame(ms) && !fixed) apply(PRESETS[preset][quality.step]);
  if (quality.seconds === before) return;
  $('fps').textContent = `${Math.round(1000 / quality.average)} fps · ${stage.triangles.toLocaleString('es')} tri · paisaje ${Math.round(stage.scale * 100)}% · ${fixed ? 'fija' : { low: 'baja', medium: 'media', high: 'alta' }[preset]}`;
  if (query.has('log')) console.log('FPS ' + $('fps').textContent + ' ' + mode + ' ' + Math.floor(game.dist));
}

// ---------- modes and records
const KINDS = { free: ['Modo libre', 'Sin final y más tranquilo. Se complica poco a poco.'], competitive: ['Modo competitivo', 'Sin final. Se acelera el doble de rápido.'] };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* it lasts until the page is closed */ } }, recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const records = new Records(recall('noha-records'));
let kind = [query.get('mode'), demo || query.has('at') ? 'free' : null, recall('noha-mode'), 'free'].find((k) => KINDS[k]);
let record = 0, beaten = false; // the one to beat in this run: it stays put while a new one grows
$('modes').querySelector(`[value=${kind}]`).checked = true;
$('modes').onchange = (e) => { kind = e.target.value; remember('noha-mode', kind); $('text').textContent = about(); $('go').textContent = 'Salir a pasear'; };
function about() { const best = records.best(kind); return KINDS[kind][1] + (best ? ` Tu récord: ${best} m.` : ''); }
/** The walk before the chase does not count: anyone could leave there. */
const broke = () => game.phase !== 'walk' && Math.floor(game.dist) > record;
/** Called also when pausing or leaving, so closing the page does not lose the record. */
function keep() { if (!demo && broke() && records.beat(game.mode, game.dist)) remember('noha-records', records.save()); }
const RECORD = '¡Nuevo récord!';
/** The panel after a run, with the coin and in gold when it was the furthest. */
function finish(title, text, button) {
  const metres = Math.floor(game.dist), best = broke();
  if (best) panel(RECORD, `Llegaste a ${metres} m. ${record ? `Superaste tu récord de ${record} m.` : 'Es tu primer récord.'}`, button); else panel(title, text, button);
  $('panel').className = best ? 'record' : '';
}
let party = 0; // until then nothing else is announced
function overtake() {
  if (!record || beaten || game.dist <= record) return;
  beaten = true; shake = 0.6; kick = 1; sound.cheer(); sound.bark(dogX * 0.3, 2); navigator.vibrate?.([50, 60, 120]); world.celebrate(game.speed);
  $('hud').className = 'record'; $('call').className = ''; party = clock + 2.6;
  const t = $('triumph'); t.lastChild.textContent = RECORD; t.className = ''; void t.offsetWidth; t.className = 'on';
}

// ---------- interface
function hearts() {
  const one = (f, i) => `<svg viewBox="0 0 32 30"><defs><linearGradient id="h${i}"><stop offset="${f}" stop-color="#e02a3c"/><stop offset="${f}" stop-color="#000" stop-opacity=".45"/></linearGradient></defs><path d="M16 28C2 18 2 10 4 6c3-5 9-4 12 1 3-5 9-6 12-1 2 4 2 12-12 22z" fill="url(#h${i})" stroke="#fff6e6" stroke-width="2" stroke-linejoin="round"/></svg>`;
  $('hearts').innerHTML = [0, 1, 2].map((i) => one(Math.max(0, Math.min(1, (game.hp - i * 2) / 2)), i)).join('');
  $('hearts').setAttribute('aria-label', `Vidas: ${game.hp / 2} de 3`);
}
let marked = ''; // what the bone shows now
/** The bone fills up with its pieces. It is only there while a heart is missing, and it fades while no piece can come. */
function bone() {
  const state = boneState(game), now = `${state} ${game.pieces}`; if (now === marked) return; marked = now;
  const b = $('bone'); b.toggleAttribute('hidden', !state); b.setAttribute('class', state ?? '');
  b.querySelectorAll('.piece').forEach((p, i) => p.classList.toggle('on', i < game.pieces));
  b.setAttribute('aria-label', state === 'rest' ? 'Hueso: en espera' : `Hueso: ${game.pieces} de ${TUNING.bonePieces} trozos`);
}
const swell = (id) => $(id).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 600);
/** Bits that fly off what she has just caught. */
const crumbs = (n) => { for (let i = 0; i < n; i++) world.puff(game.x + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.6, -game.dist - 0.4, 0.3, 1.8); };
function call(text) { if (clock < party) return; const c = $('call'); c.textContent = text; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
function panel(title, text, button) { $('panel').hidden = !title; $('modes').hidden = mode === 'pause'; $('leave').hidden = mode !== 'pause'; $('panel').className = ''; if (!title) return; $('panel').querySelector('h1').textContent = title; $('text').textContent = text; $('go').textContent = button; $('go').hidden = false; $('go').focus({ preventScroll: true }); }

function start() {
  if (quality?.rest() && !fixed) apply(PRESETS[preset][quality.step]);
  game = createGame({ mode: kind, seed: +query.get('seed') || 1 + ((Date.now() + runs++ * 7919) % 100000) });
  record = records.best(kind); beaten = false; world.mark(record); $('bar').hidden = !record;
  world.reset(); jumped.clear(); dogX = 0; endT = 0; lastX = 0; press = {}; mode = 'play'; gnome.fallen = 0; party = 0;
  $('hud').hidden = false; $('hud').className = $('triumph').className = ''; barWidth = $('bar').clientWidth; panel(null); hearts(); dress(); snap = true;
}
let snap = true;
/** From the pause back to the start. The pause has already kept the record. */
$('leave').onclick = () => {
  mode = 'menu'; finish('Noha', about(), 'Salir a pasear');
  game = createGame({ seed: 5 }); world.reset(); world.mark(0); jumped.clear(); dogX = dogDX = lastX = endT = 0; press = {}; gnome.fallen = 0;
  $('hud').hidden = true; for (const id of ['call', 'tug', 'triumph']) $(id).className = ''; dress(); snap = true; listen();
};
$('go').onclick = () => { sound.start(); if (mode === 'pause') { mode = 'play'; panel(null); return; } start(); };
function pause() { if (mode === 'play' && game.phase !== 'lost') { mode = 'pause'; keep(); $('triumph').className = ''; sound.pause(true); swipes.clear(); panel('Pausa', `${KINDS[kind][0]} · ${Math.floor(game.dist)} m${broke() ? ` · ${RECORD}` : ''}`, 'Seguir'); } }
$('pause').onclick = pause;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); listen(); });

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'duck', KeyS: 'duck' };
addEventListener('keydown', (e) => {
  if (($('settings').open || $('guide').open) && e.code !== 'KeyM') return; // Escape closes them by itself
  if (e.code === 'KeyP' || e.code === 'Escape') { mode === 'pause' ? $('go').click() : pause(); return; }
  if (e.code === 'KeyM' && !e.repeat) { setSound(!sound.on); return; }
  if (mode !== 'play' || !KEYS[e.code]) return;
  e.preventDefault(); if (!e.repeat) press[KEYS[e.code]] = true;
});
const swipes = createSwipes();
addEventListener('pointerdown', (e) => { if (mode === 'play' && e.target.tagName !== 'BUTTON') swipes.down(e.pointerId, e.clientX, e.clientY); });
addEventListener('pointermove', (e) => { const action = swipes.move(e.pointerId, e.clientX, e.clientY); if (action && mode === 'play') press[action] = true; });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, (e) => swipes.up(e.pointerId));
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- one tick of rules plus acting
function react(events) {
  for (const e of events) {
    if (e === 'spotted') call('¡Una ardilla!');
    else if (e === 'chase') { shake = 0.5; for (let i = 0; i < 10; i++) world.puff(dogX, 0.1, -game.dist - LEAD + 0.6, 0.4, 1.6); }
    else if (e === 'hit') { sound.crash(); hearts(); gnome.hit(); shake = 1; world.burst(game.x, 0.4, -game.dist - 0.3); $('hurt').animate([{ opacity: 0.9 }, { opacity: 0 }], 500); navigator.vibrate?.(60); }
    else if (e === 'smell') { if (game.pieces !== 1) call(game.pieces ? '¡Último trozo!' : '¡Huele un hueso!'); }
    else if (e === 'piece') { sound.treat(game.pieces); bone(); swell('bone'); navigator.vibrate?.(25); crumbs(6); }
    else if (e === 'bone') { hearts(); sound.treat(); call('¡Medio corazón!'); swell('hearts'); navigator.vibrate?.(40); crumbs(12); }
    else if (e === 'boneLost') { call('¡Perdiste un trozo!'); $('bone').querySelectorAll('.piece')[game.pieces].animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(-3px,-7px) rotate(-6deg)', offset: 0.25 }, { opacity: 0, transform: 'translate(-9px,46px) rotate(-40deg)' }], { duration: 750, easing: 'ease-in' }); }
    else if (e === 'duck') { for (let i = 0; i < 4; i++) world.puff(game.x + (i - 1.5) * 0.16, 0.05, -game.dist, 0.26, 0.9); }
    else if (e === 'land') { for (let i = 0; i < 6; i++) world.puff(game.x, 0.05, -game.dist, 0.3, 1.1); }
    else if ((e === 'pull' || e === 'feint') && game.yank) { sound.pull(game.yank.dir); if (e === 'feint') { shake = 0.3; call('¡Te engañó!'); } const d = game.yank.dir; $('tug').className = d > 0 ? 'on' : 'on left'; $('tug').style.setProperty('--d', `${d * 16}px`); }
    else if (e === 'feint') $('tug').className = '';
    else if (e === 'surge') { shake = 0.7; sound.bark(dogX * 0.3, 2); call('¡Acelera!'); for (let i = 0; i < 12; i++) world.puff(dogX, 0.1, -game.dist - LEAD + 0.5, 0.42, 1.8); }
    else if (e === 'gear') { kick = 1; shake = Math.max(shake, 0.5); sound.bark(dogX * 0.3); call('¡Más rápido!'); for (let i = 0; i < 12; i++) world.puff(dogX, 0.1, -game.dist - LEAD + 0.5, 0.42, 1.8); }
    else if (e === 'yank' || e === 'held') { $('tug').className = ''; if (e === 'yank') { const d = Math.sign(LANES[game.lane] - game.x) || 1; shake = 1; sound.tug(d); jolt = pullDir = d; dogDX += d * 6; gnome.tear(d); call('¡Tirón!'); navigator.vibrate?.(90); for (let i = 0; i < 14; i++) world.puff(game.x + (Math.random() - 0.5) * 0.5, 0.06, -game.dist, 0.4, 1.7); } else call('¡La frenaste!'); }
    else if (e === 'lost') { $('call').className = ''; $('tug').className = ''; dress(); keep(); endT = 0; fall = slide(game.speed, drag(game.speed, game.dist, game.rows)); }
  }
}
function dogPlan(dt) {
  const at = game.dist + LEAD;
  let want = game.yank ? THREE.MathUtils.clamp(game.x + game.yank.dir * 1.7, -1.9, 1.9) : game.x + (game.lane === 2 ? -1.05 : 1.05) + Math.sin(clock * 0.9) * 0.22;
  if (game.stumble > 0 && !game.yank) want = THREE.MathUtils.clamp(LANES[game.lane] + pullDir * 0.4, -1.95, 1.95); // still hauling that way
  const gate = gateAhead(game, at - 0.6), left = gate ? (gate.z - at) / game.speed : 9;
  if (left < 0.85) {
    const near = LANES.reduce((b, x, k) => (Math.abs(x - dogX) < Math.abs(LANES[b] - dogX) ? k : b), 0);
    if (gate.lanes.includes(near)) want = LANES[openLane(gate, near)];
    else if (gate.lanes.some((l) => Math.abs(want - LANES[l]) < 0.95)) want = LANES[near];
    const lane = LANES.reduce((b, x, k) => (Math.abs(x - want) < Math.abs(LANES[b] - want) ? k : b), 0);
    if (gate.low.includes(lane) && !jumped.has(gate.id) && left < 0.3 && noha.y <= 0) { jumped.add(gate.id); noha.jump(); }
    if (gate.high && left < 0.3) noha.drop();
  }
  const v = THREE.MathUtils.clamp((want - dogX) * 6, -7, 7);
  dogDX = damp(dogDX, v, 14, dt); dogX += dogDX * dt;
}

function tick(dt) {
  clock += dt;
  if (mode === 'play') {
    step(game, dt, demo && !handsOff ? autopilot(game) : press); press = {};
    react(game.events); overtake();
  }
  const over = game.phase === 'lost', end = over ? ending(endT + dt - fall.stops) : null, tired = mode === 'menu' ? 0.45 : end?.tired ?? 0;
  let speed = mode === 'menu' ? 0 : game.speed;
  if (over) { endT += dt; speed = fall.speedAt(endT); extra += speed * dt; } else extra = 0;
  if (!over && mode !== 'menu') dogPlan(dt); else dogDX = damp(dogDX, 0, 6, dt);
  const dist = game.dist + extra, dx = dt ? (game.x - lastX) / dt : 0; lastX = game.x;

  burst = damp(burst, game.phase === 'chase' && game.surge > 0 ? 1 : 0, 6, dt); kick = Math.max(0, kick - dt / 1.6);
  const turned = end?.turned ?? 0, turning = turned > 0.02 && turned < 0.98;
  const lead = LEAD + 0.45 * burst - 0.5 * turned; // she stretches the leash when she bolts
  noha.update(dt, { speed: turning ? 1.1 : speed, x: dogX, z: -dist - lead, dx: dogDX, turned, tired, lookX: over ? 0 : THREE.MathUtils.clamp((squirrelX - dogX) * 0.3, -0.5, 0.5) });
  gnome.update(dt, { speed, x: game.x, z: -dist, y: game.y, dx, ducking: game.duck > 0, pull: game.yank ? game.yank.dir : 0, dogX, lost: over });
  world.update(dt, { dist, rows: game.rows }, [{ x: dogX, y: noha.y, z: -dist - lead }, { x: gnome.group.position.x, y: game.y, z: -dist }]);
  prey(dt, dist, over);
  tuneIn(); sound.frame({ speed, tired: over ? tired * (mode === 'end' ? 0.5 : 1) : 0, gnome, dog: noha }); // in the menu only the music plays
  world.drawLeash(gnome.hand, noha.ring, (over && speed < 1) || mode === 'menu' ? 0.26 : game.phase === 'walk' ? 0.16 : 0.015, clock);

  if (speed > 5 && (stepSide += dt * speed) > 2.6) { stepSide = 0; world.puff(dogX, 0.05, -dist - lead + 0.4, 0.26); if (game.y === 0) world.puff(game.x, 0.05, -dist, 0.24); }
  shake = Math.max(0, shake - dt * 2.4);
  view(dt, dist, speed, !!end?.close);
  mat.frame(camera, clock); mat.safe.value = blink(over ? 0 : game.safe, calm);
  if (mode !== 'menu') {
    const k = record ? Math.min(1, game.dist / record) : 0;
    // Moving layers is free; repainting them is not
    $('fill').style.transform = `scaleX(${k})`; $('face').style.transform = `translateX(${k * barWidth}px)`;
    bone();
    const m = Math.floor(game.dist); if (m !== shown) $('metres').textContent = `${shown = m} m`;
  }
  if (mode === 'play' && end?.done) {
    mode = 'end';
    if (broke() && !beaten) sound.cheer(); // the first one, which had no flag to pass
    finish('¡Al suelo!', `Noha te arrastró ${Math.floor(game.dist)} m. Tu récord: ${record} m.`, 'Intentar otra vez');
  }
}
let kick = 0, handsOff = false, pullDir = 1, jolt = 0, burst = 0, barWidth = 0, shown = -1, extra = 0, squirrelX = 0.6;
function prey(dt, dist, over) {
  const s = world.squirrel; s.visible = mode !== 'menu' && !over && (game.phase === 'chase' || game.t > TUNING.spotTime - 0.5);
  if (!s.visible) return;
  const enter = game.phase === 'walk' ? THREE.MathUtils.smoothstep(game.t, TUNING.spotTime - 0.5, TUNING.walkTime) : 1;
  const want = game.yank ? game.yank.dir * 2.0 : Math.sin(clock * 0.7) * 1.5;
  squirrelX = damp(squirrelX, game.phase === 'walk' ? 3.2 - 2.6 * enter : want, 3, dt);
  let hop = Math.abs(Math.sin(clock * 11)) * 0.22;
  const z = dist + LEAD + 6.5 + 2 * burst; for (const r of game.rows) if (r.type === 'low' && Math.abs(r.z - z) < 1.6) hop += 0.75 * (1 - Math.abs(r.z - z) / 1.6);
  s.position.set(squirrelX, hop, -z); s.rotation.set(Math.cos(clock * 11) * 0.25, 0, 0);
}
/** On a phone, in the menu and under the panel of the end: all of her head and chest in the room that is left, above the title or, on its side, next to it. */
const ASIDE = new THREE.Vector3(1.35, -0.1, 2.6).normalize(), SIDEWAYS = new THREE.Vector3().crossVectors(ASIDE, new THREE.Vector3(0, 1, 0)).normalize(), UPWARDS = new THREE.Vector3().crossVectors(SIDEWAYS, ASIDE);
const AXES = { ahead: ASIDE.toArray(), right: SIDEWAYS.toArray(), up: UPWARDS.toArray() };
/** x, z: where she stands. way: 1 when she looks ahead, -1 when she looks back. */
function portrait(x, z, way, fov) {
  const panel = $('panel').getBoundingClientRect(), title = $('panel').querySelector($('panel').className === 'record' ? 'svg' : 'h1').getBoundingClientRect().top;
  const room = panel.left > 0 ? { left: -0.95, right: (2 * panel.left) / innerWidth - 0.95, bottom: -0.9, top: 0.9 } : { left: -0.9, right: 0.9, bottom: 1 - (2 * (title - 8)) / innerHeight, top: 0.9 };
  const points = [-0.16, 0.16].flatMap((x) => [0.45, 1.28].flatMap((y) => [-1.02, 0.2].map((far) => [x, y, far])));
  camAt.fromArray(standAt(points, AXES, room, fov, camera.aspect));
  camTo.copy(camAt).addScaledVector(ASIDE, 3);
  for (const v of [camAt, camTo]) v.set(x + way * v.x, v.y, z + way * v.z);
}
const face = new THREE.Vector3();
/** `close`: after a fall, in front of her face. */
function view(dt, dist, speed, close) {
  const tall = camera.aspect < 1, fast = Math.min(1.6, Math.max(0, (speed - 4) / 16)), rush = Math.max(burst, Math.sin(kick * Math.PI) * 0.8);
  const phone = tall || innerHeight <= 480;
  if (mode === 'menu' && phone) portrait(0, -dist - LEAD, 1, camera.fov);
  else if (mode === 'end' && phone) portrait(dogX, noha.group.position.z, -1, camera.fov);
  else if (mode === 'menu') { camAt.set(-1.9, 1.15, -dist - LEAD - 2.3); camTo.set(-0.05, 1.02, -dist - LEAD + 0.3); }
  else if (close) { noha.rig.bone.head.getWorldPosition(face); camAt.set(face.x + 0.32, face.y + 0.02, face.z + (tall ? 2.5 : 1.75)); camTo.set(face.x + 0.05, face.y - 0.13, face.z); }
  else { camAt.set(game.x * 0.62 + 0.2, 2.15 - 0.25 * fast + (tall ? 0.5 : 0), -dist + 3.0 + (tall ? 1.1 : 0)); camTo.set(game.x * 0.72 + dogX * 0.2, 0.85, -dist - 3.4); }
  const free = mode === 'menu' || close, k = 1 - Math.exp(-(close ? 2.6 : 9) * dt);
  if (snap) { cam.copy(camAt); aim.copy(camTo); snap = false; } else { cam.x += (camAt.x - cam.x) * k; cam.y += (camAt.y - cam.y) * k; cam.z += (camAt.z - cam.z) * (free ? k : 1); aim.x += (camTo.x - aim.x) * k; aim.y += (camTo.y - aim.y) * k; aim.z += (camTo.z - aim.z) * (free ? k : 1); }
  camera.position.copy(cam); if (!calm && shake > 0) { camera.position.x += Math.sin(clock * 71) * 0.07 * shake; camera.position.y += Math.sin(clock * 93) * 0.06 * shake; }
  if (!calm) camera.position.y += Math.sin(noha.phase * Math.PI * 2) * 0.018 * fast; // the pull of every stride
  stage.speed = calm ? 0 : 0.030 * fast + 0.05 * rush;
  camera.lookAt(aim);
  jolt = damp(jolt, 0, 6, dt); if (!calm) camera.rotateZ(-0.13 * jolt); // the horizon tips with the pull
  const fov = free ? 40 : 50 + (calm ? 0 : 15 * fast + 13 * rush); const want = tall ? Math.min(82, fov * 1.32) : fov;
  if (Math.abs(camera.fov - want) > 0.05) { camera.fov = damp(camera.fov, want, 5, dt); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}
const cam = new THREE.Vector3(), aim = new THREE.Vector3();

let last = 0, owed = 0, pace = 16.7;
/** Real frame times jitter by a few ms, which shows as judder at speed. This spreads the jitter out without losing time. */
function smooth(ms) { if (ms > 100) { owed = 0; return 100; } pace += (ms - pace) * 0.1; owed += ms; const out = Math.max(0, Math.min(owed + 6, pace + (owed - pace) * 0.15)); owed -= out; return out; }
function frame(now) {
  const ms = now - last; last = now;
  if (measuring) { requestAnimationFrame(frame); return; }
  const dt = smooth(ms); if (mode !== 'pause') tick(dt / 1000);
  stage.render(camera);
  if (ms < 400) tune(ms);
  requestAnimationFrame(frame);
}

/** The coin of the bar as a picture, for the flag. */
async function coin() {
  const image = new Image(); image.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="400" height="400">${$('coin').innerHTML}</svg>`);
  await image.decode(); return image;
}

(async () => {
  try {
    const assets = await loadAssets(renderer, (k) => { $('text').textContent = `Cargando… ${Math.round(k * 100)}%`; }, !strong);
    mat = makeMaterials(assets, renderer); world = new World(scene, assets, mat, await coin()); noha = new Noha(assets, mat); gnome = new Gnome(assets, mat);
    scene.add(toActors(noha.group), toActors(gnome.group)); stage = new Stage(renderer, scene, world.sun, world.floor, mat.park.moving);
    versions = [noha.group, gnome.group].map((g) => versionsOf(g, assets, mat));
    game = createGame({ seed: 5 });
    stage.scale = +query.get('fixed') || 1;
    world.bake(renderer); world.quality(strong || !fixed ? 3 : 1); resize(); tick(0.001);
    world.warmUp(camera, () => stage.render(camera)); // what only one quality level uses is prepared when it is measured
    addEventListener('resize', resize); // before measuring: a phone may be turned meanwhile
    if (!fixed) await calibrate(); else { quality = new Quality(0, 1); if (preset) apply({ ...PRESETS[preset][0], scale: stage.scale }); }
    snap = true; tick(0.001);
    window.noha = { get game() { return game; }, get mode() { return mode; }, tick, sound, dog: noha, gnome, safe: () => mat.safe.value, camera, renderer, stage, world, render: (shadows = true) => stage.render(camera, shadows) };
    if (query.has('at')) { // frozen frame for checking poses: ?demo&at=seconds
      const at = +query.get('at'); if (at > 0) { start(); if (query.has('dist')) game.dist = +query.get('dist'); }
      for (let t = 0; t < Math.max(at, 0.5); t += 1 / 60) { tick(1 / 60); if (mode === 'end') mode = 'play'; }
      if (query.has('tear')) { handsOff = true; game.rows.length = 0; game.lane = 1; game.x = 0; game.y = 0; game.yank = { dir: 1, t: 0, limit: 0.5, row: {} }; for (let t = 0; t < 0.5; t += 1 / 60) tick(1 / 60); for (let t = 0; t < +query.get('tear'); t += 1 / 60) tick(1 / 60); }
      if (query.has('cam')) { const c = query.get('cam').split(',').map(Number), d = noha.group.position; camera.position.set(d.x + c[0], c[1], d.z + c[2]); camera.lookAt(d.x + (c[3] || 0), c[4] ?? 0.8, d.z + (c[5] || 0)); camera.fov = c[6] || 40; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); mat.frame(camera, clock); }
      if (!query.has('ui')) { $('panel').hidden = true; } $('fps').textContent = '';
      (function hold() { stage.render(camera); requestAnimationFrame(hold); })();
      console.log(`READY hp ${game.hp} phase ${game.phase} dist ${game.dist.toFixed(1)} calls ${stage.calls} tri ${stage.triangles}`); return;
    }
    panel('Noha', about(), 'Salir a pasear'); $('quality').hidden = fixed; $('config').hidden = $('help').hidden = false;
    for (const e of TOUCHES) addEventListener(e, wake); wake();
    if (demo) start(); else if (!recall(LEARNT) && !query.has('seed') && !fixed) /* those are tests */ $('help').click();
    requestAnimationFrame((t) => { last = t; frame(t); });
    navigator.serviceWorker?.register('sw.js').catch(() => {}); // only where it is allowed: https or localhost
  } catch (e) { console.error(e); $('text').textContent = location.protocol === 'file:' ? 'Abre el juego desde http://localhost, no con doble clic.' : `No se pudo cargar: ${e.message}`; }
})();
