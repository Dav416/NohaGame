"""Grows the plants of the lake in spring in Blender and photographs them: green pines, wild flowers, a shrub in bloom, and the meadow seen from above.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/spring.py [-- samples [trees|meadow]]

Writes assets/spring.webp, laid out as assets/pines.webp: three tall pines, and a fourth column with wild flowers below and a shrub in bloom above.
Writes also assets/meadow.webp: 4 x 4 m of ground that repeats, without light, because the game lights it.
"""
import math
import os
import sys

import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from conifer import Pine  # noqa: E402  (Blender does not look for modules here by itself)
from studio import material, mesh, photo, save, start  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 48
ONLY = args[1] if len(args) > 1 else ""
CELL = (512, 1024)  # pixels of a tall pine
WIDE, TALL = 5.0, 10.0  # metres it covers; the small ones, a square of WIDE / 2

GREENS = [(0.10, 0.24, 0.035), (0.15, 0.32, 0.05), (0.065, 0.17, 0.028), (0.21, 0.36, 0.07)]
PETALS = {"white": (0.86, 0.86, 0.80), "yellow": (0.90, 0.60, 0.03), "pink": (0.82, 0.22, 0.42), "violet": (0.33, 0.16, 0.66)}
HEART = (0.80, 0.42, 0.02)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def blades(name, rng, root, tip, width, mats):
    """Grass: each blade, two pieces that get thinner and bend towards their tip."""
    way = tip - root
    across = unit(np.cross(way, rng.standard_normal(way.shape))) * width[:, None]
    middle = root + way * 0.55 + np.array([0, 0, 0.10]) * np.linalg.norm(way, axis=1, keepdims=True)
    v = np.stack([root - across, root + across, middle + across * 0.8, middle - across * 0.8, tip], 1)
    which = rng.integers(len(mats), size=len(v))
    for k, mat in enumerate(mats):
        mine = v[which == k]
        at = np.arange(len(mine))[:, None, None] * 5
        mesh(f"{name}{k}", mine, (at + np.array([[0, 1, 2], [0, 2, 3], [3, 2, 4]])[None]).reshape(-1, 3), mat)


def flowers(name, rng, at, facing, size, petal, heart, petals=7):
    """Open flowers: petals around a heart."""
    along = unit(np.cross(facing, rng.standard_normal(at.shape)))
    across = np.cross(along, facing)
    a = np.linspace(0, 2 * math.pi, petals * 4, endpoint=False)
    far = 0.30 + 0.70 * np.abs(np.sin(a * petals / 2)) ** 0.6  # petals and the gaps between them
    ring = lambda r, up: at[:, None] + size[:, None, None] * (across[:, None] * (np.cos(a) * r)[None, :, None] + along[:, None] * (np.sin(a) * r)[None, :, None] + facing[:, None] * up)
    n = len(a)
    fan = np.array([[k, (k + 1) % n, n] for k in range(n)])
    for part, r, up, mat in (("petals", far, 0.16, petal), ("heart", np.full(n, 0.27), 0.10, heart)):
        v = np.concatenate([ring(r, up), at[:, None] + facing[:, None] * size[:, None, None] * (0.0 if part == "petals" else 0.22)], 1)
        mesh(name + part, v, (np.arange(len(v))[:, None, None] * (n + 1) + fan[None]).reshape(-1, 3), mat)


