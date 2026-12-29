// Offline step: sculpts every model and texture and writes them to assets/.
// Usage: npm install, then
//   node tools/bake.mjs textures     landscape textures
//   node tools/bake.mjs shapes       1. Noha's light meshes, to tools/work/
//   blender -b --factory-startup --python tools/noha.py -- tools/work    2. her coat (Blender 4.5)
//   node tools/bake.mjs models       3. packs every model and Noha's textures into assets/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { addLightModels } from './lod.mjs';

const OUT = process.env.OUT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const WHAT = process.argv[2];
if (!['textures', 'shapes', 'models'].includes(WHAT)) { console.error('Say which step: textures, shapes or models'); process.exit(1); }
const WORK = process.env.WORK || path.join(path.dirname(fileURLToPath(import.meta.url)), 'work');
fs.mkdirSync(OUT, { recursive: true });
await MeshoptSimplifier.ready;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const RR = (a, b) => a + (b - a) * R();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ---------- noise (px, py: optional period, for textures that repeat)
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (i, p) => (p ? ((i % p) + p) % p : i);
function vn(x, y, z = 0, px = 0, py = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const x0 = wrap(X, px), x1 = wrap(X + 1, px), y0 = wrap(Y, py), y1 = wrap(Y + 1, py);
  const a = mix(mix(hash(x0, y0, Z), hash(x1, y0, Z), u), mix(hash(x0, y1, Z), hash(x1, y1, Z), u), v);
  if (w === 0) return a;
  return mix(a, mix(mix(hash(x0, y0, Z + 1), hash(x1, y0, Z + 1), u), mix(hash(x0, y1, Z + 1), hash(x1, y1, Z + 1), u), v), w);
}
const fb = (x, y, z = 0, o = 5) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= 0.5; } return s; };
/** Repeating fbm: u, v in 0..1, f = lattice cells per side. */
const pf = (u, v, f, o = 4, k = 0, fy = f) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(u * f, v * fy, k + i * 17, f, fy); f *= 2; fy *= 2; a *= 0.5; } return s / (1 - 0.5 ** o); };

