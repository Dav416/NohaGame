// Sculpts the animals that cross and records the sounds of the dangers, all with sums: no package is needed.
// node app/tools/dangers.mjs && godot --headless --path app -s res://setup/build_assets.gd -- dangers && godot --headless --path app --import
// Writes app/build/dangers/dangers.{json,bin}, in the format of prototipo/tools/pack.mjs, and app/assets/sounds/danger_*.wav, with how loud each one is in sounds.json.
// Animals look at -z, in metres. Each leg, wing or tail turns around its own origin: app/src/creature.gd says where that goes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(APP, 'build/dangers'), SOUNDS = path.join(APP, 'assets/sounds');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), h = (a, b, c) => hash(X + a, Y + b, Z + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

// ---------- shapes: distances to a rounded cone and to an egg, joined softly, and surface nets over them (as in prototipo/tools/bake.mjs)
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const cone = (p, a, b, r, s) => { const d = b.map((v, i) => v - a[i]), q = p.map((v, i) => v - a[i]), t = clamp(q.reduce((n, v, i) => n + v * d[i], 0) / d.reduce((n, v) => n + v * v, 0)); return Math.hypot(...q.map((v, i) => v - d[i] * t)) - mix(r, s, t); };
const egg = (p, c, r) => { const q = p.map((v, i) => (v - c[i]) / r[i]), k = Math.hypot(...q); return k < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / Math.hypot(...q.map((v, i) => v / r[i])); };
const limb = (p, points, k = 0.02) => { let d = 9; for (let i = 1; i < points.length; i++) d = smin(d, cone(p, points[i - 1], points[i], points[i - 1][3], points[i][3]), k); return d; };
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function nets(f, lo, hi, h, paint) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), I = (i, j, k) => i + nx * (j + ny * k), v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[I(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  const position = [], normal = [], color = [], index = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [...Array(8).keys()].map((q) => v[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]), inside = c.filter((d) => d < 0).length;
    if (!inside || inside === 8) continue;
    const at = [0, 0, 0]; let n = 0;
    for (const [a, b] of EDGES) if (c[a] < 0 !== c[b] < 0) { const u = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) at[q] += mix((a >> q) & 1, (b >> q) & 1, u); n++; }
    id[I(i, j, k)] = position.length / 3;
    const p = [i, j, k].map((q, a) => lo[a] + (q + at[a] / n) * h), e = h * 0.6, g = [0, 1, 2].map((a) => { const q = [...p], r = [...p]; q[a] += e; r[a] -= e; return f(q) - f(r); }), L = Math.hypot(...g) || 1;
    position.push(...p); normal.push(...g.map((q) => q / L)); color.push(...paint(p, g.map((q) => q / L)));
  }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) >= 0) index.push(...(flip ? [a, b, c, a, c, d] : [a, c, b, a, d, c])); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[I(i, j, k)] < 0;
    if (s !== v[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== v[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== v[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  return { position, normal, color, index };
}
const both = (p) => [Math.abs(p[0]), p[1], p[2]], near = (p, c, r) => Math.hypot(...p.map((v, i) => v - c[i])) < r;
const hairs = (p, k = 60) => 0.55 + 0.45 * vn(p[0] * k + 50, p[1] * k + 50, p[2] * k * 0.45 + 50) + 0.45 * vn(p[0] * 14 + 50, p[1] * 14 + 50, p[2] * 7 + 50), times = (c, k) => c.map((v) => v * k);
const BLACK = [0.012, 0.011, 0.010], WHITE = [0.86, 0.82, 0.76], parts = {};

// ---------- fox
const RUST = [0.62, 0.165, 0.022];
parts.foxBody = nets((p) => {
  const q = both(p); let d = limb(p, [[0, 0.46, 0.27, 0.105], [0, 0.475, 0.02, 0.105], [0, 0.465, -0.22, 0.128]], 0.05);
  d = smin(d, limb(p, [[0, 0.50, -0.25, 0.108], [0, 0.63, -0.40, 0.082]]), 0.07); d = smin(d, egg(p, [0, 0.68, -0.47], [0.088, 0.078, 0.100]), 0.04); d = smin(d, egg(q, [0.062, 0.655, -0.455], [0.052, 0.052, 0.062]), 0.03);
  d = smin(d, limb(p, [[0, 0.665, -0.54, 0.046], [0, 0.645, -0.69, 0.021]]), 0.035); d = smin(d, egg(p, [0, 0.656, -0.712], [0.018, 0.015, 0.016]), 0.006);
  return smin(d, Math.max(cone(q, [0.056, 0.735, -0.44], [0.082, 0.875, -0.425], 0.046, 0.006), Math.abs(p[2] + 0.432) - 0.021), 0.012);
}, [-0.2, 0.28, -0.76], [0.2, 0.92, 0.42], 0.0175, (p, n) => {
  const q = both(p); if (p[2] < -0.695 && p[1] > 0.642) return BLACK; if (near(q, [0.052, 0.705, -0.548], 0.021)) return BLACK;
  if (p[1] > 0.77) return n[2] < -0.3 ? mix3(WHITE, RUST, 0.35) : p[1] > 0.80 ? BLACK : times(RUST, hairs(p));
  const pale = p[2] < -0.36 ? ss(0.672, 0.650, p[1] + 0.10 * ss(0.05, 0, q[0])* ss(-0.52, -0.42, p[2])) : ss(0.425, 0.385, p[1] - 0.10 * ss(-0.22, -0.34, p[2])); return times(mix3(RUST, WHITE, pale), hairs(p));
});
parts.foxTail = nets((p) => limb(p, [[0, 0, 0, 0.028], [0, -0.05, 0.16, 0.062], [0, -0.10, 0.34, 0.088], [0, -0.09, 0.50, 0.066], [0, -0.06, 0.62, 0.012]], 0.05) + 0.010 * (vn(p[0] * 30 + 9, p[1] * 30 + 9, p[2] * 12 + 9) - 0.5), [-0.12, -0.22, -0.05], [0.12, 0.1, 0.68], 0.0205, (p) => times(mix3(RUST, WHITE, ss(0.44, 0.48, p[2] + 0.03 * vn(p[0] * 40, p[1] * 40, 3))), hairs(p)));
const sock = (from, to) => (p) => times(mix3(RUST, BLACK, ss(from, to, p[1])), hairs(p));
parts.foxFore = nets((p) => smin(limb(p, [[0, 0.02, 0, 0.056], [0, -0.17, 0.012, 0.033], [0, -0.385, 0, 0.021]]), egg(p, [0, -0.398, -0.018], [0.029, 0.021, 0.044]), 0.02), [-0.08, -0.44, -0.09], [0.08, 0.1, 0.09], 0.0155, sock(-0.10, -0.18));
parts.foxHind = nets((p) => smin(limb(p, [[0, 0.02, 0.01, 0.080], [0, -0.15, -0.035, 0.050], [0, -0.265, 0.062, 0.025], [0, -0.41, 0.035, 0.020]]), egg(p, [0, -0.422, 0.012], [0.028, 0.020, 0.046]), 0.02), [-0.1, -0.46, -0.13], [0.1, 0.12, 0.12], 0.0155, sock(-0.20, -0.28));

// ---------- duck
const GREEN = [0.006, 0.105, 0.042], CHEST = [0.17, 0.050, 0.020], GREY = [0.50, 0.47, 0.42], BILL = [0.78, 0.46, 0.03], ORANGE = [0.80, 0.22, 0.015], fine = (p) => 0.78 + 0.4 * vn(p[0] * 90 + 50, p[1] * 90 + 50, p[2] * 50 + 50);
parts.duckBody = nets((p) => {
  let d = egg(p, [0, 0.235, 0.02], [0.128, 0.112, 0.225]); d = smin(d, limb(p, [[0, 0.255, 0.17, 0.062], [0, 0.315, 0.315, 0.013]]), 0.06); d = smin(d, limb(p, [[0, 0.27, -0.145, 0.066], [0, 0.375, -0.195, 0.043], [0, 0.455, -0.205, 0.042]]), 0.05);
  d = smin(d, egg(p, [0, 0.485, -0.222], [0.054, 0.053, 0.066]), 0.025); return smin(d, Math.max(egg(p, [0, 0.470, -0.310], [0.033, 0.021, 0.068]), -(p[1] - 0.448)), 0.010);
}, [-0.16, 0.1, -0.41], [0.16, 0.56, 0.36], 0.0155, (p) => {
  const q = both(p); if (p[2] < -0.279 && p[1] > 0.43) return BILL; if (near(q, [0.047, 0.500, -0.248], 0.013)) return BLACK;
  if (p[1] > 0.368 && p[2] < -0.1) return p[1] < 0.386 ? WHITE : times(GREEN, fine(p)); if (p[2] > 0.245) return times(p[1] > 0.30 ? BLACK : WHITE, fine(p)); if (p[2] > 0.19) return BLACK;
  return times(mix3(CHEST, GREY, ss(-0.115, -0.085, p[2] + 0.02 * vn(p[0] * 30, p[1] * 30, 1))), fine(p));
});
parts.duckWing = nets((p) => Math.max(egg(p, [0.012, -0.045, 0.135], [0.026, 0.074, 0.200]), -0.13 - p[1]), [-0.03, -0.14, -0.08], [0.06, 0.05, 0.35], 0.0155, (p) => (p[2] > 0.155 && p[2] < 0.225 && p[1] < -0.035 ? (Math.abs(p[2] - 0.19) > 0.026 ? WHITE : [0.02, 0.06, 0.42]) : times(mix3([0.20, 0.15, 0.10], [0.07, 0.05, 0.035], ss(0.1, 0.3, p[2])), fine(p))));
parts.duckFoot = nets((p) => smin(limb(p, [[0, 0.02, 0, 0.020], [0, -0.115, 0.005, 0.011]]), Math.max(egg(p, [0, -0.128, -0.040], [0.044 * ss(0.03, -0.09, p[2]) + 0.012, 0.012, 0.058]), -0.14 - p[1]), 0.012), [-0.07, -0.15, -0.12], [0.07, 0.05, 0.05], 0.0115, () => ORANGE);

// ---------- frog
const LEAF = [0.115, 0.42, 0.022], MOSS = [0.018, 0.105, 0.012], BELLY = [0.72, 0.74, 0.34];
const skin = (p) => { const spots = ss(0.60, 0.68, vn(p[0] * 17 + 31, p[1] * 17 + 12, p[2] * 17 + 7)); return times(mix3(LEAF, MOSS, spots), 0.85 + 0.3 * vn(p[0] * 50 + 9, p[1] * 50 + 9, p[2] * 50 + 9)); };
parts.frogBody = nets((p) => {
  const q = both(p); let d = smin(egg(p, [0, 0.165, 0.07], [0.142, 0.098, 0.205]), egg(p, [0, 0.215, -0.115], [0.142, 0.082, 0.140]), 0.07); d = smin(d, egg(q, [0.086, 0.288, -0.120], [0.045, 0.045, 0.047]), 0.018);
  return Math.max(d, 0.006 - Math.hypot(0, (p[1] - 0.197 - 0.018 * ss(0.05, 0.14, q[0])) * 1, 0) - 9 * Math.max(0, p[2] + 0.12)); // the mouth
}, [-0.2, 0.04, -0.29], [0.2, 0.36, 0.31], 0.0125, (p) => {
  const q = both(p), e = [q[0] - 0.086, p[1] - 0.288, p[2] + 0.120], l = Math.hypot(...e);
  if (p[1] > 0.262 && l < 0.056 && (e[0] * 0.80 - e[2] * 0.60) / l > 0.52) return (e[0] * 0.80 - e[2] * 0.60) / l > 0.80 && Math.abs(e[1]) < 0.017 ? BLACK : [0.85, 0.56, 0.04];
  if (p[2] < -0.13 && Math.abs(p[1] - 0.197 - 0.018 * ss(0.05, 0.14, q[0])) < 0.0085) return MOSS; return mix3(BELLY, skin(p), ss(0.13, 0.17, p[1] + (p[2] < -0.12 ? -0.035 : 0)));
});
parts.frogHind = nets((p) => smin(limb(p, [[0, 0, 0, 0.066], [0.075, 0.015, -0.135, 0.050], [0.080, -0.075, 0.055, 0.026]]), egg(p, [0.092, -0.098, -0.030], [0.044 * ss(0.05, -0.1, p[2]) + 0.014, 0.014, 0.105]), 0.015), [-0.09, -0.13, -0.22], [0.17, 0.09, 0.11], 0.0155, skin);
parts.frogFore = nets((p) => smin(limb(p, [[0, 0, 0, 0.036], [0.042, -0.065, 0.012, 0.023], [0.040, -0.112, -0.022, 0.017]]), egg(p, [0.045, -0.122, -0.052], [0.038, 0.011, 0.040]), 0.012), [-0.05, -0.15, -0.12], [0.11, 0.05, 0.06], 0.0115, skin);

// ---------- files
const blob = [], manifest = { parts: {} }; let off = 0;
const put = (part, key, type, a) => { const b = Buffer.from(a.buffer), pad = (4 - (b.length % 4)) % 4; (manifest.parts[part] ??= {})[key] = [type, off, a.length]; blob.push(b, Buffer.alloc(pad)); off += b.length + pad; };
for (const [name, g] of Object.entries(parts)) {
  for (const key of ['position', 'normal', 'color']) put(name, key, 'Float32Array', Float32Array.from(g[key]));
  put(name, 'index', 'Uint16Array', Uint16Array.from(g.index)); console.log(`${name}: ${g.index.length / 3} triangles`);
}
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'dangers.bin'), Buffer.concat(blob)); fs.writeFileSync(path.join(OUT, 'dangers.json'), JSON.stringify(manifest));

// ---------- sounds
const RATE = 44100, about = JSON.parse(fs.readFileSync(path.join(SOUNDS, 'sounds.json'), 'utf8')); let seed = 9;
const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
/** f gets the second and gives the sample. loud: how loud it is played. */
function record(name, seconds, loud, f) {
  const a = Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE) * Math.min(1, i / 90, (seconds * RATE - i) / 500)), peak = Math.max(...a.map(Math.abs)), b = Buffer.alloc(44 + a.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
  a.forEach((v, i) => b.writeInt16LE(Math.round((v / peak) * 0.98 * 32767), 44 + i * 2)); fs.writeFileSync(path.join(SOUNDS, name + '.wav'), b); about.gains[name] = loud;
}
/** A filter that rings at a note: f(sample, note, how long it rings). */
const ring = () => { let y1 = 0, y2 = 0; return (x, hz, q) => { const w = (2 * Math.PI * hz) / RATE, r = Math.exp(-w / (2 * q)), y = x * (1 - r) + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; };
const low = () => { let y = 0; return (x, hz) => (y += (x - y) * (1 - Math.exp((-2 * Math.PI * hz) / RATE))); };
const noise = () => rnd() * 2 - 1, fall = (t, from, slow) => (t < from ? 0 : Math.exp(-(t - from) / slow));
{ // wood that gives way: many small cracks, closer and closer, through the body of the trunk
  const body = [ring(), ring(), ring()]; let next = 0, push = 0;
  record('danger_creak', 1.1, 0.42, (t) => { if (t >= next) { next = t + mix(0.034, 0.007, t / 1.1) * (0.6 + 0.8 * rnd()); push = (0.5 + rnd()) * (0.35 + 0.65 * t); } const x = push; push *= 0.55; const bend = 1 + 0.35 * t; return body[0](x, 310 * bend, 9) + 0.8 * body[1](x, 720 * bend, 11) + 0.5 * body[2](x + 0.02 * noise(), 1560 * bend, 8); });
}
{ const a = low(), b = low(), c = ring(); record('danger_thud', 0.75, 0.75, (t) => Math.sin(2 * Math.PI * (52 * t + 1.9 * (1 - Math.exp(-t / 0.05)))) * fall(t, 0, 0.13) + 1.6 * a(noise(), 420) * fall(t, 0, 0.07) + 0.55 * (noise() - b(noise(), 1500)) * fall(t, 0.02, 0.17) * (0.4 + 0.6 * vn(t * 90, 1, 1)) + 2 * c(noise(), 260, 4) * fall(t, 0.01, 0.06)); }
{ const a = ring(), b = ring(); record('danger_splash', 0.55, 0.5, (t) => 2.2 * a(noise(), 700 + 900 * t, 1.2) * fall(t, 0, 0.07) + b(noise(), 2600, 0.9) * fall(t, 0.03, 0.12) * (0.3 + 0.7 * vn(t * 70, 4, 1)) + 0.25 * [0.12, 0.19, 0.27, 0.36].reduce((n, at, i) => n + (t > at ? Math.sin(2 * Math.PI * (t - at) * (620 + 170 * i + 2600 * (t - at))) * fall(t, at, 0.022) : 0), 0)); }
{ const a = ring(), b = ring(); record('danger_slide', 0.6, 0.42, (t) => (a(noise(), 3300 - 2100 * t, 5) + 0.7 * b(noise(), 5200 - 2600 * t, 7)) * ss(0, 0.05, t) * (1 - ss(0.3, 0.6, t))); }
{ // two quacks: a buzz through a nose that opens and closes
  const a = ring(), b = ring(); let turn = 0;
  record('danger_duck', 0.52, 0.42, (t) => { const u = t < 0.25 ? t / 0.2 : (t - 0.25) / 0.24; if (u < 0 || u > 1) return a(0, 1100, 5) + b(0, 2300, 6); turn += (mix(245, 190, u) * (1 + 0.03 * noise())) / RATE; const x = ((turn % 1) * 2 - 1) * Math.sin(Math.PI * Math.pow(u, 0.6)); return a(x, mix(1250, 950, u), 5) + 0.8 * b(x, 2350, 6); });
}
{ // a short, hoarse bark, twice
  const a = ring(), b = ring(); let turn = 0;
  record('danger_fox', 0.56, 0.36, (t) => { const u = t < 0.27 ? t / 0.17 : (t - 0.3) / 0.2; const on = u >= 0 && u <= 1 ? Math.pow(Math.sin(Math.PI * Math.pow(u, 0.5)), 1.4) : 0; turn += (mix(700, 460, clamp(u)) + 60 * noise()) / RATE; const x = (Math.sin(2 * Math.PI * turn) + 0.5 * Math.sin(4 * Math.PI * turn) + 0.55 * noise()) * on; return 0.35 * x + a(x, 1150, 3) + 0.5 * b(x, 2500, 4); });
}
{ // two croaks: quick pulses that rise
  const a = ring(), b = ring(); let turn = 0;
  record('danger_frog', 0.6, 0.42, (t) => { const u = t < 0.28 ? t / 0.22 : (t - 0.32) / 0.26, on = u >= 0 && u <= 1 ? Math.sin(Math.PI * Math.pow(u, 1.3)) : 0; const was = turn; turn += mix(62, 96, clamp(u)) / RATE; const x = Math.floor(turn) > Math.floor(was) ? 30 * on : 0; return a(x, mix(620, 830, clamp(u)), 6) + 0.7 * b(x, 1750, 7); });
}
fs.writeFileSync(path.join(SOUNDS, 'sounds.json'), JSON.stringify(about, null, 1));
