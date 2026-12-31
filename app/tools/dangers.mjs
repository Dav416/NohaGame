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

// ---------- hen
const RED = [0.62, 0.018, 0.012], CREAM = [0.88, 0.80, 0.66];
parts.henBody = nets((p) => {
  const q = both(p); let d = smin(egg(p, [0, 0.250, 0.03], [0.122, 0.122, 0.170]), egg(p, [0, 0.262, -0.075], [0.100, 0.115, 0.100]), 0.06);
  d = smin(d, limb(p, [[0, 0.30, 0.13, 0.068], [0, 0.415, 0.225, 0.050], [0, 0.505, 0.265, 0.018]]), 0.06); d = smin(d, limb(p, [[0, 0.30, -0.11, 0.072], [0, 0.405, -0.150, 0.046], [0, 0.455, -0.160, 0.040]]), 0.05);
  d = smin(d, egg(p, [0, 0.478, -0.172], [0.042, 0.045, 0.050]), 0.02); d = smin(d, cone(p, [0, 0.470, -0.212], [0, 0.460, -0.258], 0.017, 0.004), 0.006);
  d = smin(d, Math.max(egg(p, [0, 0.528, -0.165], [0.05, 0.038, 0.056]), Math.abs(p[0]) - 0.011), 0.006); return smin(d, egg(q, [0.012, 0.424, -0.206], [0.012, 0.027, 0.014]), 0.006);
}, [-0.15, 0.1, -0.28], [0.15, 0.59, 0.30], 0.0140, (p) => {
  const q = both(p); if (p[2] < -0.218 && p[1] > 0.448) return BILL; if (near(q, [0.037, 0.488, -0.196], 0.0165)) return BLACK; if (p[1] > 0.514 && p[2] < -0.1) return RED; if (p[1] < 0.446 && p[1] > 0.392 && p[2] < -0.196) return RED;
  return times(mix3(CREAM, [0.10, 0.045, 0.02], Math.max(ss(0.40, 0.46, p[1]) * ss(0.12, 0.2, p[2]), 0.75 * ss(0.33, 0.38, p[1]) * ss(0.43, 0.40, p[1]) * ss(-0.08, -0.11, p[2]))), fine(p));
});
parts.henWing = nets((p) => Math.max(egg(p, [0.010, -0.040, 0.105], [0.026, 0.074, 0.145]), -0.13 - p[1]), [-0.03, -0.14, -0.06], [0.06, 0.05, 0.27], 0.0155, (p) => times(mix3(CREAM, [0.42, 0.22, 0.09], ss(0.10, 0.24, p[2])), fine(p)));
parts.henFoot = nets((p) => { const q = both(p); return smin(smin(limb(p, [[0, 0.02, 0, 0.022], [0, -0.125, 0.005, 0.0115]]), cone(p, [0, -0.128, 0.02], [0, -0.132, -0.085], 0.0115, 0.008), 0.01), cone(q, [0, -0.128, 0], [0.045, -0.132, -0.065], 0.0115, 0.008), 0.01); }, [-0.07, -0.15, -0.11], [0.07, 0.05, 0.05], 0.0115, () => [0.80, 0.40, 0.03]);

