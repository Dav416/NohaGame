"""The lights of the city at night, for valley.py. They are painted one by one over its picture, on the real ground of the valley.

From this far a window is smaller than a pixel: drawn as windows, all together were only yellow stains.
Coordinates are those of valley.py: X right, Y ahead, Z up, in metres from the path.
"""
import numpy as np

GOLD, WARM, COLD, RED = np.array([1, 0.50, 0.14]), np.array([1, 0.74, 0.42]), np.array([0.70, 0.86, 1]), np.array([1, 0.06, 0.03])


def blur(a, size, axis):
    w = np.exp(-0.5 * (np.arange(-3 * size, 3 * size + 1) / size) ** 2)
    return np.apply_along_axis(lambda line: np.convolve(line, w / w.sum(), "same"), axis, a)


def lights(strip, eye, view, ground_grid, towers, height, fbm, smooth):
    """strip: the picture, as light, from the bottom up. view: arc it covers, and its lowest and highest slope. ground_grid: angles, distances and heights of the terrain. towers: x, y and how tall each building is."""
    rng = np.random.default_rng(77)
    high_px, wide_px = strip.shape[:2]
    arc, low, high = view
    angle, radius, tall = ground_grid
    px = wide_px / 3072
    above = np.maximum.accumulate((tall - eye) / radius[:, None], 0)  # how high the ground hides what is behind it, along each direction
    light = np.zeros((high_px, wide_px, 3))

    def shine(x, y, z, colour, power, size):
        """Each light, a soft dot. z: metres over the ground. size: pixels. Returns how many are seen."""
        d = np.hypot(x, y)
        way, up = np.arctan2(x, y), (height(x, y) + z - eye) / d
        ring = np.clip(np.searchsorted(radius, d) - 1, 0, len(radius) - 1)
        spoke = np.clip(np.round((way - angle[0]) / (angle[1] - angle[0])).astype(int), 0, len(angle) - 1)
        u, v = (way / arc + 0.5) * wide_px - 0.5, (up - low) / (high - low) * high_px - 0.5
        seen = (up > above[ring, spoke] - 0.0006) & (u > 0) & (u < wide_px - 1) & (v > 0) & (v < high_px - 1)
        u, v, power, size = u[seen], v[seen], np.broadcast_to(power, d.shape)[seen], size * px
        colour = np.broadcast_to(colour, (len(d), 3))[seen]
        i, j = np.round(u).astype(int), np.round(v).astype(int)
        far = int(np.ceil(3 * size))
        for a in range(-far, far + 1):
            for b in range(-far, far + 1):
                k = power * np.exp(-((i + a - u) ** 2 + (j + b - v) ** 2) / (2 * size**2))
                inside = (i + a >= 0) & (i + a < wide_px) & (j + b >= 0) & (j + b < high_px)
                np.add.at(light, ((j + b)[inside], (i + a)[inside]), (colour * k[:, None])[inside])
        return int(seen.sum())

    def spread(x, y):
        """Where there is city: thinner towards its edges and up the hillsides."""
        d, ground = np.hypot(x, y), height(x, y)
        return smooth(700, 1250, d) * smooth(6400, 4200, d) * smooth(460, 60, ground) * smooth(2900, 700, x - 0.12 * y), ground, d

    # Avenues: long lines of golden lamps along the valley, and others that cross them
    counts = {"avenues": 0}
    for k in range(26):
        long = k < 11
        s = np.arange(-900, 6400, 30.0)
        off = (-3900 + 480 * k + 120 * rng.uniform(-1, 1)) if long else 900 + 330 * (k - 11) + 90 * rng.uniform(-1, 1)
        bend = 210 * np.sin(s / rng.uniform(900, 1700) + rng.uniform(0, 6)) + 0.10 * rng.uniform(-1, 1) * s
        x, y = (off + bend, s) if long else (s - 5000, off + 0.6 * bend)
        there, ground, d = spread(x, y)
        keep = (rng.random(len(x)) < 1.25 * there) & (ground < 90)
        great = 1.0 if k % 3 == 0 else 0.5
        for side in (-9, 9):
            power = great * 1.30 * (1400 / d[keep]) ** 0.55 * rng.uniform(0.75, 1.2, keep.sum())
            counts["avenues"] += shine((x + (side if long else 0))[keep], (y + (0 if long else side))[keep], 9.0, GOLD, power, 0.80)

    # Homes: in quarters, and along the streets that go around the hills, one over another
    # On the hills they stay together and low, and get dimmer: loose ones looked like stars
    many = 700000
    x, y = rng.uniform(-5600, 2900, many), rng.uniform(-900, 6400, many)
    there, ground, d = spread(x, y)
    quarter = smooth(0.36, 0.60, fbm(x * 0.0021 + 9, y * 0.0021 + 31, 3))
    hill = smooth(-60, 40, ground)
    street = np.where((ground % 26) < 9, 1.0, 0.22)
    keep = rng.random(many) < there * (0.097 * (1 - hill) * (0.10 + 0.90 * quarter) + 0.95 * street * hill * quarter**1.5 * smooth(270, 30, ground) ** 1.5)
    x, y, d, hill = x[keep], y[keep], d[keep], hill[keep]
    n = len(x)
    kind = rng.random((n, 1))
    colour = np.where(kind < 0.50, WARM, np.where(kind < 0.86, GOLD, COLD)) * rng.uniform(0.85, 1.1, (n, 3))
    power = 0.62 * rng.lognormal(-0.5, 0.75, n).clip(0, 3.2) * (1500 / d) ** 0.5 * (1 - 0.45 * hill)
    counts["homes"] = shine(x, y, 4.0, colour, power, 0.62)
    great = rng.random(n) < 0.016 * (1 - hill)  # a few with a halo: squares, stadiums and stations
    counts["squares"] = shine(x[great], y[great], 14.0, colour[great], 1.3, 1.2)
    shine(x[great], y[great], 14.0, colour[great], 0.12, 4.5)

    # Red ones on some of the tallest towers
    top = towers[np.argsort(-towers[:, 2])[:260:9]]
    counts["towers"] = shine(top[:, 0], top[:, 1], top[:, 2] + 4, RED, 0.95, 0.95)
    print("LIGHTS", counts)

    # What all of them leave in the air: a glow over the busiest quarters
    air = blur(blur(light, int(9 * px), 0), int(26 * px), 1) * 0.42 + blur(blur(light, int(30 * px), 0), int(90 * px), 1) * 0.50
    out = strip.copy()
    out[..., :3] += (light + air * [1, 0.80, 0.62]) * strip[..., 3:4]
    return out