def tuft(seed, x, wide, high, many, blooms, low=0.10):
    """Grass and wild flowers in a mound: taller in the middle, so that its picture has no straight edge."""
    rng = np.random.default_rng(seed)
    a, d = rng.uniform(0, 2 * math.pi, many), np.sqrt(rng.random(many))
    root = np.stack([x + np.cos(a) * d * wide, np.sin(a) * d * wide, np.full(many, -0.03)], -1)
    rise = high * (low + (1 - low) * (1 - d**2)) * rng.uniform(0.55, 1.1, many)
    lean = rng.standard_normal((many, 2)) * 0.22 + np.stack([np.cos(a), np.sin(a)], -1) * (0.30 * d)[:, None]
    blades("grass", rng, root, root + np.concatenate([lean * rise[:, None], rise[:, None]], 1), rng.uniform(0.006, 0.011, many), GRASS)
    for k, (kind, count, size) in enumerate(blooms):
        a, d = rng.uniform(0, 2 * math.pi, count), np.sqrt(rng.random(count)) * 0.94
        root = np.stack([x + np.cos(a) * d * wide, np.sin(a) * d * wide, np.zeros(count)], -1)
        rise = high * (low + (1 - low) * (1 - d**2)) * rng.uniform(0.75, 1.25, count)
        top = root + np.stack([rng.standard_normal(count) * 0.05, rng.standard_normal(count) * 0.05, rise], -1)
        blades("stems", rng, root, top, np.full(count, 0.006), GRASS[:1])
        flowers(f"{kind}{k}", rng, top, unit(rng.standard_normal((count, 3)) * 0.40 + [0, -0.75, 0.75]), size * rng.uniform(0.75, 1.2, count), BLOOM[kind], BLOOM["heart"])


def shrub(seed, x, lobes, leaves, blooms):
    """A round bush covered in flowers. lobes: its masses, as (across, depth, height, radius) in metres."""
    rng, lobes = np.random.default_rng(seed), np.array(lobes, float)
    share = lobes[:, 3] ** 2 / (lobes[:, 3] ** 2).sum()

    def around(count, least):
        lobe = lobes[rng.choice(len(lobes), count, p=share)]
        way = unit(rng.standard_normal((count, 3)))
        far = rng.uniform(least, 1.0, count) * (1 + 0.10 * np.sin(way[:, 0] * 9 + seed) * np.cos(way[:, 2] * 8))
        return lobe[:, :3] + way * (lobe[:, 3] * far)[:, None] * [1, 1, 0.92] + [x, 0, 0], way

    at, way = around(leaves, 0.55)
    keep = at[:, 2] > 0.02
    at, way = at[keep], way[keep]
    aim = unit(way + rng.standard_normal(at.shape) * 0.7)
    blades("leaves", rng, at, at + aim * rng.uniform(0.05, 0.10, (len(at), 1)), rng.uniform(0.013, 0.022, len(at)), LEAVES)
    at, way = around(blooms, 0.96)
    keep = at[:, 2] > 0.12
    at, way = at[keep], way[keep]
    for kind, mine in (("pink", rng.random(len(at)) < 0.7), ("white", None)):
        mine = mine if mine is not None else ~last
        last = mine
        flowers("bloom" + kind, rng, at[mine], unit(way[mine] + rng.standard_normal((mine.sum(), 3)) * 0.35), rng.uniform(0.045, 0.075, mine.sum()), BLOOM[kind], BLOOM["heart"], 5)
    tuft(seed + 1, x, 1.0, 0.24, 900, [("white", 10, 0.05)])