// ---------- goat
const WOOL = [0.80, 0.74, 0.64], UMBER = [0.13, 0.070, 0.035], HORN = [0.20, 0.155, 0.11];
parts.goatBody = nets((p) => {
  const q = both(p); let d = limb(p, [[0, 0.605, 0.27, 0.135], [0, 0.590, 0, 0.152], [0, 0.615, -0.24, 0.140]], 0.05); d = smin(d, limb(p, [[0, 0.67, -0.27, 0.108], [0, 0.85, -0.43, 0.070]]), 0.08);
  d = smin(d, limb(p, [[0, 0.885, -0.460, 0.070], [0, 0.815, -0.625, 0.040]]), 0.04); d = smin(d, cone(q, [0.055, 0.905, -0.440], [0.165, 0.870, -0.420], 0.024, 0.010), 0.012); d = smin(d, limb(q, [[0.034, 0.94, -0.445, 0.024], [0.052, 1.055, -0.385, 0.019], [0.070, 1.095, -0.270, 0.008]], 0.01), 0.008);
  d = smin(d, cone(p, [0, 0.775, -0.585], [0, 0.675, -0.570], 0.025, 0.006), 0.015); return smin(d, cone(p, [0, 0.68, 0.375], [0, 0.80, 0.445], 0.034, 0.014), 0.03);
}, [-0.2, 0.4, -0.7], [0.2, 1.13, 0.5], 0.0215, (p) => {
  const q = both(p); if (p[2] < -0.648 && p[1] > 0.805) return BLACK; if (near(q, [0.052, 0.888, -0.525], 0.022)) return BLACK; if (p[1] > 0.955 && p[2] > -0.48) return times(HORN, 0.7 + 0.6 * vn(3, 3, p[1] * 60 + p[2] * 40));
  const stripe = p[2] < -0.44 ? ss(0.040, 0.026, Math.abs(q[0] - 0.040)) * ss(0.80, 0.83, p[1]) : 0, back = ss(0.715, 0.745, p[1]) * ss(-0.30, -0.22, p[2]); return times(mix3(WOOL, UMBER, Math.max(stripe, back * 0.85)), hairs(p, 45));
});
const hoof = (to) => (p) => (p[1] < to ? BLACK : times(mix3(WOOL, UMBER, ss(-0.26, -0.34, p[1])), hairs(p, 45)));
parts.goatFore = nets((p) => smin(limb(p, [[0, 0.02, 0, 0.066], [0, -0.23, 0.010, 0.038], [0, -0.49, 0, 0.028]]), egg(p, [0, -0.515, -0.008], [0.036, 0.030, 0.044]), 0.02), [-0.1, -0.56, -0.09], [0.1, 0.11, 0.1], 0.0205, hoof(-0.485));
parts.goatHind = nets((p) => smin(limb(p, [[0, 0.02, 0.01, 0.092], [0, -0.20, -0.030, 0.052], [0, -0.32, 0.055, 0.032], [0, -0.49, 0.030, 0.027]]), egg(p, [0, -0.515, 0.022], [0.036, 0.030, 0.044]), 0.02), [-0.12, -0.56, -0.12], [0.12, 0.13, 0.13], 0.0205, hoof(-0.485));

// ---------- raccoon
const ASH = [0.155, 0.145, 0.135], SOOT = [0.022, 0.020, 0.020];
parts.raccoonBody = nets((p) => {
  const q = both(p); let d = limb(p, [[0, 0.270, 0.170, 0.115], [0, 0.300, 0, 0.130], [0, 0.275, -0.170, 0.105]], 0.05); d = smin(d, egg(p, [0, 0.335, -0.300], [0.100, 0.082, 0.085]), 0.05); d = smin(d, egg(q, [0.070, 0.310, -0.310], [0.045, 0.045, 0.045]), 0.03);
  d = smin(d, limb(p, [[0, 0.315, -0.365, 0.046], [0, 0.300, -0.440, 0.023]]), 0.03); d = smin(d, egg(p, [0, 0.310, -0.462], [0.019, 0.015, 0.014]), 0.006); return smin(d, egg(q, [0.066, 0.412, -0.285], [0.032, 0.038, 0.016]), 0.012);
}, [-0.17, 0.12, -0.5], [0.17, 0.47, 0.32], 0.0150, (p, n) => {
  const q = both(p); if (p[2] < -0.448 && p[1] > 0.298) return BLACK;
  if (p[2] < -0.27) { // the mask, between a white brow and a white nose
    if (p[1] > 0.405) return n[2] < -0.3 ? SOOT : WHITE; if (near(q, [0.046, 0.352, -0.372], 0.011)) return WHITE;
    const at = p[1] + 0.10 * (q[0] - 0.05); if (at > 0.318 && at < 0.362 && q[0] > 0.014) return SOOT; if (at >= 0.362 && at < 0.382 && q[0] > 0.02) return WHITE; if (p[2] < -0.35 && p[1] <= 0.32) return WHITE;
  }
  return times(mix3(ASH, [0.09, 0.085, 0.08], ss(0.36, 0.42, p[1]) * 0.7), hairs(p));
});
parts.raccoonTail = nets((p) => limb(p, [[0, 0, 0, 0.045], [0, 0.005, 0.15, 0.068], [0, 0.050, 0.32, 0.070], [0, 0.110, 0.45, 0.022]], 0.05), [-0.1, -0.1, -0.06], [0.1, 0.2, 0.5], 0.0185, (p) => times((p[2] * 11 + 1.15) % 1 < 0.46 || p[2] > 0.44 ? SOOT : [0.42, 0.40, 0.37], hairs(p)));
const glove = (p) => times(mix3(ASH, SOOT, ss(-0.09, -0.13, p[1])), hairs(p));
parts.raccoonFore = nets((p) => smin(limb(p, [[0, 0.02, 0, 0.050], [0, -0.10, 0.010, 0.033], [0, -0.180, 0, 0.022]]), egg(p, [0, -0.192, -0.022], [0.028, 0.017, 0.045]), 0.02), [-0.07, -0.22, -0.09], [0.07, 0.09, 0.07], 0.0145, glove);
parts.raccoonHind = nets((p) => smin(limb(p, [[0, 0.02, 0, 0.068], [0, -0.10, 0.020, 0.040], [0, -0.180, 0.005, 0.024]]), egg(p, [0, -0.192, -0.020], [0.029, 0.017, 0.050]), 0.02), [-0.09, -0.22, -0.09], [0.09, 0.11, 0.09], 0.0145, glove);

