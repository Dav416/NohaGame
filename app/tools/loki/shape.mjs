
/** Loki, a dachshund, standing and looking at -Z. The bones have the names of Noha's, so he moves with her code: app/src/noha.gd. */
function bakeLoki() {
  const hd = [0, 0.775, -0.605], HS = 0.90;
  const earAt = (s, x, y, z) => [hd[0] + s * x * HS, hd[1] + y * HS, hd[2] + z * HS];
  const dog = [['hips', null, [0, 0.50, 0.36]], ['chest', 'hips', [0, 0.50, -0.04]], ['neck', 'chest', [0, 0.56, -0.37]], ['head', 'neck', [0, 0.745, -0.565]], ['tail1', 'hips', [0, 0.545, 0.50]], ['tail2', 'tail1', [0, 0.70, 0.665]]];
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    dog.push([`hind1${n}`, 'hips', [s * 0.074, 0.465, 0.40]], [`hind2${n}`, `hind1${n}`, [s * 0.104, 0.315, 0.345]], [`hind3${n}`, `hind2${n}`, [s * 0.098, 0.168, 0.480]], [`hind4${n}`, `hind3${n}`, [s * 0.096, 0.066, 0.458]]);
    dog.push([`fore1${n}`, 'chest', [s * 0.082, 0.455, -0.305]], [`fore2${n}`, `fore1${n}`, [s * 0.106, 0.310, -0.262]], [`fore3${n}`, `fore2${n}`, [s * 0.098, 0.158, -0.290]], [`fore4${n}`, `fore3${n}`, [s * 0.098, 0.066, -0.300]]);
    dog.push([`ear1${n}`, 'head', earAt(s, 0.066, 0.046, 0.016)], [`ear2${n}`, `ear1${n}`, earAt(s, 0.106, -0.014, 0.006)], [`ear3${n}`, `ear2${n}`, earAt(s, 0.110, -0.084, 0.002)]);
  }
  dog.push(['jaw', 'head', [0, hd[1] - 0.045 * HS, hd[2] - 0.03]]);
  dog.push(['tongue1', 'jaw', [0, hd[1] - 0.056 * HS, hd[2] - 0.208 * HS]], ['tongue2', 'tongue1', [0, hd[1] - 0.095 * HS, hd[2] - 0.233 * HS]]);

  const torso = (x, y, z) => {
    const X = Math.abs(x);
    let d = el(x, y, z, [0, 0.440, -0.200], [0.124, 0.158, 0.270]);
    d = smin(d, el(x, y, z, [0, 0.425, -0.400], [0.088, 0.118, 0.105]), 0.10);
    d = smin(d, rc(x, y, z, [0, 0.458, 0.04], [0, 0.480, 0.33], 0.112, 0.100), 0.12);
    d = smin(d, el(x, y, z, [0, 0.482, 0.395], [0.112, 0.110, 0.150]), 0.08);
    d = smin(d, rc(x, y, z, [0, 0.548, -0.28], [0, 0.545, 0.40], 0.046, 0.044), 0.08);
    d = smin(d, rc(x, y, z, [0, 0.545, -0.355], [0, 0.670, -0.491], 0.106, 0.079), 0.10);
    d = smin(d, rc(x, y, z, [0, 0.670, -0.491], [0, 0.745, -0.565], 0.079, 0.066), 0.04);
    d = smin(d, el(X, y, z, [0.090, 0.455, -0.265], [0.034, 0.090, 0.068]), 0.04); // shoulder blade
    return smin(d, el(X, y, z, [0.062, 0.560, 0.33], [0.024, 0.020, 0.045]), 0.05); // hip bone
  };
  // Big paws for so short a dog
  const toes = (d, X, y, z, p) => { for (const t of [-0.026, -0.009, 0.009, 0.026]) d = smin(d, rc(X, y, z, [p[0] + t * 0.7, p[1] + 0.002, p[2]], [p[0] + t, p[1] - 0.010, p[2] - 0.050 + Math.abs(t) * 0.6], 0.019, 0.0155), 0.010); return d; };
  const legs = (x, y, z) => {
    const X = Math.abs(x), hk = [0.104, 0.315, 0.345], hh = [0.098, 0.168, 0.480], ha = [0.096, 0.066, 0.458], hp = [0.096, 0.030, 0.428];
    let d = rc(X, y, z, [0.070, 0.465, 0.40], hk, 0.098, 0.056);
    d = smin(d, el(X, y, z, [0.088, 0.400, 0.375], [0.054, 0.110, 0.085]), 0.045); d = smin(d, el(X, y, z, [0.080, 0.395, 0.462], [0.046, 0.095, 0.052]), 0.03);
    d = smin(d, rc(X, y, z, hk, hh, 0.050, 0.027), 0.04); d = smin(d, el(X, y, z, [0.103, 0.270, 0.395], [0.032, 0.056, 0.042]), 0.03);
    d = smin(d, el(X, y, z, [hh[0], hh[1], hh[2] + 0.006], [0.026, 0.030, 0.030]), 0.025); d = smin(d, rc(X, y, z, hh, ha, 0.027, 0.026), 0.02); d = toes(smin(d, rc(X, y, z, ha, hp, 0.027, 0.029), 0.025), X, y, z, hp);
    const fe = [0.106, 0.310, -0.262], fw = [0.098, 0.158, -0.290], fa = [0.098, 0.066, -0.300], fp = [0.098, 0.030, -0.326];
    let e = rc(X, y, z, [0.082, 0.455, -0.315], fe, 0.078, 0.046); e = smin(e, el(X, y, z, [0.104, 0.390, -0.250], [0.042, 0.082, 0.072]), 0.035);
    e = smin(e, rc(X, y, z, fe, fw, 0.045, 0.031), 0.03); e = smin(e, el(X, y, z, [0.106, 0.258, -0.270], [0.033, 0.050, 0.041]), 0.025);
    e = smin(e, rc(X, y, z, fw, fa, 0.031, 0.029), 0.02); e = toes(smin(e, rc(X, y, z, fa, fp, 0.029, 0.031), 0.025), X, y, z, fp);
    return Math.min(d, e);
  };
  const TAIL = [[0, 0.535, 0.47, 0.040], [0, 0.600, 0.580, 0.031], [0, 0.700, 0.665, 0.025], [0, 0.830, 0.715, 0.019], [0.006, 0.960, 0.725, 0.013], [0.012, 1.050, 0.705, 0.006]];
  const tail = (x, y, z) => { let d = 9; for (let i = 1; i < TAIL.length; i++) d = smin(d, rc(x, y, z, TAIL[i - 1], TAIL[i], TAIL[i - 1][3], TAIL[i][3]), 0.02); return d; };
  const P = Object.fromEntries(dog.map((b) => [b[0], b[2]]));
  const near = (x, y, z, segs, soft) => { const w = segs.map(([n, a, b]) => [n, rc(x, y, z, a, b, 0, 0)]), m = Math.min(...w.map((e) => e[1])); return w.map(([n, d]) => [n, Math.exp(-(d - m) / soft)]); };
  const dogW = (x, y, z) => {
    const w = {}, put = (n, v) => { w[n] = (w[n] || 0) + v; };
    if (y > 0.50 && z > 0.46) { const t = ss(0.49, 0.58, z), u = ss(1.25, 1.48, y + z); return { hips: 1 - t, tail1: t * (1 - u), tail2: t * u }; }
    const hd1 = ss(0.6125, 0.7075, y + (-0.635 - z) * 0.5) * (z < -0.345 ? 1 : 0), nk = z < -0.30 ? ss(0.49, 0.67, y - (z + 0.37) * 0.25) : 0;
    const front = 1 - ss(-0.16, 0.24, z), leg = Math.max(ss(0.0, 0.055, torso(x, y, z)), ss(0.335, 0.265, y)), s = x > 0 ? 'R' : 'L', body = 1 - leg * (1 - nk);
    put('head', body * hd1); put('neck', body * (1 - hd1) * nk); put('chest', body * (1 - hd1) * (1 - nk) * front); put('hips', body * (1 - hd1) * (1 - nk) * (1 - front));
    const k = z > 0.06 ? 'hind' : 'fore', names = [1, 2, 3, 4].map((i) => `${k}${i}${s}`), pts = names.map((n) => P[n]), end = [pts[3][0], 0.02, pts[3][2] - 0.06];
    const ws = near(x, y, z, names.map((n, i) => [n, pts[i], pts[i + 1] || end]), 0.014), sum = ws.reduce((a, b) => a + b[1], 0);
    for (const [n, v] of ws) put(n, ((1 - body) * v) / sum);
    return w;
  };
  const trunk = (x, y, z) => smin(torso(x, y, z), legs(x, y, z), 0.045);
  parts.lokiBody = skin(viaBlender('lokiBody', nets((x, y, z) => smin(trunk(x, y, z), tail(x, y, z), 0.035), [-0.24, -0.02, -0.80], [0.24, 1.10, 0.80], 0.0085)), dog, dogW);

  // The harness has the shape of Noha's, cut for him
  const slab = (x, y, z, c, n, w) => Math.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - w, nz = (a, b) => { const l = Math.hypot(a, b); return [0, a / l, b / l]; };
  const shell = (t, ...ks) => (x, y, z) => { const b = trunk(x, y, z); let m = 1e9; for (const f of ks) m = Math.min(m, f(x, y, z)); return smax(smax(b - t, m, 0.007), -(b + 0.01), 0.005); };
  parts.lokiStrap = skin(nets(shell(0.011, (x, y, z) => slab(x, y, z, [0, 0.45, -0.085], nz(0.05, 1), 0.021), (x, y, z) => Math.max(slab(x, y, z, [0, 0.48, -0.37], nz(-0.75, 0.66), 0.020), z + 0.15, -(z + 0.56)), (x, y, z) => Math.max(Math.abs(x) - 0.040, z + 0.02, -z - 0.33, 0.47 - y)), [-0.20, 0.22, -0.62], [0.20, 0.68, 0.0], 0.0075), dog, dogW);
  const saddle = nets(shell(0.016, (x, y, z) => Math.max(z + 0.110, -z - 0.305, 0.455 - y + (z + 0.2) * 0.35)), [-0.20, 0.34, -0.42], [0.20, 0.68, -0.02], 0.0075);
  const collar = nets((x, y, z) => smax(smax(torso(x, y, z) - 0.011, slab(x, y, z, [0, 0.622, -0.436], nz(0.80, -0.72), 0.019), 0.007), -(torso(x, y, z) + 0.01), 0.005), [-0.17, 0.44, -0.62], [0.17, 0.78, -0.26], 0.007);
  parts.lokiVest = skin(merge([saddle, collar]), dog, dogW);

  // A domed skull that flows into a long, narrow muzzle; big round eyes
  const EYE = [0.0500, 0.0180, -0.0740], ER = 0.0190, YAW = 0.50, cy = Math.cos(YAW), sy = Math.sin(YAW);
  const headF = (x, y, z) => {
    const X = Math.abs(x);
    let d = el(x, y, z, [0, 0.006, 0.014], [0.080, 0.070, 0.102]);
    d = smin(d, el(X, y, z, [0.041, -0.026, -0.012], [0.034, 0.040, 0.060]), 0.04); d = smin(d, el(X, y, z, [0.036, 0.040, -0.045], [0.030, 0.020, 0.030]), 0.04);
    d = smin(d, rc(x, y, z, [0, -0.002, -0.080], [0, -0.018, -0.252], 0.044, 0.0265), 0.05); d = smin(d, el(X, y, z, [0.020, -0.030, -0.160], [0.024, 0.033, 0.090]), 0.03);
    d = smin(d, el(X, y, z, [0.014, -0.036, -0.232], [0.019, 0.023, 0.032]), 0.018); d = smin(d, rc(x, y, z, [0, -0.022, 0.045], [0, -0.058, 0.115], 0.070, 0.062), 0.06);
    d = smax(d, -rc(x, y, z, [0, 0.074, -0.075], [0, 0.092, 0.01], 0.003, 0.005), 0.03);
    d = smax(d, -rc(x, y, z, [0, -0.034, -0.288], [0, -0.066, -0.272], 0.0010, 0.0016), 0.005);
    const a = X - EYE[0], b = y - EYE[1], c = z - EYE[2], u = a * cy + c * sy, w = a * sy - c * cy, far = Math.hypot(a, b, c);
    d = smin(d, far - ER - 0.0032, 0.020); d = smin(d, rc(X, y, z, [0.030, 0.0480, -0.0800], [0.060, 0.0420, -0.0640], 0.0080, 0.0060), 0.024);
    const lean = b + 0.08 * u, open = (Math.hypot(u / 0.0174, lean / 0.0146) - 1) * 0.011;
    return smax(d, -Math.max(open, -w), 0.0025);
  };
  const jawF = (x, y, z) => { const X = Math.abs(x), j = rc(X, y, z, [0.024, -0.052, -0.04], [0.010, -0.066, -0.215], 0.020, 0.0115); return smin(j, rc(x, y, z, [0, -0.060, -0.04], [0, -0.072, -0.200], 0.024, 0.0115), 0.02); };
  const H = at(...hd, HS), rigid = (n) => () => ({ [n]: 1 });
  parts.lokiHead = skin(viaBlender('lokiHead', move(nets(headF, [-0.115, -0.16, -0.31], [0.115, 0.11, 0.24], 0.0036), H)), dog, rigid('head'));
  parts.lokiJaw = skin(viaBlender('lokiJaw', move(nets(jawF, [-0.065, -0.12, -0.25], [0.065, -0.01, 0.0], 0.005), H)), dog, rigid('jaw'));
  parts.lokiMouth = skin(move(nets((x, y, z) => el(x, y, z, [0, -0.055, -0.115], [0.025, 0.012, 0.092]), [-0.06, -0.08, -0.23], [0.06, 0, 0.0], 0.0075), H), dog, rigid('jaw'));
  const tongue = loft([[0, -0.046, -0.060, 0.0155, 0.0070], [0, -0.0425, -0.125, 0.0175, 0.0075], [0, -0.0470, -0.185, 0.0180, 0.0070], [0.001, -0.0535, -0.214, 0.0185, 0.0064], [0.002, -0.0640, -0.2315, 0.0190, 0.0060], [0.003, -0.0790, -0.2375, 0.0200, 0.0056], [0.004, -0.0960, -0.2390, 0.0200, 0.0052], [0.005, -0.1100, -0.2385, 0.0178, 0.0046], [0.0055, -0.1200, -0.2370, 0.0130, 0.0036], [0.0058, -0.1255, -0.2360, 0.0060, 0.0023]], 28, 4, (o, a) => 1 - 0.30 * Math.exp(-((Math.cos(a) / 0.20) ** 2)) * (Math.sin(a) > 0 ? 1 : 0), V(1, 0, 0));
  delete tongue.uv;
  parts.lokiTongue = skin(move(tongue, H), dog, (x, y, z) => { const t = ss(-0.205, -0.233, (z - hd[2]) / HS), u = ss(-0.080, -0.110, (y - hd[1]) / HS); return { jaw: 1 - t, tongue1: t * (1 - u), tongue2: t * u }; });
  parts.lokiNose = skin(move(nets((x, y, z) => { const X = Math.abs(x); let d = el(x, y, z, [0, -0.010, -0.270], [0.0240, 0.0195, 0.0180]); d = smin(d, el(X, y, z, [0.014, -0.015, -0.274], [0.0140, 0.0145, 0.0145]), 0.010); d = smax(d, -rc(X, y, z, [0.0100, -0.015, -0.296], [0.0215, -0.019, -0.279], 0.0054, 0.0036), 0.004); return smax(d, -rc(x, y, z, [0, -0.012, -0.292], [0, -0.038, -0.284], 0.0010, 0.0018), 0.004); }, [-0.036, -0.042, -0.302], [0.036, 0.018, -0.240], 0.0023), H), dog, rigid('head'));
  const eyes = [1, -1].map((s) => move(fromGeo(new THREE.SphereGeometry(ER, 28, 18)), new THREE.Matrix4().makeTranslation(s * EYE[0], EYE[1], EYE[2]).multiply(new THREE.Matrix4().makeRotationY(-s * YAW + Math.PI / 2))));
  parts.lokiEyes = skin(move(merge(eyes), H), dog, rigid('head'));

  // Ears: long and round, set high. Around them hang wavy locks, which are another part: ribbons, without the atlas
  const E = [[0.058, 0.054, 0.018, 0.015, 0.009], [0.080, 0.050, 0.014, 0.032, 0.0105], [0.099, 0.027, 0.008, 0.049, 0.0100], [0.108, -0.020, 0.004, 0.056, 0.0090], [0.110, -0.072, 0.001, 0.056, 0.0080], [0.107, -0.116, 0.000, 0.052, 0.0070], [0.104, -0.142, 0.000, 0.045, 0.0060], [0.102, -0.160, 0.001, 0.033, 0.0048], [0.101, -0.170, 0.002, 0.019, 0.0036], [0.101, -0.175, 0.003, 0.005, 0.0020]];
  const turn = 0.72, line = [0, 1, 2, 3, 4].map((k) => new THREE.CatmullRomCurve3(E.map((p, i) => V(p[k], i, 0)))), section = (t) => line.map((q) => q.getPoint(t).x);
  const onEar = (s, t, wide, thick) => { const v = section(t), w = v[3] * (1 + 0.05 * Math.sin(t * 21 + wide * 2)), out = thick * v[4] - 0.20 * v[3] * wide * wide; return [s * (v[0] - Math.sin(turn) * wide * w + Math.cos(turn) * out), v[1] + 0.10 * v[3] * wide * wide, v[2] - Math.cos(turn) * wide * w - Math.sin(turn) * out]; };
  const flap = (s) => {
    const N = 42, n = 22, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pos.push(...onEar(s, i / N, Math.cos(a), Math.sin(a))); if (i < N) { const p = i * n + k, q = i * n + (k + 1) % n, r = [p, p + n, q, q, p + n, q + n]; if (s > 0) [r[1], r[2], r[4], r[5]] = [r[2], r[1], r[5], r[4]]; idx.push(...r); } }
    for (const [ring, flip] of [[0, false], [N, true]]) for (let k = 1; k < n - 1; k++) { const r = [ring * n, ring * n + k, ring * n + k + 1]; if (flip !== s > 0) r.reverse(); idx.push(...r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { position: pos, normal: [...g.attributes.normal.array], index: idx };
  };
  const earW = (x, y) => { const s = x > 0 ? 'R' : 'L', q = (y - hd[1]) / HS, X = Math.abs(x) / HS, a = Math.max(ss(0.057, 0.080, X), ss(0.040, 0.010, q)), b = ss(0.026, -0.058, q), c = ss(-0.046, -0.130, q); return { head: 1 - a, [`ear1${s}`]: a * (1 - b), [`ear2${s}`]: a * b * (1 - c), [`ear3${s}`]: a * b * c }; };
  parts.lokiEars = skin(viaBlender('lokiEars', move(merge([1, -1].map(flap)), H)), dog, earW);

  /** One lock: from `a`, towards `way`, `long`, as wide as `wide`, lying on a surface that looks at `n`. */
  const lock = (g, falls, a, way, n, long, wide, steps, c, wave) => {
    const side = V().crossVectors(way, n).normalize(), p = a.clone(), k0 = g.position.length / 3, from = R() * 6, w = way.clone();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, half = wide * (1 - 0.92 * t ** 1.6) * (i ? 1 : 0.8), sway = Math.sin(from + t * 5.2) * wave * t, m = p.clone().addScaledVector(side, sway).addScaledVector(n, 0.25 * sway);
      for (const e of [-1, 1]) { g.position.push(...m.clone().addScaledVector(side, e * half).toArray()); g.normal.push(...n.clone().addScaledVector(side, e * 0.45).normalize().toArray()); g.color.push(...c.map((v) => v * (0.75 + 0.75 * t))); }
      if (i < steps) { const q = k0 + i * 2; g.index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } // the visible side is the one that looks at `n`: the other way round, the light comes from behind and they turn white
      w.y -= (0.9 / steps) * falls; w.normalize(); p.addScaledVector(w, long / steps);
    }
  };
  const DARK = [0.0135, 0.0125, 0.0145], WARM = [0.0230, 0.0125, 0.0080], empty = () => ({ position: [], normal: [], color: [], index: [] });
  const fringe = (each, steps) => {
    seed = 77; const on = empty(), under = empty();
    for (const s of [1, -1]) {
      for (let i = 0; i < each; i++) { // around the rim, longer towards the back and the tip
        const u = (i + 0.5) / each, tip = 1 - Math.abs(u * 2 - 1), t = 0.20 + 0.72 * ss(0, 0.85, tip), wide = u < 0.5 ? -1 : 1, inside = 0.72 + 0.22 * R();
        const a = onEar(s, t, wide * inside * (1 - 0.9 * ss(0.8, 1, tip)), 0.9), o = onEar(s, t, wide * 1.6, 0.9);
        const way = V(o[0] - a[0], o[1] - a[1], o[2] - a[2]).normalize().multiplyScalar(0.95 * (1 - ss(0.75, 1, tip))).add(V(s * 0.10, -0.75 - 0.5 * ss(0.5, 1, tip), 0.16)).normalize(), n = V(s * Math.cos(turn), 0.05, -Math.sin(turn)).normalize();
        lock(on, 1, V(...a), way, n, (wide < 0 ? 0.066 : 0.046) * (0.7 + 0.6 * R()), RR(0.0026, 0.0050), steps, mix3(DARK, WARM, R() * 0.9), 0.0100);
      }
      for (let i = 0; i < each * 0.5; i++) { // and over the ear, from its root
        const t = RR(0.10, 0.62), wide = RR(-0.95, 0.7), a = onEar(s, t, wide, Math.sqrt(1 - wide * wide) + 0.12), n = V(s * Math.cos(turn), 0.25, -Math.sin(turn)).normalize();
        lock(on, 1, V(...a), V(s * 0.16, -1, 0.10 - 0.45 * wide).normalize(), n, RR(0.040, 0.070), RR(0.0028, 0.0052), steps, mix3(DARK, WARM, R() * 0.5), 0.0095);
      }
    }
    for (let i = 0; i < each * 0.9; i++) { // under the tail, longer at the tip
      const k = 0.25 + 0.75 * Math.min(0.999, (i + R()) / (each * 0.9)), f = k * (TAIL.length - 1), q = Math.min(Math.floor(f), TAIL.length - 2), m = TAIL[q].map((v, j) => mix(v, TAIL[q + 1][j], f - q));
      const up = V(TAIL[q + 1][0] - TAIL[q][0], TAIL[q + 1][1] - TAIL[q][1], TAIL[q + 1][2] - TAIL[q][2]).normalize(), side = RR(-0.6, 0.6), out = V(side, 0, 1).addScaledVector(up, -up.z).normalize();
      lock(under, 0.5, V(m[0], m[1], m[2]).addScaledVector(out, m[3] * 0.7), up.clone().multiplyScalar(0.9).add(out).normalize(), V(Math.sign(side) || 1, 0.1, 0.2).normalize(), RR(0.030, 0.050) * (0.7 + 0.6 * k), RR(0.0022, 0.0040), steps, mix3(DARK, WARM, R() * 0.3), 0.004);
    }
    return merge([skin(move(on, H), dog, earW), skin(under, dog, dogW)]);
  };
  parts.lokiFringe = fringe(64, 6);

  if (WHAT === 'shapes') {
    fs.writeFileSync(path.join(WORK, 'loki_shapes.json'), JSON.stringify({ headAt: hd, headScale: HS, parts: shapes }));
    return console.log('shapes: ' + Object.entries(shapes).map(([n, g]) => `${n} ${g.index.length / 3}`).join(', '));
  }
  const LOW = { lokiBody: 3500, lokiStrap: 650, lokiVest: 850, lokiHead: 2200, lokiJaw: 450, lokiMouth: 120, lokiTongue: 400, lokiNose: 220, lokiEyes: 420, lokiEars: 900 };
  for (const [name, g] of Object.entries(parts)) { if (!combed?.[name] && BUDGET[name]) simplify(g, BUDGET[name]); if (LOW[name]) { parts[name + 'Low'] = { ...g }; simplify(parts[name + 'Low'], LOW[name]); } }
  parts.lokiFringeLow = fringe(40, 3);
  // Everything was made, and its coat grown, on longer legs: now they are cut, and the rest comes down with them
  const CUT = 0.085, was = (y) => y + CUT * ss(0.045, 0.300, y), now = (y) => { let lo = y - CUT, hi = y; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (was(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
  for (const g of Object.values(parts)) {
    g.position = [...g.position]; g.normal = [...g.normal];
    for (let i = 0; i < g.position.length; i += 3) { const y = now(g.position[i + 1]), n = g.normal; g.position[i + 1] = y; n[i + 1] *= (was(y + 1e-4) - was(y - 1e-4)) / 2e-4; const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] /= l; }
  }
  for (const b of dog) b[2] = [b[2][0], now(b[2][1]), b[2][2]];
  hd[1] = now(hd[1]);
  const TYPE = { position: Float32Array, color: Float32Array, normal: Float32Array, uv: Float32Array, skinIndex: Uint8Array, skinWeight: Float32Array, index: Uint16Array };
  const out = { skeletons: { loki: dog }, headAt: hd, headScale: HS, eyes: EYE, parts: {} }, chunks = []; let off = 0;
  for (const [name, part] of Object.entries(parts)) {
    for (const [key, list] of Object.entries(part)) {
      let a = TYPE[key].from(list); if (key === 'normal') a = smallNormals(a); if (key === 'skinWeight') a = smallWeights(a); if (key === 'uv') a = Uint16Array.from(a, (v) => Math.round(clamp(v) * 65535));
      const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; (out.parts[name] ??= {})[key] = [a.constructor.name, off, a.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad;
    }
    console.log(`${name}: ${part.index.length / 3} triangles`);
  }
  fs.writeFileSync(path.join(OUT, 'loki.bin'), Buffer.concat(chunks)); fs.writeFileSync(path.join(OUT, 'loki.json'), JSON.stringify(out));
}
bakeLoki();
if (WHAT === 'models') await Promise.all([['color', 88], ['normal', 90]].map(([n, quality]) => sharp(path.join(WORK, `loki_${n}.png`)).removeAlpha().webp({ quality }).toFile(path.join(OUT, `loki_${n}.webp`))));