// ---------- signed distance modelling
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const rc = (x, y, z, a, b, r, s) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r + (s - r) * t); };
const el = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); if (k < 1e-6) return -Math.min(...r); return (k * (k - 1)) / Math.hypot(a / r[0], b / r[1], d / r[2]); };
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Surface nets. Returns plain arrays. */
function nets(f, lo, hi, h) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[I(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const position = [], normal = [], index = [], c = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let q = 0; q < 8; q++) { c[q] = v[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, t = 0;
    for (const [a, b] of EDGES) { if (c[a] < 0 === c[b] < 0) continue; const u = c[a] / (c[a] - c[b]); X += (a & 1) + ((b & 1) - (a & 1)) * u; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * u; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * u; t++; }
    id[I(i, j, k)] = position.length / 3;
    const x = lo[0] + (i + X / t) * h, y = lo[1] + (j + Y / t) * h, z = lo[2] + (k + Z / t) * h, e = h * 0.6;
    position.push(x, y, z);
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], L = Math.hypot(...g) || 1;
    normal.push(g[0] / L, g[1] / L, g[2] / L);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? index.push(a, b, d, a, d, e) : index.push(a, d, b, a, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[I(i, j, k)] < 0;
    if (s !== v[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== v[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== v[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  return { position, normal, index };
}

/** Tube with varying elliptical section. pts: [x, y, z, rx, ry?]. side: keeps the width along one axis, for ribbons that bend past vertical. */
function loft(pts, n = 14, sub = 8, disp, side) {
  const A = pts[0], B = pts.at(-1), up = Math.abs(B[1] - A[1]) > Math.hypot(B[0] - A[0], B[2] - A[2]) ? V(0, 0, 1) : V(0, 1, 0);
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])), false, 'centripetal'), N = (pts.length - 1) * sub, pos = [], idx = [], uv = [];
  const length = c.getLength();
  for (let i = 0; i <= N; i++) {
    const t = i / N, f = t * (pts.length - 1), q = Math.min(f | 0, pts.length - 2), u = f - q, e = i === 0 || i === N ? 0.02 : 1;
    const rx = mix(pts[q][3], pts[q + 1][3], u) * e, ry = mix(pts[q][4] ?? pts[q][3], pts[q + 1][4] ?? pts[q + 1][3], u) * e;
    const o = c.getPoint(t), T = c.getTangent(t), S = (side ? side.clone().addScaledVector(T, -side.dot(T)) : V().crossVectors(T, up)).normalize(), U = V().crossVectors(S, T);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, r = disp ? disp(o, a, t) : 1, p = o.clone().addScaledVector(S, Math.cos(a) * rx * r).addScaledVector(U, Math.sin(a) * ry * r);
      pos.push(p.x, p.y, p.z); uv.push(k / n, t * length);
      if (i && k < n) { const a0 = (i - 1) * (n + 1) + k, c0 = i * (n + 1) + k; idx.push(a0, c0, a0 + 1, a0 + 1, c0, c0 + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const normal = [...g.attributes.normal.array];
  for (let i = 0; i <= N; i++) { const a = i * (n + 1) * 3, b = a + n * 3; for (let k = 0; k < 3; k++) { const m = normal[a + k] + normal[b + k]; normal[a + k] = normal[b + k] = m / 2; } } // weld seam
  return { position: pos, normal, index: idx, uv };
}
function fromGeo(g) { return { position: [...g.attributes.position.array], normal: [...g.attributes.normal.array], uv: [...g.attributes.uv.array], index: [...g.index.array] }; }
function merge(list) {
  const out = {}, keys = Object.keys(list[0]).filter((k) => k !== 'index');
  for (const k of keys) out[k] = [];
  out.index = []; let base = 0;
  for (const g of list) { for (const k of keys) for (const v of g[k]) out[k].push(v); for (const i of g.index) out.index.push(i + base); base += g.position.length / 3; }
  return out;
}
const paint = (g, c) => { g.color = []; for (let i = 0; i < g.position.length; i += 3) g.color.push(...(typeof c === 'function' ? c(g.position[i], g.position[i + 1], g.position[i + 2]) : c)); return g; };
const move = (g, m) => { const n = new THREE.Matrix3().getNormalMatrix(m), v = V(); for (let i = 0; i < g.position.length; i += 3) { v.set(g.position[i], g.position[i + 1], g.position[i + 2]).applyMatrix4(m).toArray(g.position, i); v.set(g.normal[i], g.normal[i + 1], g.normal[i + 2]).applyMatrix3(n).normalize().toArray(g.normal, i); } return g; };
const at = (x, y, z, s = 1) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(s, s, s));

const parts = {}, skeletons = {};
/** weights(x, y, z) -> { boneName: weight } */
function skin(g, bones, weights) {
  g.skinIndex = []; g.skinWeight = [];
  const ids = Object.fromEntries(bones.map((b, i) => [b[0], i]));
  for (let i = 0; i < g.position.length; i += 3) {
    const w = Object.entries(weights(g.position[i], g.position[i + 1], g.position[i + 2])).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((a, b) => a + b[1], 0);
    for (let k = 0; k < 4; k++) { g.skinIndex.push(w[k] ? ids[w[k][0]] : 0); g.skinWeight.push(w[k] ? w[k][1] / sum : 0); }
  }
  return g;
}

/** Triangle budget per part. The run is seen from behind and a few metres away. */
const BUDGET = {
  dogBody: 13000, dogStrap: 3200, dogVest: 3600, dogHead: 7500, dogJaw: 1400, dogMouth: 400, dogNose: 1100,
  gnCoat: 5500, gnLeather: 2800, gnPants: 2000, gnBoots: 2200, gnSkin: 4800, gnHat: 3200, squirrel: 1800, rock: 1400, valley: 9000,
};
/** Drops triangles where the shape barely changes, then drops the vertices nobody uses. */
function simplify(g, triangles) {
  const count = g.position.length / 3;
  const [index] = MeshoptSimplifier.simplify(new Uint32Array(g.index), new Float32Array(g.position), 3, triangles * 3, 1);
  const map = new Int32Array(count).fill(-1), keep = [];
  g.index = Array.from(index, (i) => { if (map[i] < 0) { map[i] = keep.length; keep.push(i); } return map[i]; });
  for (const [k, arr] of Object.entries(g)) {
    if (k === 'index') continue;
    const n = arr.length / count, out = [];
    for (const i of keep) for (let c = 0; c < n; c++) out.push(arr[i * n + c]);
    g[k] = out;
  }
}

const shapes = {}; let combed;
/** Parts that go through Blender: written out by the first step, read back with their atlas by the last one. */
function viaBlender(name, g) {
  if (WHAT === 'shapes') { if (BUDGET[name]) simplify(g, BUDGET[name]); shapes[name] = { position: g.position, normal: g.normal, index: g.index }; return g; }
  combed ??= JSON.parse(fs.readFileSync(path.join(WORK, 'noha_uv.json'), 'utf8'));
  return combed[name];
}

function bakeModels() {
  // ======== NOHA, standing. Withers at height 1, facing -Z.
  const hd = [0, 1.285, -0.765], HS = 1.08;
  const earAt = (s, x, y, z) => [hd[0] + s * x * HS, hd[1] + y * HS, hd[2] + z * HS];
  const dog = [['hips', null, [0, 0.83, 0.40]], ['chest', 'hips', [0, 0.86, -0.05]], ['neck', 'chest', [0, 0.95, -0.42]], ['head', 'neck', [0, 1.25, -0.72]], ['tail1', 'hips', [0, 0.90, 0.55]], ['tail2', 'tail1', [0, 0.995, 0.68]]];
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    dog.push([`hind1${n}`, 'hips', [s * 0.08, 0.80, 0.42]], [`hind2${n}`, `hind1${n}`, [s * 0.112, 0.555, 0.35]], [`hind3${n}`, `hind2${n}`, [s * 0.1, 0.33, 0.56]], [`hind4${n}`, `hind3${n}`, [s * 0.098, 0.115, 0.52]]);
    dog.push([`fore1${n}`, 'chest', [s * 0.092, 0.84, -0.34]], [`fore2${n}`, `fore1${n}`, [s * 0.112, 0.585, -0.29]], [`fore3${n}`, `fore2${n}`, [s * 0.104, 0.30, -0.325]], [`fore4${n}`, `fore3${n}`, [s * 0.1, 0.105, -0.34]]);
    dog.push([`ear1${n}`, 'head', earAt(s, 0.062, 0.042, 0.01)], [`ear2${n}`, `ear1${n}`, earAt(s, 0.101, -0.015, 0.026)], [`ear3${n}`, `ear2${n}`, earAt(s, 0.105, -0.080, 0.030)]);
  }
  dog.push(['jaw', 'head', [0, hd[1] - 0.045, hd[2] - 0.03]]);
  dog.push(['tongue1', 'jaw', [0, hd[1] - 0.056 * HS, hd[2] - 0.208 * HS]], ['tongue2', 'tongue1', [0, hd[1] - 0.095 * HS, hd[2] - 0.233 * HS]]);
  skeletons.dog = dog;

  const torso = (x, y, z) => {
    let d = el(x, y, z, [0, 0.775, -0.2], [0.158, 0.235, 0.35]);
    d = smin(d, el(x, y, z, [0, 0.75, -0.45], [0.115, 0.165, 0.13]), 0.12);
    d = smin(d, rc(x, y, z, [0, 0.80, 0.08], [0, 0.835, 0.36], 0.142, 0.122), 0.13);
    d = smin(d, el(x, y, z, [0, 0.835, 0.43], [0.135, 0.142, 0.18]), 0.1);
    d = smin(d, rc(x, y, z, [0, 0.945, -0.3], [0, 0.915, 0.42], 0.062, 0.06), 0.09);
    d = smin(d, rc(x, y, z, [0, 0.90, -0.38], [0, 1.17, -0.62], 0.128, 0.087), 0.13);
    d = smin(d, rc(x, y, z, [0, 1.17, -0.62], [0, 1.25, -0.72], 0.087, 0.075), 0.05);
    const X = Math.abs(x);
    d = smin(d, el(X, y, z, [0.108, 0.86, -0.27], [0.040, 0.125, 0.072]), 0.045); // shoulder blade
    d = smin(d, rc(X, y, z, [0.050, 1.13, -0.555], [0.098, 0.88, -0.37], 0.040, 0.046), 0.05); // neck muscle
    d = smin(d, el(X, y, z, [0.074, 0.932, 0.34], [0.030, 0.028, 0.055]), 0.05); // hip bone
    return d + 0.0035 * Math.sin(z * 62 + y * 14) * Math.exp(-(((z + 0.02) / 0.17) ** 2) - ((y - 0.77) / 0.13) ** 2);
  };
  const toes = (d, X, y, z, p) => { for (const t of [-0.024, -0.008, 0.008, 0.024]) d = smin(d, rc(X, y, z, [p[0] + t * 0.7, p[1] + 0.002, p[2]], [p[0] + t, p[1] - 0.018, p[2] - 0.052 + Math.abs(t) * 0.6], 0.018, 0.0145), 0.012); return d; };
  const legs = (x, y, z) => {
    const X = Math.abs(x), hk = [0.112, 0.555, 0.35], hh = [0.1, 0.33, 0.56], ha = [0.098, 0.115, 0.52], hp = [0.098, 0.040, 0.485];
    let d = rc(X, y, z, [0.075, 0.80, 0.42], hk, 0.118, 0.068);
    d = smin(d, el(X, y, z, [0.100, 0.705, 0.385], [0.064, 0.165, 0.092]), 0.05); // front of the thigh
    d = smin(d, el(X, y, z, [0.090, 0.690, 0.492], [0.056, 0.150, 0.062]), 0.032); // back of the thigh, with the groove between both
    d = smin(d, el(X, y, z, [0.110, 0.485, 0.428], [0.036, 0.088, 0.046]), 0.035); // calf
    d = smin(d, rc(X, y, z, hk, hh, 0.062, 0.026), 0.05);
    d = smin(d, rc(X, y, z, [hk[0], 0.51, 0.42], [hh[0], 0.38, 0.535], 0.034, 0.016), 0.04);
    d = smin(d, el(X, y, z, [hh[0], hh[1], hh[2] + 0.008], [0.026, 0.034, 0.032]), 0.03);
    d = smin(d, rc(X, y, z, hh, ha, 0.026, 0.022), 0.025); d = toes(smin(d, rc(X, y, z, ha, hp, 0.024, 0.03), 0.03), X, y, z, hp);
    const fe = [0.112, 0.585, -0.29], fw = [0.104, 0.30, -0.325], fa = [0.1, 0.105, -0.34], fp = [0.1, 0.040, -0.365];
    let e = rc(X, y, z, [0.092, 0.84, -0.36], fe, 0.092, 0.05);
    e = smin(e, el(X, y, z, [0.120, 0.725, -0.265], [0.050, 0.120, 0.088]), 0.038);
    e = smin(e, rc(X, y, z, fe, fw, 0.05, 0.027), 0.035); e = smin(e, el(X, y, z, [0.116, 0.50, -0.295], [0.036, 0.07, 0.045]), 0.03);
    e = smin(e, el(X, y, z, fw, [0.029, 0.031, 0.031]), 0.02); e = smin(e, rc(X, y, z, fw, fa, 0.026, 0.022), 0.02);
    e = toes(smin(e, rc(X, y, z, fa, fp, 0.024, 0.03), 0.03), X, y, z, fp);
    return Math.min(d, e);
  };
  const tail = (x, y, z) => smin(rc(x, y, z, [0, 0.90, 0.55], [0, 0.995, 0.68], 0.034, 0.024), rc(x, y, z, [0, 0.995, 0.68], [0.01, 1.12, 0.76], 0.024, 0.011), 0.03);
  const near = (x, y, z, segs, soft) => { const w = segs.map(([n, a, b]) => [n, rc(x, y, z, a, b, 0, 0)]), m = Math.min(...w.map((e) => e[1])); return w.map(([n, d]) => [n, Math.exp(-(d - m) / soft)]); };
  const P = Object.fromEntries(dog.map((b) => [b[0], b[2]]));
  const dogW = (x, y, z) => {
    const w = {}, put = (n, v) => { w[n] = (w[n] || 0) + v; };
    if (y > 0.86 && z > 0.5) { const t = ss(0.52, 0.62, z), u = ss(0.64, 0.72, z); return { hips: 1 - t, tail1: t * (1 - u), tail2: t * u }; }
    const hd1 = ss(1.17, 1.26, y + (-0.7 - z) * 0.5) * (z < -0.5 ? 1 : 0), nk = z < -0.36 ? ss(0.88, 1.06, y - (z + 0.42) * 0.25) : 0;
    const front = 1 - ss(-0.12, 0.26, z), leg = Math.max(ss(0.0, 0.075, torso(x, y, z)), ss(0.62, 0.50, y));
    const s = x > 0 ? 'R' : 'L';
    const body = 1 - leg * (1 - nk);
    put('head', body * hd1); put('neck', body * (1 - hd1) * nk); put('chest', body * (1 - hd1) * (1 - nk) * front); put('hips', body * (1 - hd1) * (1 - nk) * (1 - front));
    const k = z > 0.08 ? 'hind' : 'fore', names = [1, 2, 3, 4].map((i) => `${k}${i}${s}`), pts = names.map((n) => P[n]);
    const end = [pts[3][0], 0.02, pts[3][2] - 0.07], segs = names.map((n, i) => [n, pts[i], pts[i + 1] || end]);
    const ws = near(x, y, z, segs, 0.016), sum = ws.reduce((a, b) => a + b[1], 0);
    for (const [n, v] of ws) put(n, ((1 - body) * v) / sum);
    return w;
  };
  const whole = (x, y, z) => smin(smin(torso(x, y, z), legs(x, y, z), 0.055), tail(x, y, z), 0.04);
  parts.dogBody = skin(viaBlender('dogBody', nets(whole, [-0.3, -0.02, -0.92], [0.3, 1.36, 0.86], 0.0105)), dog, dogW);
  const slab = (x, y, z, c, n, w) => Math.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - w, nz = (a, b) => { const l = Math.hypot(a, b); return [0, a / l, b / l]; };
  const shell = (t, ...ks) => (x, y, z) => { const b = smin(torso(x, y, z), legs(x, y, z), 0.055); let m = 1e9; for (const f of ks) m = Math.min(m, f(x, y, z)); return smax(smax(b - t, m, 0.008), -(b + 0.01), 0.005); };
  parts.dogStrap = skin(nets(shell(0.013, (x, y, z) => slab(x, y, z, [0, 0.8, -0.07], nz(0.05, 1), 0.026), (x, y, z) => Math.max(slab(x, y, z, [0, 0.86, -0.40], nz(-0.75, 0.66), 0.024), z + 0.15, -(z + 0.62)), (x, y, z) => Math.max(Math.abs(x) - 0.05, z, -z - 0.36, 0.85 - y)), [-0.24, 0.45, -0.72], [0.24, 1.1, 0.06], 0.0085), dog, dogW);
  const saddle = nets(shell(0.020, (x, y, z) => Math.max(z + 0.10, -z - 0.33, 0.80 - y + (z + 0.2) * 0.35)), [-0.24, 0.6, -0.5], [0.24, 1.1, 0.06], 0.0085);
  const collar = nets((x, y, z) => smax(smax(torso(x, y, z) - 0.013, slab(x, y, z, [0, 1.06, -0.515], nz(0.80, -0.72), 0.021), 0.008), -(torso(x, y, z) + 0.01), 0.005), [-0.2, 0.86, -0.72], [0.2, 1.24, -0.3], 0.008);
  parts.dogVest = skin(merge([saddle, collar]), dog, dogW);

  const headF = (x, y, z) => {
    const X = Math.abs(x);
    let d = el(x, y, z, [0, 0.002, 0.012], [0.083, 0.069, 0.105]);
    d = smin(d, el(X, y, z, [0.045, -0.028, -0.02], [0.036, 0.044, 0.062]), 0.04); d = smin(d, el(X, y, z, [0.038, 0.041, -0.060], [0.033, 0.022, 0.036]), 0.055);
    d = smin(d, rc(x, y, z, [0, 0, -0.095], [0, -0.006, -0.245], 0.043, 0.031), 0.045); d = smin(d, el(X, y, z, [0.023, -0.028, -0.183], [0.029, 0.041, 0.086]), 0.03);
    d = smin(d, el(X, y, z, [0.017, -0.022, -0.243], [0.021, 0.026, 0.028]), 0.02); d = smin(d, rc(x, y, z, [0, -0.022, 0.045], [0, -0.058, 0.115], 0.072, 0.062), 0.06);
    d = smax(d, -el(X, y, z, [0.063, 0.023, -0.083], [0.020, 0.0145, 0.021]), 0.012);
    return smax(d, -rc(x, y, z, [0, 0.062, -0.10], [0, 0.088, 0], 0.004, 0.006), 0.03);
  };
  const jawF = (x, y, z) => { const X = Math.abs(x); let j = rc(X, y, z, [0.026, -0.052, -0.04], [0.013, -0.072, -0.205], 0.022, 0.013); return smin(j, rc(x, y, z, [0, -0.060, -0.04], [0, -0.078, -0.19], 0.026, 0.013), 0.02); };
  const H = at(...hd, HS), rigid = (n) => () => ({ [n]: 1 });
  const lids = [];
  for (const s of [1, -1]) lids.push(loft([[s * 0.030, 0.026, -0.101, 0.0032], [s * 0.046, 0.0385, -0.0970, 0.0070], [s * 0.066, 0.0355, -0.0815, 0.0088], [s * 0.0745, 0.023, -0.063, 0.0055]], 8, 6), loft([[s * 0.030, 0.021, -0.101, 0.003], [s * 0.046, 0.0085, -0.0990, 0.0052], [s * 0.064, 0.0090, -0.0835, 0.0052], [s * 0.0735, 0.021, -0.066, 0.003]], 8, 6));
  for (const l of lids) delete l.uv;
  parts.dogHead = skin(viaBlender('dogHead', move(merge([nets(headF, [-0.12, -0.16, -0.31], [0.12, 0.11, 0.24], 0.0058), ...lids]), H)), dog, rigid('head'));
  parts.dogJaw = skin(viaBlender('dogJaw', move(nets(jawF, [-0.07, -0.12, -0.24], [0.07, -0.01, 0.0], 0.0055), H)), dog, rigid('jaw'));
  const mouth = nets((x, y, z) => el(x, y, z, [0, -0.057, -0.11], [0.031, 0.013, 0.085]), [-0.06, -0.08, -0.22], [0.06, 0, 0.0], 0.008);
  parts.dogMouth = skin(move(mouth, H), dog, rigid('jaw'));
  // Tongue: lies on the lower jaw, rolls over its front edge and hangs close to the chin
  const tongue = loft([[0, -0.046, -0.060, 0.0180, 0.0080], [0, -0.0415, -0.125, 0.0205, 0.0085], [0, -0.0460, -0.180, 0.0210, 0.0078], [0.001, -0.0525, -0.207, 0.0214, 0.0070], [0.002, -0.0640, -0.2245, 0.0220, 0.0066], [0.003, -0.0800, -0.2310, 0.0230, 0.0062], [0.004, -0.0980, -0.2330, 0.0232, 0.0057], [0.005, -0.1140, -0.2325, 0.0205, 0.0050], [0.0055, -0.1250, -0.2310, 0.0150, 0.0040], [0.0058, -0.1310, -0.2300, 0.0070, 0.0025]], 28, 4,
    (o, a) => 1 - 0.30 * Math.exp(-((Math.cos(a) / 0.20) ** 2)) * (Math.sin(a) > 0 ? 1 : 0), V(1, 0, 0)); // soft groove on the upper side
  delete tongue.uv;
  parts.dogTongue = skin(move(tongue, H), dog, (x, y, z) => { const t = ss(-0.198, -0.226, (z - hd[2]) / HS), u = ss(-0.080, -0.112, (y - hd[1]) / HS); return { jaw: 1 - t, tongue1: t * (1 - u), tongue2: t * u }; });
  parts.dogNose = skin(move(nets((x, y, z) => { const X = Math.abs(x); let d = el(x, y, z, [0, 0.002, -0.268], [0.0245, 0.020, 0.017]); d = smin(d, el(X, y, z, [0.013, -0.002, -0.272], [0.014, 0.014, 0.014]), 0.01); return smax(d, -rc(X, y, z, [0.011, -0.001, -0.292], [0.020, -0.004, -0.276], 0.0052, 0.0035), 0.004); }, [-0.035, -0.03, -0.3], [0.035, 0.03, -0.24], 0.0024), H), dog, rigid('head'));
  const eyes = [1, -1].map((s) => { const g = fromGeo(new THREE.SphereGeometry(0.0172, 24, 16)); return move(g, new THREE.Matrix4().makeTranslation(s * 0.0535, 0.0215, -0.0795).multiply(new THREE.Matrix4().makeRotationY(-s * 0.75 + Math.PI / 2))); });
  parts.dogEyes = skin(move(merge(eyes), H), dog, rigid('head'));
  // Ears hang down; three bones each let them bounce.
  const ears = [1, -1].map((s) => { const g = loft([[s * 0.050, 0.045, 0.008, 0.010, 0.028], [s * 0.083, 0.034, 0.014, 0.011, 0.052], [s * 0.098, -0.018, 0.022, 0.0095, 0.067], [s * 0.099, -0.080, 0.026, 0.008, 0.072], [s * 0.092, -0.140, 0.022, 0.0065, 0.057], [s * 0.085, -0.180, 0.015, 0.003, 0.020]], 20, 7, (o, a, t) => 1 + 0.05 * Math.sin(t * 9 + a * 2)); delete g.uv; return g; });
  parts.dogEars = skin(viaBlender('dogEars', move(merge(ears), H)), dog, (x, y) => { const s = x > 0 ? 'R' : 'L', q = (y - hd[1]) / HS, X = Math.abs(x) / HS, a = ss(0.056, 0.082, X), b = ss(0.015, -0.040, q), c = ss(-0.055, -0.105, q); return { head: 1 - a, [`ear1${s}`]: a * (1 - b), [`ear2${s}`]: a * b * (1 - c), [`ear3${s}`]: a * b * c }; });

  if (WHAT === 'shapes') {
    fs.mkdirSync(WORK, { recursive: true });
    fs.writeFileSync(path.join(WORK, 'noha_shapes.json'), JSON.stringify({ headAt: hd, headScale: HS, parts: shapes }));
    return console.log('shapes: ' + Object.entries(shapes).map(([n, g]) => `${n} ${g.index.length / 3}`).join(', '));
  }

  // ======== THE GNOME, standing, hands forward on the leash
  const gn = [['pelvis', null, [0, 0.40, 0.02]], ['spine', 'pelvis', [0, 0.56, 0.02]], ['ghead', 'spine', [0, 0.92, 0.02]], ['hat1', 'ghead', [0, 1.20, 0.04]], ['hat2', 'hat1', [0.03, 1.34, 0.12]]];
  for (const [n, s] of [['L', -1], ['R', 1]]) gn.push([`arm1${n}`, 'spine', [s * 0.135, 0.845, 0.02]], [`arm2${n}`, `arm1${n}`, [s * 0.215, 0.70, -0.10]], [`leg1${n}`, 'pelvis', [s * 0.085, 0.38, 0.02]], [`leg2${n}`, `leg1${n}`, [s * 0.098, 0.215, 0.0]]);
  skeletons.gnome = gn;
  const G = Object.fromEntries(gn.map((b) => [b[0], b[2]])), handAt = [0.05, 0.735, -0.33];
  const trunk = (x, y, z) => {
    const a = Math.atan2(x, z - 0.02), low = clamp((0.62 - y) / 0.34); let d = rc(x, y, z, [0, 0.80, 0.02], [0, 0.40, 0.02], 0.150, 0.200);
    d -= low * low * (0.020 + 0.018 * Math.sin(a * 9 + y * 7) + 0.009 * Math.sin(a * 17 + 2));
    return smax(d, 0.25 + 0.018 * Math.sin(a * 5) - y, 0.015);
  };
  const coat = (x, y, z) => {
    const X = Math.abs(x); let d = smin(trunk(x, y, z), rc(X, y, z, [0.135, 0.845, 0.02], [0.215, 0.70, -0.10], 0.075, 0.066), 0.06);
    d = smin(d, rc(X, y, z, [0.215, 0.70, -0.10], [0.075, 0.735, -0.26], 0.066, 0.054), 0.03);
    return d + 0.0055 * Math.sin((y * 2.2 + z * 3 + x * 1.4) * 30 + 4 * vn(x * 9 + 50, y * 9, z * 9 + 50)) * (X > 0.15 ? 1 : 0.35) + 0.012 * (fb(x * 9 + 50, y * 9, z * 9 + 50, 3) - 0.45);
  };
  const coatW = (x, y, z) => {
    const s = x > 0 ? 'R' : 'L', arm = y > 0.55 ? ss(0.0, 0.05, trunk(x, y, z)) : 0, up = ss(0.42, 0.66, y), leg = ss(0.42, 0.26, y) * 0.45, sd = ss(-0.07, 0.07, x);
    const e = near(Math.abs(x), y, z, [['arm1', [0.135, 0.845, 0.02], [0.215, 0.70, -0.10]], ['arm2', [0.215, 0.70, -0.10], handAt]], 0.02), t = e[0][1] + e[1][1], b = 1 - arm;
    return { spine: b * up, pelvis: b * (1 - up) * (1 - leg), leg1R: b * (1 - up) * leg * sd, leg1L: b * (1 - up) * leg * (1 - sd), [`arm1${s}`]: (arm * e[0][1]) / t, [`arm2${s}`]: (arm * e[1][1]) / t };
  };
  parts.gnCoat = skin(nets(coat, [-0.36, 0.18, -0.36], [0.36, 1.0, 0.28], 0.0135), gn, coatW);
  const over = (t, k) => (x, y, z) => smax(smax(coat(x, y, z) - t, k(x, y, z), 0.006), -(coat(x, y, z) + 0.01), 0.005);
  const belt = nets(over(0.012, (x, y, z) => slab(x, y, z, [0, 0.545, 0.02], [0, 1, 0], 0.026)), [-0.3, 0.46, -0.28], [0.3, 0.64, 0.3], 0.0095);
  const strap = nets(over(0.011, (x, y, z) => Math.max(Math.abs(x * 0.72 + (y - 0.72) * 0.69) - 0.018, Math.abs(x) - 0.24, -z - 0.02)), [-0.28, 0.42, -0.1], [0.28, 1.0, 0.28], 0.0095);
  const bag = nets((x, y, z) => { const q = [Math.abs(x - 0.215) - 0.045, Math.abs(y - 0.45) - 0.075, Math.abs(z - 0.06) - 0.09]; return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.022 + 0.006 * fb(x * 20 + 9, y * 20, z * 20 + 9, 3); }, [0.1, 0.32, -0.1], [0.32, 0.58, 0.22], 0.0095);
  parts.gnLeather = skin(merge([belt, strap, bag]), gn, (x, y) => { const u = ss(0.42, 0.66, y); return { spine: u, pelvis: 1 - u }; });
  const legW = (x, y) => { const s = x > 0 ? 'R' : 'L', t = ss(0.255, 0.175, y); return { [`leg1${s}`]: 1 - t, [`leg2${s}`]: t }; };
  parts.gnPants = skin(nets((x, y, z) => { const X = Math.abs(x); let d = rc(X, y, z, G.leg1R, G.leg2R, 0.085, 0.066); d = smin(d, rc(X, y, z, G.leg2R, [0.1, 0.11, 0.01], 0.066, 0.058), 0.03); return d + 0.006 * Math.sin(y * 90 + x * 30) + 0.008 * (fb(x * 14 + 9, y * 14, z * 14 + 9, 3) - 0.4); }, [-0.22, 0.05, -0.14], [0.22, 0.5, 0.16], 0.011), gn, legW);
  parts.gnBoots = skin(nets((x, y, z) => { const X = Math.abs(x); let d = rc(X, y, z, [0.1, 0.165, 0.008], [0.1, 0.06, 0.015], 0.066, 0.056); d = smin(d, el(X, y, z, [0.104, 0.050, -0.075], [0.058, 0.048, 0.115]), 0.045); d = smax(d, 0.006 - y, 0.01); const c = Math.max(Math.abs(y - 0.18) - 0.018, Math.hypot(X - 0.1, z - 0.008) - 0.080); return Math.min(d, c) + 0.005 * (fb(x * 24 + 9, y * 24, z * 24 + 9, 3) - 0.4); }, [-0.22, -0.01, -0.22], [0.22, 0.23, 0.12], 0.0095), gn, (x) => ({ [`leg2${x > 0 ? 'R' : 'L'}`]: 1 }));
  const hands = nets((x, y, z) => { const s = x > 0 ? 1 : -1, o = [s * 0.040, 0.735 + s * 0.012, -0.325 - s * 0.012]; let h = el(x, y, z, o, [0.034, 0.042, 0.032]); for (let i = 0; i < 4; i++) { const f = -0.030 + i * 0.02; h = smin(h, rc(x, y, z, [o[0] + s * 0.012, o[1] + f, o[2] - 0.026], [o[0] - s * 0.024, o[1] + f, o[2] - 0.030], 0.0115, 0.0105), 0.008); } return smin(h, rc(x, y, z, [o[0] + s * 0.045, o[1], o[2] + 0.055], o, 0.034, 0.03), 0.02); }, [-0.14, 0.66, -0.41], [0.14, 0.81, -0.22], 0.0065);
  skin(hands, gn, (x) => ({ [`arm2${x > 0 ? 'R' : 'L'}`]: 1 }));
  const face = nets((x, y, z) => { const X = Math.abs(x); let d = el(x, y, z, [0, 1.045, 0.02], [0.108, 0.125, 0.122]); d = smin(d, rc(x, y, z, [0, 0.90, 0.015], [0, 1.0, 0.017], 0.06, 0.06), 0.04); d = smin(d, el(X, y, z, [0.128, 1.035, 0.02], [0.017, 0.046, 0.03]), 0.015); d = smin(d, rc(X, y, z, [0.130, 1.06, 0.025], [0.158, 1.105, 0.057], 0.012, 0.004), 0.02); return smin(d, el(x, y, z, [0, 1.03, -0.11], [0.026, 0.03, 0.035]), 0.02); }, [-0.19, 0.84, -0.16], [0.19, 1.2, 0.17], 0.0085);
  parts.gnSkin = merge([hands, skin(face, gn, rigid('ghead'))]);
  const hp = [[0, 1.105, 0.022], [0, 1.24, 0.045], [0.03, 1.35, 0.13], [0.075, 1.37, 0.24], [0.11, 1.30, 0.32]], hr = [0.142, 0.108, 0.070, 0.040, 0.014];
  parts.gnHat = skin(nets((x, y, z) => { let d = 1e9; for (let i = 0; i < 4; i++) d = smin(d, rc(x, y, z, hp[i], hp[i + 1], hr[i], hr[i + 1]), 0.035); d += 0.0045 * Math.sin((y + z * 0.75 + x * 0.3) * 55 + 7 * vn(x * 9 + 9, y * 9, z * 9 + 9)) * clamp((y - 1.14) * 7) + 0.012 * (fb(x * 11 + 9, y * 11, z * 11 + 9, 3) - 0.45); d = smax(d, 1.085 - y, 0.012); const br = Math.max(Math.abs(y - 1.103) - 0.020, Math.abs(Math.hypot(x, z - 0.022) - 0.142) - 0.020); return smin(d, br - 0.006, 0.014); }, [-0.22, 1.04, -0.18], [0.22, 1.48, 0.38], 0.0095), gn, (x, y, z) => { const a = ss(1.15, 1.25, y + Math.max(0, z - 0.08)), b = ss(0.10, 0.18, z) * ss(1.2, 1.28, y + z * 0.4); return { ghead: 1 - a, hat1: a * (1 - b), hat2: a * b }; });
  const strands = [];
  for (let i = 0; i < 520; i++) {
    const a = RR(-2.75, 2.75), top = RR(0.955, 1.085), beard = Math.abs(a) > 1.55, r = 0.113 * Math.sqrt(Math.max(0.2, 1 - ((top - 1.045) / 0.135) ** 2)), x = Math.sin(a) * r, z = 0.02 + Math.cos(a) * r * 1.1;
    const l = beard ? RR(0.10, 0.23) : RR(0.07, 0.17), sw = RR(-0.02, 0.02);
    const g = loft([[x, top, z, 0.0030], [x * 1.16 + sw * 0.4, top - l * 0.38, z + (beard ? 0.012 : 0.022), 0.0036], [x * (beard ? 1.17 : 1.14) + sw, top - l * 0.75, z + 0.045, 0.0028], [x * 1.05 + sw * 2.2, top - l, z + 0.08 + RR(0, 0.05), 0.0006]], 3, 2); delete g.uv; strands.push(g);
  }
  parts.gnHair = skin(merge(strands), gn, rigid('ghead'));

  // ======== SQUIRREL
  const fur = [0.42, 0.15, 0.045], cream = [0.8, 0.66, 0.5];
  const sq = nets((x, y, z) => { const X = Math.abs(x); let d = rc(x, y, z, [0, 0.075, 0.06], [0, 0.10, -0.06], 0.052, 0.042); d = smin(d, el(x, y, z, [0, 0.135, -0.115], [0.030, 0.031, 0.042]), 0.03); d = smin(d, rc(X, y, z, [0.018, 0.155, -0.10], [0.022, 0.185, -0.095], 0.010, 0.004), 0.008); d = smin(d, rc(X, y, z, [0.035, 0.06, 0.06], [0.04, 0.015, 0.03], 0.028, 0.012), 0.02); d = smin(d, rc(X, y, z, [0.028, 0.08, -0.07], [0.03, 0.015, -0.10], 0.014, 0.009), 0.015); d = smin(d, rc(x, y, z, [0, 0.08, 0.10], [0, 0.13, 0.17], 0.018, 0.038), 0.02); d = smin(d, rc(x, y, z, [0, 0.13, 0.17], [0, 0.20, 0.24], 0.038, 0.042), 0.02); return smin(d, rc(x, y, z, [0, 0.20, 0.24], [0, 0.22, 0.32], 0.042, 0.012), 0.02) + 0.004 * (vn(x * 90 + 9, y * 90, z * 40 + 9) - 0.5); }, [-0.09, -0.01, -0.18], [0.09, 0.27, 0.35], 0.0085);
  parts.squirrel = paint(sq, (x, y, z) => (z < -0.12 && Math.abs(x) > 0.02 && y > 0.135 && y < 0.15 ? [0.01, 0.01, 0.01] : mix3(cream, fur, ss(0.04, 0.075, y + Math.max(0, z) * 0.3)).map((c) => c * (0.7 + 0.5 * vn(x * 60 + 9, y * 60, z * 30 + 9)))));

  // ======== OBSTACLES
  const bark = (o, a) => 1 + 0.13 * (vn(o.x * 3 + 20, Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9) - 0.5) + 0.06 * Math.sin(a * 7 + o.x * 2);
  parts.log = merge([loft([[-2.75, 0.24, 0.03, 0.26], [-1.2, 0.25, -0.02, 0.25], [0.6, 0.25, 0.02, 0.235], [2.7, 0.25, 0, 0.215]], 22, 10, bark), loft([[-1.0, 0.36, 0, 0.06], [-1.12, 0.62, 0.06, 0.045], [-1.05, 0.78, 0.02, 0.016]], 8, 5, bark), loft([[1.3, 0.34, 0.05, 0.05], [1.42, 0.52, 0.16, 0.035], [1.40, 0.62, 0.2, 0.012]], 8, 5, bark)]);
  const vb = (o, a) => 1 + 0.16 * (vn(Math.cos(a) * 2 + o.x * 2 + 30, o.y * 1.5, Math.sin(a) * 2 + 9) - 0.5) + 0.09 * Math.sin(a * 5 + o.y * 1.2);
  parts.branch = merge([loft([[-3.35, -0.3, 0, 0.55], [-3.32, 0.35, 0, 0.32], [-3.3, 1.3, 0, 0.26], [-3.4, 3.2, 0, 0.21], [-3.3, 5, 0, 0.10]], 20, 10, vb), loft([[-3.3, 1.25, 0, 0.17], [-2.2, 1.42, 0.03, 0.135], [-0.6, 1.36, -0.02, 0.115], [1.2, 1.40, 0.02, 0.09], [2.9, 1.52, 0, 0.03]], 14, 9, bark), loft([[0.5, 1.4, 0, 0.05], [0.9, 1.75, 0.1, 0.035], [1.5, 2.0, 0.12, 0.01]], 7, 5, bark), loft([[-1.4, 1.42, 0, 0.055], [-1.0, 1.85, -0.1, 0.035], [-0.7, 2.2, -0.1, 0.01]], 7, 5, bark)]);
  parts.sapling = loft([[0, -0.2, 0, 0.34], [0.01, 0.2, 0, 0.21], [0.03, 1.1, 0, 0.165], [-0.02, 2.4, 0.03, 0.13], [0.04, 3.6, 0, 0.05]], 18, 10, vb);
  const boxy = (w, h, d, x, y, z) => { const g = fromGeo(new THREE.BoxGeometry(w, h, d, 10, 4, 6).toNonIndexed ? new THREE.BoxGeometry(w, h, d, 10, 4, 6) : 0); for (let i = 0; i < g.position.length; i += 3) { const n = 0.02 * (vn(g.position[i] * 7 + 9, g.position[i + 1] * 7 + 9, g.position[i + 2] * 7 + 9) - 0.5); for (let k = 0; k < 3; k++) g.position[i + k] = g.position[i + k] * (1 + n) + [x, y, z][k]; } return g; };
  parts.bench = merge([boxy(1.45, 0.11, 0.46, 0, 0.44, 0), boxy(0.19, 0.42, 0.38, -0.46, 0.2, 0), boxy(0.19, 0.42, 0.38, 0.46, 0.2, 0)]);
  parts.rock = nets((x, y, z) => { let d = el(x, y, z, [0, 0.45, 0], [0.62, 0.80, 0.42]); d = smin(d, el(x, y, z, [0.3, 0.2, 0.05], [0.42, 0.5, 0.42]), 0.1); return smax(d + 0.22 * (fb(x * 1.7 + 20, y * 1.7 + 20, z * 1.7 + 20, 4) - 0.45) + 0.05 * Math.abs(vn(x * 6 + 9, y * 6 + 9, z * 6 + 9) - 0.5), -0.1 - y, 0.02); }, [-0.95, -0.12, -0.65], [0.95, 1.45, 0.65], 0.045);
  const tube = (r0, r1, y0, y1) => { const g = fromGeo(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true)); for (let i = 1; i < g.position.length; i += 3) g.position[i] += (y0 + y1) / 2; return g; };
  const torus = (r, t, y) => { const g = new THREE.TorusGeometry(r, t, 8, 28); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return fromGeo(g); };
  const post = (x) => { const g = new THREE.CylinderGeometry(0.035, 0.035, 1.25, 10); g.translate(x, 0.62, 0); return fromGeo(g); };
  parts.bin = merge([tube(0.27, 0.33, 0.35, 1.15), torus(0.33, 0.028, 1.15), torus(0.27, 0.02, 0.36), post(-0.38), post(0.38)]);

  // ======== TREES: trunk plus leaf cards with rounded normals
  function cards(list, n, size, spread, tone) {
    const g = { position: [], normal: [], uv: [], color: [], index: [] };
    for (const [cx, cy, cz, cr] of list) for (let i = 0; i < n; i++) {
      const u = V(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(), q = cr * (0.5 + 0.55 * R()), c = V(cx + u.x * q, cy + u.y * q * spread, cz + u.z * q), nn = u.clone().multiplyScalar(0.8).add(V(0, 0.5, 0)).normalize();
      const m = new THREE.Quaternion().setFromEuler(new THREE.Euler(RR(0, 6), RR(0, 6), RR(0, 6))), s = size * RR(0.7, 1.3) / 2, col = mix3([0.10, 0.17, 0.028], [0.30, 0.25, 0.045], clamp(tone + R() * 0.35)).map((v) => v * RR(0.75, 1.3) * (0.5 + 0.5 * (u.y + 1) / 1.3)), b = g.position.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = V(x * s, y * s, 0).applyQuaternion(m).add(c); g.position.push(p.x, p.y, p.z); g.normal.push(nn.x, nn.y, nn.z); g.uv.push((x + 1) / 2, (y + 1) / 2); g.color.push(...col); }
      g.index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return g;
  }
  [[7, 2.4, 0.05], [8.6, 2.9, 0.22]].forEach(([h, sp, tone], k) => {
    const r = h * 0.032, lean = RR(-0.3, 0.3), tr = [loft([[0, -0.4, 0, r * 2.4], [0.02, h * 0.06, 0, r * 1.35], [lean * 0.4, h * 0.28, 0, r * 1.05], [lean, h * 0.58, 0.1, r * 0.72], [lean * 1.4, h * 0.86, 0, r * 0.2]], 14, 7, vb)], cl = [];
    for (let b = 0; b < 12; b++) { const a = b * 2.4, t = 0.36 + 0.48 * (b / 12), L = sp * (1.1 - t * 0.55) * RR(0.8, 1.1), X = lean * t * 1.4, Y = h * t, ex = X + Math.cos(a) * L, ez = Math.sin(a) * L, ey = Y + h * RR(0.08, 0.2); tr.push(loft([[X, Y, 0, r * 0.42], [X + Math.cos(a) * L * 0.5, Y + h * 0.035, Math.sin(a) * L * 0.5, r * 0.24], [ex, ey, ez, r * 0.05]], 6, 4, vb)); for (const q of [0.68, 1.0]) cl.push([X + (ex - X) * q, Y + (ey - Y) * q + 0.15, ez * q, sp * RR(0.32, 0.46)]); }
    parts[`trunk${k}`] = merge(tr); parts[`leaves${k}`] = cards(cl, 26, 0.72, 0.75, tone);
  });
  parts.saplingLeaves = cards([[0, 3.2, 0, 0.75], [0.5, 2.9, 0.2, 0.5], [-0.5, 2.95, -0.1, 0.5], [0, 3.8, 0, 0.5]], 34, 0.5, 0.8, 0.12);
  parts.branchLeaves = cards([[-0.4, 1.75, 0, 0.32], [0.9, 1.72, 0.05, 0.34], [1.9, 1.62, 0, 0.36], [2.7, 1.6, 0, 0.34], [-1.5, 1.8, 0, 0.3], [-3.3, 5, 0, 1.3], [-2.6, 4.5, 0.4, 0.9], [-4.1, 4.5, -0.3, 0.9]], 34, 0.42, 0.6, 0.1);

  // ======== GRASS PATCH, 4 x 4 m
  { const g = { position: [], normal: [], color: [], index: [] };
    for (let i = 0; i < 1500; i++) { const x = RR(-2, 2), z = RR(-2, 2), pa = vn(x * 1.2 + 9, z * 1.2 + 9, 1), h = RR(0.12, 0.30) * (0.6 + 0.9 * pa), w = RR(0.007, 0.013), a = RR(0, 6.28), ca = Math.cos(a), sa = Math.sin(a), bend = RR(0.2, 0.6) * h, b = g.position.length / 3, col = mix3([0.12, 0.20, 0.035], [0.30, 0.29, 0.08], R() ** 2 * 0.9).map((v) => v * RR(0.8, 1.3));
      for (const [q, t] of [[-1, 0], [1, 0], [-0.75, 0.55], [0.75, 0.55], [0, 1]]) { g.position.push(x + ca * w * q - sa * bend * t * t, h * t, z + sa * w * q + ca * bend * t * t); g.normal.push(-sa * 0.3, 0.9, ca * 0.3); const k = 0.25 + 0.95 * t; g.color.push(col[0] * k, col[1] * k, col[2] * k); }
      g.index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); }
    parts.grass = g; }

  // ======== VALLEY, light and haze painted into the vertices (always far away)
  { const N = 220, M = 74, SUN = V(-0.42, 0.36, -0.83).normalize(), haze = [0.62, 0.47, 0.40];
    const hgt = (x, z) => { const d = Math.hypot(x, z); let rd = 0, a = 1, f = 0.0016; for (let i = 0; i < 6; i++) { rd += a * (1 - Math.abs(vn(x * f + 31, z * f + 17, i) * 2 - 1)); f *= 2.05; a *= 0.48; } const w = clamp((d - 620) / 900); return -95 + rd * rd * 78 * w * w * (3 - 2 * w) + 18 * vn(x * 0.01 + 90, z * 0.01 + 90, 4) * (1 - w); };
    const g = { position: [], normal: [], index: [] };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = Math.PI * (0.98 + (i / N) * 1.04), d = 90 * (2900 / 90) ** (j / M), x = Math.cos(a) * d, z = Math.sin(a) * d; g.position.push(x, hgt(x, z), z); if (i < N && j < M) { const k = j * (N + 1) + i; g.index.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3)); bg.setIndex(g.index); bg.computeVertexNormals(); g.normal = [...bg.attributes.normal.array];
    const lit = (x, y, z, n, c) => { const d = Math.hypot(x, z), l = 0.35 + 1.7 * Math.max(0, n.dot(SUN)), f = 1 - Math.exp(-((d * 0.00040) ** 1.2)); return mix3(c.map((v) => v * l), haze, f); };
    g.color = []; const n = V();
    for (let i = 0; i < g.position.length; i += 3) { n.set(g.normal[i], g.normal[i + 1], g.normal[i + 2]); if (n.y < 0) n.negate(); const [x, y, z] = g.position.slice(i, i + 3); g.color.push(...lit(x, y, z, n, mix3([0.045, 0.075, 0.025], [0.14, 0.13, 0.055], ss(0.35, 0.6, fb(x * 0.012 + 90, z * 0.012 + 90, 0, 4))))); }
    parts.valley = { position: g.position, color: g.color, index: g.index };
    const c = { position: [], color: [], index: [] }, cols = [[0.55, 0.35, 0.24], [0.45, 0.17, 0.10], [0.68, 0.58, 0.47], [0.36, 0.25, 0.20]];
    for (let i = 0; i < 2600; i++) { const a = RR(Math.PI * 1.05, Math.PI * 1.9), d = RR(260, 850), x = Math.cos(a) * d, z = Math.sin(a) * d, tall = vn(x * 0.012 + 90, z * 0.012 + 90, 9) > 0.62 && R() > 0.5, h = tall ? RR(24, 62) : RR(5, 13), w = RR(5, 11), y = hgt(x, z) - 2, k = cols[i % 4].map((v) => v * RR(0.7, 1.15));
      for (const [nn, u, v] of [[V(1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)]]) { const b = c.position.length / 3, col = lit(x, y, z, nn, k); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = V(x, y + h / 2, z).addScaledVector(nn, nn.y ? h / 2 : w / 2).addScaledVector(u, (p * w) / 2).addScaledVector(v, (q * (v.y ? h : w)) / 2); c.position.push(o.x, o.y, o.z); c.color.push(...col); } c.index.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    parts.city = c; }

  for (const [name, triangles] of Object.entries(BUDGET)) if (!combed[name]) simplify(parts[name], triangles);
  const manifest = { skeletons, headAt: hd, headScale: HS, parts: {} }, chunks = []; let off = 0, tris = 0;
  const T = { index: Uint32Array, skinIndex: Uint8Array, skinWeight: Float32Array };
  for (const [name, g] of Object.entries(parts)) {
    manifest.parts[name] = {}; tris += g.index.length / 3;
    for (const [k, arr] of Object.entries(g)) { let A = T[k] || Float32Array; if (k === 'index' && g.position.length / 3 < 65536) A = Uint16Array; const b = Buffer.from(new A(arr).buffer), pad = (4 - (b.length % 4)) % 4; manifest.parts[name][k] = [A.name, off, arr.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; }
  }
  fs.writeFileSync(path.join(OUT, 'models.bin'), Buffer.concat(chunks));
  fs.writeFileSync(path.join(OUT, 'models.json'), JSON.stringify(manifest));
  console.log(`models: ${Object.keys(parts).length} parts, ${(off / 1e6).toFixed(1)} MB; triangles: ` + Object.entries(parts).map(([n, g]) => `${n} ${g.index.length / 3}`).join(', '));
}

// ---------- textures
const srgb = (c) => { c = clamp(c); return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055); };
async function surface(name, n, sizeM, f, { rough = false } = {}) {
  const H = new Float32Array(n * n), col = Buffer.alloc(n * n * 3), ro = Buffer.alloc(n * n * 3), nm = Buffer.alloc(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = f(i / n, j / n), k = j * n + i; H[k] = r.h; for (let q = 0; q < 3; q++) { col[k * 3 + q] = srgb(r.c[q]); ro[k * 3 + q] = 255 * clamp(r.r ?? 0.9); } }
  const s = n / sizeM;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (H[j * n + ((i + 1) % n)] - H[j * n + ((i + n - 1) % n)]) * s / 2, dy = (H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]) * s / 2, l = Math.hypot(dx, dy, 1), k = (j * n + i) * 3; nm[k] = 127.5 + (127.5 * -dx) / l; nm[k + 1] = 127.5 + (127.5 * dy) / l; nm[k + 2] = 127.5 + 127.5 / l; }
  const save = (b, tag, q) => sharp(b, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: q }).toFile(path.join(OUT, `${name}_${tag}.webp`));
  await Promise.all([save(col, 'color', 82), save(nm, 'normal', 86), rough ? save(ro, 'rough', 78) : null]);
}
async function bakeTextures() {
  const jobs = [];
  jobs.push(surface('path', 1536, 5, (u, v) => {
    const X = u * 8, Y = v * 8, i = Math.floor(X), j = Math.floor(Y), ax = Math.abs(X - i - 0.5), ay = Math.abs(Y - j - 0.5);
    const oct = Math.max(Math.max(ax, ay) - 0.487, (ax + ay) * 0.7071 - 0.545), gx = X + 0.5 - Math.floor(X + 0.5) - 0.5, gy = Y + 0.5 - Math.floor(Y + 0.5) - 0.5, dia = (Math.abs(gx) + Math.abs(gy)) * 0.7071 - 0.142, d = dia < 0;
    const joint = ss(0.004, 0.03, d ? -dia : -oct), a = d ? wrap(Math.floor(X + 0.5), 8) + 40 : i, b = d ? wrap(Math.floor(Y + 0.5), 8) + 40 : j, r1 = hash(a, b, 1), r2 = hash(a, b, 7);
    const n = pf(u, v, 32, 4, 1), m = pf(u, v, 160, 3, 2), big = pf(u, v, 5, 4, 3);
    let c = mix3([0.40, 0.155, 0.08], [0.50, 0.25, 0.145], r1); c = mix3(c, [0.29, 0.18, 0.13], r2 * 0.55).map((q) => q * (0.55 + 0.9 * n) * (0.8 + 0.45 * m)); if (d) c = mix3(c, [0.24, 0.10, 0.06], 0.5);
    c = mix3([0.075, 0.06, 0.042].map((q) => q * (0.6 + 0.9 * m)), c, joint); const moss = ss(0.52, 0.68, big + 0.16 * (1 - joint)); c = mix3(c, [0.07, 0.10, 0.025].map((q) => q * (0.6 + m)), moss * 0.45);
    const wet = ss(0.54, 0.64, pf(u, v, 4, 4, 9)); return { c: c.map((q) => q * (1 - 0.35 * wet)), h: joint * 0.010 + m * 0.004 * (1 - wet * 0.7) + n * 0.005 + (r1 - 0.5) * 0.004 * joint, r: mix(0.92, 0.42, wet * joint) };
  }, { rough: true }));
  jobs.push(surface('ground', 1024, 4, (u, v) => { const n = pf(u, v, 5, 4, 5), m = pf(u, v, 60, 4, 6), s = pf(u, v, 160, 2, 7, 40); return { c: mix3([0.05, 0.085, 0.018], [0.14, 0.115, 0.05], ss(0.45, 0.65, n)).map((q) => q * (0.45 + 1.1 * m) * (0.7 + 0.6 * s)), h: m * 0.03 }; }));
  jobs.push(surface('bark', 1024, 1.4, (u, v) => { const n = pf(u, v, 8, 4, 8, 3), r = Math.abs(pf(u, v, 16, 2, 9, 4) - 0.5) * 3.2, m = pf(u, v, 90, 3, 10, 50), ms = ss(0.48, 0.64, pf(u, v, 4, 4, 11)), k = clamp(r); let c = mix3([0.05, 0.033, 0.022], [0.25, 0.18, 0.125], k * 0.75 + m * 0.3); c = mix3(c, [0.075, 0.10, 0.028].map((q) => q * (0.5 + m)), ms * 0.65); return { c: c.map((q) => q * (0.5 + n)), h: k * 0.035 + m * 0.008 }; }));
  jobs.push(surface('stone', 1024, 1.6, (u, v) => { const n = pf(u, v, 6, 5, 12), m = pf(u, v, 60, 4, 13), ms = ss(0.52, 0.66, pf(u, v, 4, 4, 14)); return { c: mix3([0.27, 0.25, 0.22].map((q) => q * (0.35 + 0.9 * n + 0.4 * m)), [0.06, 0.09, 0.02], ms * 0.6), h: n * 0.03 + m * 0.008 }; }));
  // leaf cluster with alpha
  { const n = 512, b = Buffer.alloc(n * n * 4); for (let i = 0; i < n * n; i++) { b[i * 4] = 150; b[i * 4 + 1] = 150; b[i * 4 + 2] = 150; }
    for (let i = 0; i < 17; i++) { const cx = 256 + Math.cos(i * 2.4) * Math.sqrt(i) * 46, cy = 256 + Math.sin(i * 2.4) * Math.sqrt(i) * 46, a = i * 2.1, l = 66, w = 30, base = 165 + ((i * 53) % 75);
      for (let y = Math.max(0, (cy - l) | 0); y < Math.min(n, cy + l); y++) for (let x = Math.max(0, (cx - l) | 0); x < Math.min(n, cx + l); x++) { const dx = x - cx, dy = y - cy, p = dx * Math.cos(a) + dy * Math.sin(a), q = -dx * Math.sin(a) + dy * Math.cos(a), t = q / l, W = w * (1 - t * t) ** 1.2 * (1 - 0.25 * t); if (Math.abs(t) >= 1 || Math.abs(p) > W) continue; const vein = Math.min(1, Math.abs(p) / 2.2) * (0.86 + 0.14 * Math.min(1, Math.abs(Math.sin(q * 0.16 + Math.abs(p) * 0.12)) * 3)), k = (y * n + x) * 4, c = base * vein; b[k] = c; b[k + 1] = c; b[k + 2] = c; b[k + 3] = 255; } }
    jobs.push(sharp(b, { raw: { width: n, height: n, channels: 4 } }).webp({ quality: 85, alphaQuality: 95 }).toFile(path.join(OUT, 'leaf.webp'))); }
  // sky, 360 degrees
  { const w = 2048, h = 1024, b = Buffer.alloc(w * h * 3), S = V(-0.42, 0.36, -0.83).normalize(), aces = (x) => clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const th = ((j + 0.5) / h) * Math.PI, ph = ((i + 0.5) / w - 0.5) * 2 * Math.PI, y = Math.cos(th), x = Math.sin(th) * Math.cos(ph), z = Math.sin(th) * Math.sin(ph), H = Math.max(y, 0), c = Math.max(0, x * S.x + y * S.y + z * S.z);
      let col = mix3([0.95, 0.50, 0.24], [0.06, 0.19, 0.50], ss(0, 0.42, H) ** 0.6); col = col.map((q, k) => q + [1, 0.5, 0.2][k] * c ** 9 * 0.5 + [1, 0.78, 0.5][k] * c ** 70 * 2 + [1, 0.9, 0.7][k] * ss(0.999, 0.9996, c) * 20);
      if (H > 0.015) { const X = x / (y + 0.13) + 60, Z = z / (y + 0.13) + 60, f = (a, d) => fb(a * 1.15 + 3, d * 1.15 + 1, 1, 6), n = f(X, Z) + 0.35 * fb(X * 4, Z * 4, 4, 4) - 0.17, m = ss(0.47, 0.78, n) * ss(0.02, 0.16, H), lit = clamp((n - f(X + S.x * 0.12, Z + S.z * 0.12)) * 3 + 0.35); col = mix3(col, mix3([0.42, 0.38, 0.46], [1.15, 0.82, 0.58], lit).map((q, k) => q + [1.1, 0.55, 0.2][k] * c ** 6), m * 0.88); }
      if (y < 0) col = mix3(col, [0.2, 0.2, 0.11], ss(0, -0.12, y));
      const k = (j * w + i) * 3; for (let q = 0; q < 3; q++) b[k + q] = srgb(aces(col[q] * 0.8)) + (R() - 0.5) * 2;
    }
    jobs.push(sharp(b, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 96 }).toFile(path.join(OUT, 'sky.webp'))); }
  await Promise.all(jobs); console.log('textures: done');
}
if (WHAT === 'textures') await bakeTextures(); else { bakeModels(); if (WHAT !== 'shapes') await addLightModels(); }
if (WHAT === 'models') await Promise.all([['color', 86], ['normal', 84]].map(([tag, quality]) => sharp(path.join(WORK, `noha_${tag}.png`)).removeAlpha().webp({ quality }).toFile(path.join(OUT, `noha_${tag}.webp`))));