// ---------- barrel, lying from side to side, with its hoops and staves

// Board by board: the edges of the staves and the hoops fall on its points, so it stays sharp with few triangles.
parts.barrel = (() => {
  const STAVES = 14, WOOD = [0.60, 0.29, 0.095], IRON = [0.085, 0.085, 0.095], position = [], normal = [], color = [], index = [];
  const wide = (x) => 0.45 - 0.44 * x * x, spot = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)], step = (2 * Math.PI) / STAVES;
  const out = (x, a) => { const s = 0.88 * x, l = Math.hypot(1, s); return [s / l, Math.cos(a) / l, Math.sin(a) / l]; };
  const turn = (p, q, r) => { const u = q.map((v, i) => v - p[i]), t = r.map((v, i) => v - p[i]); return [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; };
  const outside = (at, facing) => turn(...at).reduce((n, v, i) => n + v * facing[i], 0) > 0, three = (list, i) => list.slice(i * 3, i * 3 + 3), like = parts.henWing;
  const usual = outside([0, 1, 2].map((i) => three(like.position, like.index[i])), three(like.normal, like.index[0])); // which way round the other models go
  const quad = (four, normals, paint) => {
    const o = position.length / 3; four.forEach((p, i) => { position.push(...p); normal.push(...normals[i]); color.push(...paint[i]); });
    index.push(...(outside(four, normals[0]) === usual ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  };
  const xs = [-0.52, -0.40, -0.30, -0.15, 0, 0.15, 0.30, 0.40, 0.52], hoops = [[-0.45, -0.37], [-0.215, -0.145], [0.145, 0.215], [0.37, 0.45]], cuts = [[0, 0.30], [0.09, 1], [0.91, 1], [1, 0.30]]; // dark where two staves meet
  for (let n = 0; n < STAVES; n++) {
    const a = n * step, tone = 0.80 + 0.42 * hash(n, 7, 1);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j < 3; j++) {
      const c = [[xs[i], cuts[j]], [xs[i + 1], cuts[j]], [xs[i + 1], cuts[j + 1]], [xs[i], cuts[j + 1]]];
      quad(c.map(([x, [u]]) => spot(x, wide(x), a + u * step)), c.map(([x, [u]]) => out(x, a + u * step)), c.map(([x, [, k]]) => times(WOOD, tone * k * (0.86 + 0.28 * hash(n, Math.round(x * 100), 4)))));
    }
    for (const [from, to] of hoops) for (let j = 0; j < 2; j++) {
      const c = [[from, j / 2], [to, j / 2], [to, (j + 1) / 2], [from, (j + 1) / 2]]; quad(c.map(([x, u]) => spot(x, wide(x) + 0.013, a + u * step)), c.map(([x, u]) => out(x, a + u * step)), c.map(() => IRON));
    }
    for (const side of [-1, 1]) { // the rim, and its inner wall down to the lid
      const r = wide(0.52), rim = [[0.52, r - 0.045, 0], [0.52, r, 0], [0.52, r, 1], [0.52, r - 0.045, 1]], wall = [[0.52, r - 0.045, 0], [0.47, r - 0.045, 0], [0.47, r - 0.045, 1], [0.52, r - 0.045, 1]];
      quad(rim.map(([x, q, u]) => spot(side * x, q, a + u * step)), rim.map(() => [side, 0, 0]), rim.map(() => times(WOOD, 1.15)));
      quad(wall.map(([x, q, u]) => spot(side * x, q, a + u * step)), wall.map(([, , u]) => [0, -Math.cos(a + u * step), -Math.sin(a + u * step)]), wall.map(() => times(WOOD, 0.35)));
    }
  }
  for (const side of [-1, 1]) for (let n = 0; n < 6; n++) { // the lid, of six boards
    const r = wide(0.52) - 0.045, low = (n / 3 - 1) * r + 0.008, high = ((n + 1) / 3 - 1) * r - 0.008, half = (q) => Math.sqrt(Math.max(0, r * r - q * q)), tone = 0.62 + 0.35 * hash(n, 2, side + 1);
    quad([[low, 1], [high, 1], [high, -1], [low, -1]].map(([q, s]) => [side * 0.47, q, s * half(q)]), Array(4).fill([side, 0, 0]), Array(4).fill(times(WOOD, tone)));
  }
  return { position, normal, color, index };
})();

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
{ // a barrel over the tiles: a hollow rumble with a knock at each turn
  const a = ring(), b = ring(), c = low(); let next = 0, push = 0;
  record('danger_barrel', 1.3, 0.62, (t) => { if (t >= next) { next = t + 0.062 * (0.7 + 0.6 * rnd()); push = 0.5 + rnd(); } const x = push; push *= 0.72; const on = ss(0, 0.08, t) * (1 - ss(0.95, 1.3, t)) * (0.65 + 0.35 * Math.sin(2 * Math.PI * 4.6 * t)); return on * (a(x, 145, 5) + 0.7 * b(x, 390, 6) + 0.9 * c(noise(), 210)); });
}
{ // rocks that come down: knocks of stone, each on its own note, over a deep rumble
  const c = low(), a = ring(), b = ring(); let next = 0.02, push = 0, note = 200;
  record('danger_boulder', 1.25, 0.68, (t) => { if (t >= next) { next = t + mix(0.19, 0.07, t) * (0.6 + 0.8 * rnd()); push = 0.6 + rnd(); note = 150 + 170 * rnd(); } const x = push * noise(); push *= 0.9965; return 0.9 * a(x, note, 3) + 0.45 * b(x, note * 3.1, 4) + 1.5 * c(noise(), 95) * ss(0, 0.15, t) * (1 - ss(0.9, 1.25, t)); });
}
/** Adds to b a tap from second `at` on: tones that die away, as [hz, how loud, seconds that it lasts]. */
function tap(b, at, loud, tones) {
  for (const [hz, much, slow] of tones) { const start = Math.round(at * RATE), long = Math.min(b.length - start, Math.round(slow * 7 * RATE)), turn = rnd() * 6.28; for (let i = 0; i < long; i++) b[start + i] += loud * much * Math.sin(turn + (2 * Math.PI * hz * i) / RATE) * Math.exp(-i / RATE / slow) * Math.min(1, i / 12); }
}
{ // iron that gives way: it sticks and slips, each time sooner, and the hollow post answers
  const a = ring(), b = ring(), c = ring(), d = low(); let next = 0.01, push = 0, slip = 0;
  record('danger_lamppost', 1.15, 0.42, (t) => {
    if (t >= next) { next = t + mix(0.030, 0.0085, ss(0, 1, t)) * (0.55 + 0.9 * rnd()); push = (0.4 + 0.9 * rnd()) * (rnd() < 0.12 ? 0.1 : 1); slip = 1; }
    const x = push * (0.35 + 0.65 * noise()) * slip; slip *= 0.985; const on = (0.75 + 0.25 * ss(0, 0.8, t)) * (1 - ss(0.98, 1.15, t));
    return on * (a(x, 233 + 25 * t, 7) + 1.3 * b(x, 641 + 70 * t, 14) + 1.5 * c(x, 1490 + 120 * t, 18) + 0.5 * d(x, 160));
  });
}
{ // the hollow post hits the stone and bounces, and the glass of its lamp bursts: a crack, and then dozens of pieces that fall and hop
  const b = new Float32Array(Math.round(1.35 * RATE)), dull = low(), high = low(), higher = low();
  for (const [at, loud] of [[0, 1], [0.175, 0.32], [0.275, 0.13]]) tap(b, at, loud, [[58, 1.3, 0.060], [97, 0.8, 0.045], [186, 0.42, 0.070], [513, 0.20, 0.050], [1004, 0.10, 0.032], [1661, 0.05, 0.020]]);
  for (let i = 0; i < b.length; i++) { const t = i / RATE, n = noise(); b[i] += 1.5 * dull(n, 420) * fall(t, 0, 0.022) + 1.05 * (n - high(n, 2400)) * fall(t, 0.012, 0.020) * ss(0.010, 0.013, t) + 0.34 * (n - higher(n, 3600)) * fall(t, 0.02, 0.085) * ss(0.015, 0.03, t) * (rnd() < 0.35 ? 2 : 0.3); }
  for (let n = 0; n < 85; n++) {
    let at = 0.014 - 0.19 * Math.log(1 - 0.985 * rnd()); const hz = 2300 * Math.pow(3.1, rnd()), size = Math.pow(rnd(), 1.6), slow = 0.006 + 0.026 * size; let loud = (0.07 + 0.20 * size) * Math.exp(-at / 0.42), hop = 0.05 + 0.07 * rnd();
    for (let k = 0; k < 3 && at < 1.2; k++) { tap(b, at, loud, [[hz, 1, slow], [hz * 1.73, 0.6, slow * 0.6], [hz * 2.61, 0.35, slow * 0.4]]); at += hop; hop *= 0.55; loud *= 0.45; }
  }
  record('danger_smash', 1.35, 0.39, (t) => Math.tanh(1.1 * (b[Math.round(t * RATE)] ?? 0)) * (1 - ss(1.1, 1.35, t)));
}
seed = 566240991; // from here on they stay as they were approved, whatever changes above
{ // clucks, the last one longer and higher
  const a = ring(), b = ring(), at = [[0, 0.07, 430], [0.13, 0.07, 450], [0.27, 0.27, 640]]; let turn = 0;
  record('danger_hen', 0.6, 0.42, (t) => { const one = at.find(([from, long]) => t >= from && t <= from + long), u = one ? (t - one[0]) / one[1] : 0, on = one ? Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 1.2) : 0; turn += ((one ? one[2] : 400) * (1 + 0.22 * Math.sin(Math.PI * u)) * (1 + 0.02 * noise())) / RATE; const x = (((turn % 1) * 2 - 1) + 0.25 * noise()) * on; return 0.25 * x + a(x, 1350, 4) + 0.6 * b(x, 2700, 5); });
}
{ // a bleat that trembles
  const a = ring(), b = ring(), c = ring(); let turn = 0;
  record('danger_goat', 0.72, 0.42, (t) => { const u = t / 0.7, shake = Math.sin(2 * Math.PI * 10.5 * t); turn += (mix(330, 285, u) * (1 + 0.045 * shake) + 12 * noise()) / RATE; const x = ((turn % 1) * 2 - 1) * ss(0, 0.05, t) * (1 - ss(0.5, 0.7, t)) * (0.68 + 0.32 * shake); return a(x, 720, 5) + 0.9 * b(x, 1720, 7) + 0.4 * c(x, 2650, 7); });
}
{ // a quick chatter that goes down
  const a = ring(), b = ring(); let turn = 0;
  record('danger_raccoon', 0.6, 0.40, (t) => { const k = (t * 13) % 1, on = Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.5)), 2) * (1 - ss(0.45, 0.6, t)); turn += (mix(820, 560, t / 0.6) * (1 + 0.18 * Math.sin(Math.PI * k)) + 40 * noise()) / RATE; const x = (((turn % 1) * 2 - 1) + 0.35 * noise()) * on; return 0.3 * x + a(x, 1250, 4) + 0.7 * b(x, 2300, 5); });
}
fs.writeFileSync(path.join(SOUNDS, 'sounds.json'), JSON.stringify(about, null, 1));
