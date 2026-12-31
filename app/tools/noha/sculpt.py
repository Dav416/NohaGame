"""The head of Noha after her photos, for the app. Takes the sculpting tools of the prototype and changes only her face.
See noha.sh, which runs every step."""
import sys

FROM, TO = sys.argv[1], sys.argv[2]
t = open(FROM + '/bake.mjs', encoding='utf-8').read()


def cut(a, b, new):
    global t
    i = t.index(a)
    j = t.index(b, i)
    t = t[:i] + new + t[j:]


def swap(a, b):
    global t
    assert t.count(a) == 1, a
    t = t.replace(a, b)


cut("  const headF = (x, y, z) => {", "  const jawF =", """  // A wide skull, eyes that look ahead, a deep square muzzle with loose lips and a big nose
  const EYE = [0.0565, 0.0200, -0.0725], ER = 0.0195, YAW = 0.40, cy = Math.cos(YAW), sy = Math.sin(YAW);
  const headF = (x, y, z) => {
    const X = Math.abs(x);
    let d = el(x, y, z, [0, 0.006, 0.016], [0.091, 0.073, 0.106]);
    d = smin(d, el(X, y, z, [0.049, -0.032, -0.014], [0.040, 0.046, 0.064]), 0.04); d = smin(d, el(X, y, z, [0.044, 0.047, -0.040], [0.034, 0.020, 0.028]), 0.04);
    d = smin(d, rc(x, y, z, [0, -0.002, -0.085], [0, -0.004, -0.225], 0.045, 0.036), 0.045); d = smin(d, el(X, y, z, [0.026, -0.034, -0.165], [0.031, 0.045, 0.086]), 0.03);
    d = smin(d, el(X, y, z, [0.023, -0.040, -0.222], [0.026, 0.036, 0.033]), 0.022); d = smin(d, el(x, y, z, [0, -0.034, -0.222], [0.036, 0.034, 0.034]), 0.02); d = smin(d, rc(x, y, z, [0, -0.022, 0.045], [0, -0.058, 0.115], 0.072, 0.062), 0.06);
    d = smax(d, -rc(x, y, z, [0, 0.070, -0.085], [0, 0.092, 0.02], 0.004, 0.006), 0.03); // furrow of the forehead
    d = smax(d, -rc(x, y, z, [0, -0.020, -0.268], [0, -0.066, -0.262], 0.0010, 0.0016), 0.005); // under the nose
    const a = X - EYE[0], b = y - EYE[1], c = z - EYE[2], u = a * cy + c * sy, w = a * sy - c * cy, far = Math.hypot(a, b, c);
    d = smin(d, far - ER - 0.0036, 0.022); // lids
    d = smin(d, rc(X, y, z, [0.036, 0.0535, -0.0790], [0.069, 0.0465, -0.0630], 0.0090, 0.0070), 0.024); // brows: a fold of skin, higher towards the middle
    const lean = b + 0.10 * u, open = (Math.hypot(u / 0.0176, lean / (lean > 0 ? 0.0138 : 0.0146)) - 1) * 0.011;
    return smax(d, -Math.max(open, -w), 0.0025);
  };
""")
cut("  const lids = [];", "  parts.dogHead =", "")
swap("nets(headF, [-0.12, -0.16, -0.31], [0.12, 0.11, 0.24], 0.0058), ...lids]", "nets(headF, [-0.125, -0.16, -0.31], [0.125, 0.11, 0.24], 0.0036)]")
swap("dogHead: 7500", "dogHead: 9500")
cut("  parts.dogNose =", "  const eyes =", """  parts.dogNose = skin(move(nets((x, y, z) => { const X = Math.abs(x); let d = el(x, y, z, [0, 0.004, -0.254], [0.031, 0.024, 0.021]); d = smin(d, el(X, y, z, [0.018, -0.003, -0.258], [0.0175, 0.0175, 0.017]), 0.012); d = smax(d, -rc(X, y, z, [0.0125, -0.003, -0.284], [0.027, -0.007, -0.264], 0.0066, 0.0042), 0.005); return smax(d, -rc(x, y, z, [0, 0.000, -0.279], [0, -0.03, -0.270], 0.0012, 0.0022), 0.005); }, [-0.045, -0.035, -0.295], [0.045, 0.035, -0.22], 0.0026), H), dog, rigid('head'));
""")
swap("SphereGeometry(0.0172, 24, 16)", "SphereGeometry(ER, 28, 18)")
swap("makeTranslation(s * 0.0535, 0.0215, -0.0795)", "makeTranslation(s * EYE[0], EYE[1], EYE[2])")
swap("makeRotationY(-s * 0.75 + Math.PI / 2)", "makeRotationY(-s * YAW + Math.PI / 2)")
cut("  const ears = [1, -1]", "  parts.dogEars", """  // Broad and soft: set high and wide, they turn their outer side to the front and curl a little around the cheek
  const flap = (s) => {
    const P = [[0.068, 0.054, 0.016, 0.016, 0.010], [0.092, 0.050, 0.012, 0.034, 0.0115], [0.112, 0.026, 0.006, 0.053, 0.0105], [0.121, -0.022, 0.000, 0.060, 0.0095], [0.122, -0.074, -0.004, 0.057, 0.0085], [0.118, -0.118, -0.004, 0.050, 0.0070], [0.115, -0.142, -0.003, 0.043, 0.0062], [0.113, -0.158, -0.002, 0.031, 0.0050], [0.112, -0.167, -0.001, 0.018, 0.0038], [0.112, -0.171, 0.000, 0.005, 0.0020]];
    const N = 42, n = 22, c = [0, 1, 2, 3, 4].map((k) => new THREE.CatmullRomCurve3(P.map((p, i) => V(p[k], i, 0)))), pos = [], idx = [], turn = 0.72;
    for (let i = 0; i <= N; i++) for (let k = 0; k < n; k++) {
      const v = c.map((q) => q.getPoint(i / N).x), a = (k / n) * Math.PI * 2, wide = Math.cos(a), thick = Math.sin(a), w = v[3] * (1 + 0.04 * Math.sin(i * 0.5 + wide * 2));
      const curl = -0.20 * v[3] * wide * wide + 0.006 * Math.sin(i * 0.33 + wide * 1.7) * Math.min(1, (N - i) / 14), out = thick * v[4] + curl; // across the flap, away from the head
      pos.push(s * (v[0] - Math.sin(turn) * wide * w + Math.cos(turn) * out), v[1] + 0.10 * v[3] * wide * wide, v[2] - Math.cos(turn) * wide * w - Math.sin(turn) * out);
      if (i < N) { const p = i * n + k, q = i * n + (k + 1) % n, r = [p, p + n, q, q, p + n, q + n]; if (s > 0) [r[1], r[2], r[4], r[5]] = [r[2], r[1], r[5], r[4]]; idx.push(...r); }
    }
    for (const [ring, flip] of [[0, false], [N, true]]) for (let k = 1; k < n - 1; k++) { const r = [ring * n, ring * n + k, ring * n + k + 1]; if (flip !== s > 0) r.reverse(); idx.push(...r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { position: pos, normal: [...g.attributes.normal.array], index: idx };
  };
  const ears = [1, -1].map(flap);
""")
# Below its root the whole width of the ear flies, or it would break along the inner edge
swap("a = ss(0.056, 0.082, X), b = ss(0.015, -0.040, q), c = ss(-0.055, -0.105, q)", "a = Math.max(ss(0.066, 0.090, X), ss(0.046, 0.016, q)), b = ss(0.030, -0.055, q), c = ss(-0.040, -0.125, q)")
swap("earAt(s, 0.062, 0.042, 0.01)", "earAt(s, 0.076, 0.050, 0.014)")
swap("earAt(s, 0.101, -0.015, 0.026)", "earAt(s, 0.118, -0.008, 0.002)")
swap("earAt(s, 0.105, -0.080, 0.030)", "earAt(s, 0.122, -0.074, -0.004)")
swap("if (!combed[name]) simplify", "if (parts[name] && !combed[name]) simplify")  # the valley is no longer a model
open(TO + '/bake.mjs', 'w', encoding='utf-8').write(t)