if ONLY != "meadow":
    # A clear morning: the sun of the game, whiter, and a blue sky behind the player
    start(SAMPLES, (5.4, (1, 0.90, 0.72)), (1.25, (0.96, 0.98, 1)), (1.05, (0.66, 0.80, 1)))
    LOOKS = {"needles": [material("needles0", (0.085, 0.200, 0.045), thin=0.35), material("needles1", (0.150, 0.300, 0.060), thin=0.35), material("needles2", (0.055, 0.145, 0.042), thin=0.35)],
             "bark": material("bark", (0.15, 0.085, 0.050))}
    GRASS = [material(f"grass{i}", c, 0.7, thin=0.45) for i, c in enumerate(GREENS)]
    LEAVES = [material(f"leaves{i}", c, 0.6, thin=0.35) for i, c in enumerate([(0.045, 0.14, 0.035), (0.08, 0.20, 0.04), (0.03, 0.10, 0.03)])]
    BLOOM = {k: material(k, c, 0.7, thin=0.40) for k, c in PETALS.items()} | {"heart": material("heart", HEART, 0.8)}
    SPOTS = [-60, -20, 20, 60, 100]  # far enough apart so that none shades another
    Pine(5, 9.4, 2.15, 1.05, 46, SPOTS[0], LOOKS)
    Pine(17, 8.3, 2.05, 0.75, 41, SPOTS[1], LOOKS, lean=0.12)
    Pine(29, 9.1, 1.75, 0.90, 46, SPOTS[2], LOOKS, lean=-0.15)
    for k in range(3):  # what grows at the foot hides where the picture meets the ground
        tuft(60 + k, SPOTS[k], 1.35, 0.34, 1500, [("white", 26, 0.055), (("yellow", "violet", "pink")[k], 22, 0.055)])
    tuft(71, SPOTS[3], 1.10, 0.72, 2600, [("white", 46, 0.085), ("yellow", 34, 0.075), ("violet", 34, 0.075), ("pink", 26, 0.080)], 0.12)
    shrub(83, SPOTS[4], [(-0.42, 0, 0.62, 0.52), (0.45, 0.05, 0.58, 0.50), (0.02, 0, 1.02, 0.60), (0.0, -0.25, 0.45, 0.48)], 15000, 620)
    W, H = CELL
    sheet = np.zeros((H, W * 4, 4), np.float32)
    for k in range(3):
        sheet[:, k * W:(k + 1) * W] = photo(SPOTS[k], WIDE, TALL, W, H)
    for k in range(2):
        sheet[k * W:(k + 1) * W, 3 * W:] = photo(SPOTS[3 + k], WIDE / 2, WIDE / 2, W, W)
    save("spring", sheet)

if ONLY != "trees":
    # The ground from above. An even light leaves the bare colours, with some shade between the blades
    SIDE, MANY = 4.0, 52000
    start(SAMPLES, (0.9, (1, 1, 1)), (0, (1, 1, 1)), (0.72, (1, 1, 1)), Vector((-0.5, 0.5, 0.9)).normalized())
    GRASS = [material(f"grass{i}", [1.45 * v for v in c], 0.95) for i, c in enumerate(GREENS)]
    BLOOM = {k: material(k, c, 0.95) for k, c in PETALS.items()} | {"heart": material("heart", HEART, 0.95)}
    rng = np.random.default_rng(91)
    q = SIDE
    mesh("soil", [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [[0, 1, 2, 3]], material("soil", (0.045, 0.070, 0.018)))

    def everywhere(at, *others):
        """Copies on every side, so what leaves by one edge comes in by the opposite one."""
        moves = [(i * SIDE, j * SIDE, 0) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        out, kept = np.concatenate([at + m for m in moves]), [np.concatenate([o] * 9) for o in others]
        near = np.abs(out[:, :2]).max(1) < SIDE / 2 + 0.4
        return out[near], *[o[near] for o in kept]

    root = np.concatenate([rng.uniform(-SIDE / 2, SIDE / 2, (MANY, 2)), np.zeros((MANY, 1))], 1)
    a, long = rng.uniform(0, 2 * math.pi, MANY), rng.uniform(0.07, 0.19, MANY)
    way = np.stack([np.cos(a) * long, np.sin(a) * long, rng.uniform(0.04, 0.16, MANY)], -1)
    root, way, width = everywhere(root, way, rng.uniform(0.005, 0.010, MANY))
    blades("grass", rng, root, root + way, width, GRASS)
    # Flowers come in families: many together and then none
    homes = rng.uniform(-SIDE / 2, SIDE / 2, (15, 2))
    for k, (kind, count, size) in enumerate([("white", 170, 0.060), ("yellow", 110, 0.052), ("violet", 80, 0.050), ("pink", 60, 0.054)]):
        at = homes[rng.integers(len(homes), size=count)] + rng.standard_normal((count, 2)) * 0.34
        at = np.concatenate([(at + SIDE / 2) % SIDE - SIDE / 2, rng.uniform(0.17, 0.21, (count, 1))], 1)
        at, facing, wide = everywhere(at, unit(rng.standard_normal((count, 3)) * 0.22 + [0, 0, 1]), size * rng.uniform(0.75, 1.25, count))
        flowers(f"{kind}{k}", rng, at, facing, wide, BLOOM[kind], BLOOM["heart"])
    save("meadow", photo(0, SIDE, SIDE, 1024, 1024, above=True), film=False, quality=80)
