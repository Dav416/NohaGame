# ---------- which way the hair lies, and its colour
def flow(name, p):
    x, y, z = p.T
    d = np.zeros_like(p)
    if name == "lokiBody":
        leg = smooth(0.38, 0.27, y)
        d[:, 1] = -0.28 - 1.6 * leg
        d[:, 2] = 1.0 - 0.75 * leg
        d[:, 1] -= 0.75 * smooth(-0.30, -0.44, z) * smooth(0.50, 0.60, y)
        tail = smooth(0.50, 0.56, z) * smooth(0.52, 0.56, y)
        d[:, 1] = d[:, 1] * (1 - tail) + 1.2 * tail
        d += 0.25 * np.stack([noise(p * 7 + 3) - 0.5, noise(p * 7 + 19) - 0.5, noise(p * 7 + 41) - 0.5], 1) * 2
    elif name == "lokiEars":  # wavy
        d[:, 1] = -1
        d[:, 2] = 0.12 + 0.55 * np.sin(y * 95 + noise(p * 22) * 5)
    else:
        d[:, 1] = -0.15
        d[:, 2] = 1.0
        d[:, 0] = np.sign(x) * 0.22
    return d


def coat(name, p, d, head_at, head_scale):
    """Linear RGB of every hair, from the photos of Loki: blue, almost black on his back, and fire."""
    x, y, z = p.T
    n = len(p)
    tone = noise(p * 16 + 5)[:, None]
    loose = 0.030 * (noise(p * 42) - 0.5) + 0.014 * (rng.random(n) - 0.5)  # no border is a clean line
    black = np.array([0.0062, 0.0064, 0.0084]) * (1 - tone) + np.array([0.0092, 0.0096, 0.0126]) * tone
    fire = np.array([0.105, 0.036, 0.0115]) * (1 - tone) + np.array([0.170, 0.062, 0.0200]) * tone

    def blend(c, other, much):
        return c + (other - c) * np.clip(much, 0, 1)[:, None]

    def spot(c, r):
        q = (np.stack([np.abs(x), y, z], 1) - np.array(c)) / np.array(r)
        return smooth(1.15, 0.80, np.linalg.norm(q, axis=1) + loose * 6)

    if name == "lokiBody":
        c = black
        hind = smooth(0.06, 0.10, z)
        up = y + loose
        much = hind * smooth(0.245, 0.175, up) + (1 - hind) * smooth(0.235, 0.165, up)
        much = np.maximum(much, 0.9 * hind * smooth(0.36, 0.24, up + 0.9 * np.maximum(0, np.abs(x) - 0.075)))  # higher on the inner side
        much = np.maximum(much, spot((0.050, 0.425, -0.480), (0.040, 0.046, 0.060)))  # two on his chest
        much = np.maximum(much, spot((0.0, 0.485, 0.560), (0.060, 0.055, 0.050)))  # under the tail
        much = np.maximum(much, 0.55 * smooth(0.345, 0.315, up) * smooth(0.10, 0.05, np.abs(x)))  # belly
        much = much * (1 - 0.78 * smooth(0.050, 0.028, up))  # dark toes
        c = blend(c, fire * 0.9, much)
        head = smooth(0.745, 0.815, y + (-0.635 - z) * 0.5 + loose) * (z < -0.42)
        c = blend(c, np.array([0.0190, 0.0196, 0.0240]) * (0.8 + 0.4 * tone), head)
    else:
        q = (p - head_at) / head_scale
        qx, qy, qz = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        blue = np.array([0.0260, 0.0268, 0.0325]) * (1 - tone) + np.array([0.0400, 0.0412, 0.0490]) * tone
        silver = np.array([0.160, 0.158, 0.168]) * (1 - tone) + np.array([0.230, 0.228, 0.238]) * tone
        lo = loose * 0.55
        if name == "lokiEars":
            c = black * 1.05 + np.array([0.0050, 0.0018, 0.0]) * tone  # brown where the light goes through
            c = blend(c, blue * 0.8, smooth(-0.005, 0.045, qy))
        elif name == "lokiJaw":
            c = fire * 0.62
        else:
            # Darker at the nape, grey on the forehead and silver down the bridge of his nose
            c = blend(blue, black * 1.15, smooth(0.045, 0.110, qz + lo))
            bridge = smooth(-0.075, -0.165, qz + lo) * smooth(-0.022, 0.006, qy + lo + 0.10 * np.minimum(0, qz + 0.16))
            c = blend(c, silver, bridge * (0.38 + 0.24 * rng.random(n)))  # all of it grey, and no loose white hairs
            c = blend(c, blue * 0.8, 0.75 * smooth(0.011, 0.003, qx) * smooth(-0.200, -0.235, qz))  # a dark line behind the nose
            low = 0.004 + 0.13 * np.minimum(0, qz + 0.07)
            side = smooth(low + 0.008, low - 0.014, qy + lo) * smooth(-0.020, -0.065, qz + lo) * smooth(0.010, 0.020, qx + 0.3 * np.maximum(0, -0.030 - qy))
            c = blend(c, fire * 0.72, 0.92 * side)
            c = blend(c, fire * 0.5, 0.85 * smooth(-0.040, -0.058, qy + lo) * smooth(0.06, 0.02, qz))  # throat
            brow = np.linalg.norm(np.stack([(qx - 0.0345) / 0.0125, (qy - 0.0470) / 0.0125, (qz + 0.083) / 0.022], 1), axis=1)
            c = blend(c, fire * 0.85, 0.85 * smooth(1.45, 0.55, brow + lo * 16))
            eye = np.linalg.norm(np.stack([qx - 0.0500, qy - 0.0180, qz + 0.0740], 1), axis=1)
            c = blend(c, np.array([0.012, 0.010, 0.011]), 0.9 * smooth(0.0255, 0.0215, eye))  # dark lids
    spread = {"lokiBody": 0.70, "lokiEars": 0.70}.get(name, 0.42)
    return c * (1 - spread / 2 + spread * rng.random(n))[:, None]