t = open(FROM + '/noha.py', encoding='utf-8').read()
cut("            muzzle = smooth(-0.13", "            c = np.where(is_white[:, None], white * 0.8, c)", '''            muzzle = smooth(-0.10, -0.20, qz)
            red = np.array([0.100, 0.042, 0.027]) * (0.75 + 0.5 * tone)
            tip = smooth(-0.195, -0.235, qz + 0.10 * np.maximum(0, -qy - 0.045))  # reddish around the nose and on the lips
            c = c * (1 - 0.75 * tip[:, None]) + red * 0.75 * tip[:, None]
            eye = np.linalg.norm(np.stack([np.abs(qx) - 0.0565, qy - 0.020, qz + 0.0725], 1), axis=1)
            ring = (smooth(0.034, 0.024, eye) * (0.55 + 0.45 * smooth(0.026, 0.012, qy)))[:, None]  # reddish lids, more so the lower one
            c = c * (1 - 0.85 * ring) + np.array([0.150, 0.056, 0.030]) * 0.85 * ring
            # A thin line from the top of the head, that opens in grey hair over the bridge of the nose
            wide = 0.0022 + 0.0245 * smooth(-0.085, -0.165, qz)
            line = smooth(1.5, 0.5, np.abs(qx + 0.005 * (noise(p * 26) - 0.5)) / wide) * (qy > 0.0)
            line *= smooth(0.035, -0.01, qz) * smooth(-0.250, -0.215, qz) * (0.72 - 0.22 * muzzle)
            grey = muzzle * (0.05 + 0.11 * smooth(0.01, -0.05, qy) * smooth(-0.12, -0.19, qz)) * (0.35 + 1.3 * (noise(p * 120) > 0.5)) * (1 - 0.55 * tip)
            is_white = rng.random(n) < np.clip(line + grey, 0, 0.9)
''')
swap("c = np.where(is_white[:, None], white * 0.8, c)", "c = np.where(is_white[:, None], white * 0.5, c)")
# Her brown, a little brighter and warmer than in the prototype; the white hairs stay as they were
swap("np.array([0.030, 0.0125, 0.0080]) * (1 - tone) + np.array([0.074, 0.031, 0.0180]) * tone", "np.array([0.040, 0.0160, 0.0092]) * (1 - tone) + np.array([0.096, 0.0385, 0.0205]) * tone")
swap("c = brown * 0.82", "c = brown * 0.80")
open(TO + '/noha.py', 'w', encoding='utf-8').write(t)
