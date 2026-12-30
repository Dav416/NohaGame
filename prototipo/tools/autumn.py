"""Grows autumn trees in Blender, leaf by leaf, and photographs them, and the ground covered with their leaves seen from above.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/autumn.py [-- samples]

Writes assets/autumn.webp: three trees (gold, orange and red) and a last narrow column with a heap of leaves below and a shrub above.
The sizes must match BROAD in src/forest.js. Writes also assets/fallen.webp: 4 x 4 m of ground that repeats, without light, because the game lights it.
"""
import math
import os
import sys

import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import material, mesh, photo, save, start  # noqa: E402  (Blender does not look for modules here by itself)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 48
TREE, SMALL, HIGH = 600, 248, 1024  # pixels
METRE = HIGH / 10  # pixels of a metre

COLOURS = {
    "gold": [(0.80, 0.42, 0.035), (0.86, 0.52, 0.07), (0.70, 0.30, 0.025), (0.48, 0.40, 0.05)],
    "orange": [(0.76, 0.21, 0.018), (0.82, 0.30, 0.025), (0.62, 0.13, 0.015), (0.84, 0.42, 0.04)],
    "red": [(0.52, 0.055, 0.016), (0.66, 0.11, 0.018), (0.38, 0.030, 0.016), (0.76, 0.22, 0.02)],
    "brown": [(0.36, 0.15, 0.040), (0.27, 0.105, 0.032), (0.46, 0.23, 0.065), (0.20, 0.075, 0.026)],
}
# A maple leaf: its outline from the stalk around, five points and the hollows between them
LOBES = np.array([(0, 0), (0.30, 0.06), (0.24, 0.22), (0.54, 0.42), (0.27, 0.50), (0.30, 0.74), (0.13, 0.70), (0, 1.0), (-0.13, 0.70), (-0.30, 0.74), (-0.27, 0.50), (-0.54, 0.42), (-0.24, 0.22), (-0.30, 0.06)])
FAN = np.array([[14, k, (k + 1) % 14] for k in range(14)])
OUTLINE = np.concatenate([LOBES, [(0, 0.42)]])


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def leaves(name, rng, at, facing, size, mats, share):
    """One leaf at each place, turned to `facing` and a little bent. share: how many of each colour."""
    along = unit(np.cross(facing, rng.standard_normal(at.shape)))
    across = np.cross(along, facing)
    x, y = OUTLINE[:, 0], OUTLINE[:, 1] - 0.4
    bend = (0.35 * x**2 + 0.22 * y**2)[None, :, None] * rng.uniform(-1, 1.4, (len(at), 1, 1))
    v = at[:, None] + size[:, None, None] * (across[:, None] * x[None, :, None] + along[:, None] * y[None, :, None] + facing[:, None] * bend)
    which = rng.choice(len(mats), len(at), p=share)
    for k, mat in enumerate(mats):
        mine = v[which == k]
        if len(mine):
            mesh(f"{name}{k}", mine, (np.arange(len(mine))[:, None, None] * 15 + FAN[None]).reshape(-1, 3), mat)


def tube(points, radius, mat, around=9):
    """A branch along some points."""
    p, r = np.asarray(points), np.asarray(radius)
    way = unit(np.gradient(p, axis=0))
    side = unit(np.cross(way, [0.31, 0.95, 0.05]))
    up = np.cross(side, way)
    a = np.linspace(0, 2 * math.pi, around, endpoint=False)
    v = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * up[:, None])
    i, j = np.meshgrid(np.arange(len(p) - 1), np.arange(around), indexing="ij")
    q = lambda i, j: i * around + j % around
    mesh("wood", v, np.stack([q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)], -1).reshape(-1, 4), mat, True)


def tree(seed, x, high, bare, colour, lobes, clumps=95, leaf=0.115, many=300, thick=0.021):
    """lobes: the masses of the crown, as (across, depth, height, radius) in metres. Clumps of leaves cover them, and each clump gets a branch from the nearest wood already grown.
    bare: metres of trunk without branches."""
    rng, mats = np.random.default_rng(seed), MATS[colour]
    lobes = np.array(lobes, float)
    share = lobes[:, 3] ** 2 / (lobes[:, 3] ** 2).sum()
    centres, apart, tries = [], 0.80 * lobes[:, 3].max() / 1.6, 0
    while len(centres) < clumps and tries < 6000:  # apart from each other, and most of them near the surface
        tries += 1
        a, b, h, r = lobes[rng.choice(len(lobes), p=share)]
        way = unit(rng.standard_normal(3))
        p = np.array([a, b, h]) + way * [1, 1, 0.78] * r * rng.uniform(0.45, 1) ** 0.5
        if all(np.linalg.norm((p - c) * [1, 1, 1.35]) > apart * (1 - tries / 9000) for c in centres):
            centres.append(p)
    centres = np.array(centres) + [x, 0, 0]
    top = lobes[:, 2].max() + 0.3 * lobes[:, 3].max()
    bow = lambda z: np.stack([x + 0.16 * np.sin(z * 0.9 + seed) * z / high, 0.10 * np.sin(z * 0.8), z], -1)
    trunk = bow(np.linspace(-0.05, top, 24))
    nodes, paths = [*trunk[trunk[:, 2] > bare * 0.8]], []
    # The main limbs first, one to each mass, then the clumps from the inside out
    limbs = lobes[:, :3] + [x, 0, 0]
    for c in [*limbs, *centres[np.argsort(np.linalg.norm(centres - [x, 0, bare], axis=1))]]:
        n = np.array(nodes)
        k = np.argmin(np.linalg.norm(n - c, axis=1) + 1.6 * np.maximum(0, n[:, 2] - c[2] + 0.35))
        t, long = np.linspace(0, 1, 9)[:, None], np.linalg.norm(c - n[k])
        path = n[k] + (c - n[k]) * t + np.sin(t * math.pi) * [0, 0, -0.08 * long] + 0.035 * rng.standard_normal((9, 3)) * np.sin(t * math.pi)
        nodes += [*path[2:]]
        paths.append((path, 0.028 * long + 0.018 if len(paths) < len(limbs) else 0.014 * long + 0.010))
    for path, r in paths:
        tube(path, np.linspace(r, max(0.005, r * 0.25), 9), BARK, 7)
    z = trunk[:, 2].clip(0)
    tube(trunk, thick * high * (1 - 0.85 * z / top) + thick * 3.6 * np.exp(-z * 3.2), BARK, 24)
    at = []
    for c in centres:
        spread = rng.uniform(0.19, 0.33) * (leaf / 0.115) ** 0.5
        off = rng.standard_normal((many, 3))
        off *= np.minimum(1, 2.1 / np.linalg.norm(off, axis=1, keepdims=True)) ** 1.6  # none strays far from its clump
        at.append(c + off * [spread * 1.15, spread * 1.15, spread * 0.68])
    at = np.concatenate(at)
    facing = unit(rng.standard_normal(at.shape) + [0, 0, 0.9])
    leaves("crown", rng, at, facing, rng.uniform(0.7, 1.25, len(at)) * leaf, mats, [0.42, 0.28, 0.20, 0.10])
    heap(seed + 1, x, min(1.5, 0.17 * high + 0.35), 0.10, 520, colour)  # what has fallen hides where the picture meets the ground


def heap(seed, x, wide, high, many, colour):
    rng = np.random.default_rng(seed)
    a, d = rng.uniform(0, 2 * math.pi, many), np.sqrt(rng.random(many)) * rng.uniform(0.8, 1.1, many)
    rise = high * (np.cos(np.clip(d, 0, 1) * math.pi) * 0.5 + 0.5)
    at = np.stack([x + np.cos(a) * d * wide, np.sin(a) * d * wide, rise * rng.uniform(0.75, 1.05, many) - 0.01], -1)
    leaves("heap", rng, at, unit(rng.standard_normal(at.shape) * 0.45 + [0, -0.1, 1]), rng.uniform(0.10, 0.17, many), [*MATS[colour], *MATS["brown"]], [0.26, 0.20, 0.14, 0.08, 0.12, 0.08, 0.08, 0.04])


# ---------- the trees, in the light of the park: low golden sun ahead, blue sky behind the player
start(SAMPLES, (5.6, (1, 0.74, 0.46)), (1.0, (1, 0.88, 0.74)), (0.95, (0.66, 0.74, 1)))
MATS = {k: [material(f"{k}{i}", c, 0.75, thin=0.48) for i, c in enumerate(v)] for k, v in COLOURS.items()}
BARK = material("bark", (0.10, 0.064, 0.042))
t = BARK.node_tree  # furrows along the trunk
where, stretch, noise, ramp, bump = [t.nodes.new("ShaderNode" + n) for n in ("NewGeometry", "Mapping", "TexNoise", "ValToRGB", "Bump")]
stretch.inputs["Scale"].default_value, noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = (1, 1, 0.16), 17, 5
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.38, 0.66
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.030, 0.018, 0.012, 1), (0.21, 0.145, 0.10, 1)
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.9, 0.05
for a, b in [(where.outputs["Position"], stretch.inputs[0]), (stretch.outputs[0], noise.inputs["Vector"]), (noise.outputs[0], ramp.inputs[0]), (noise.outputs[0], bump.inputs["Height"]),
             (ramp.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"]), (bump.outputs[0], t.nodes["Principled BSDF"].inputs["Normal"])]:
    t.links.new(a, b)

SPOTS = [-60, -30, 0, 30, 60]  # far enough apart so that none shades another
tree(5, SPOTS[0], 9.0, 1.7, "gold", [(-1.1, 0, 4.0, 1.2), (1.15, 0.3, 4.4, 1.15), (0.1, -0.2, 5.5, 1.65), (-0.5, 0.2, 7.0, 1.2), (0.65, 0, 6.8, 1.05), (0.05, 0, 8.0, 0.9)])
tree(9, SPOTS[1], 7.8, 1.4, "orange", [(-1.1, 0, 3.6, 1.2), (1.1, -0.2, 3.3, 1.15), (0.1, 0.3, 4.7, 1.7), (-0.6, 0, 5.7, 1.15), (0.7, 0, 5.6, 1.05), (0.0, 0, 6.7, 0.95)])
tree(14, SPOTS[2], 9.5, 1.9, "red", [(-1.0, 0, 4.6, 1.2), (1.15, 0.2, 4.1, 1.2), (0.0, -0.2, 5.7, 1.55), (0.55, 0, 6.9, 1.15), (-0.6, 0, 6.9, 1.0), (0.0, 0, 8.3, 0.95)])
heap(21, SPOTS[3], 1.02, 0.42, 1500, "orange")
tree(33, SPOTS[4], 2.0, 0.12, "gold", [(-0.42, 0, 0.75, 0.42), (0.42, 0, 0.85, 0.42), (0, 0, 1.2, 0.5)], 44, 0.075, 110, 0.016)
sheet = np.zeros((HIGH, TREE * 3 + SMALL, 4), np.float32)
for k in range(3):
    sheet[:, k * TREE:(k + 1) * TREE] = photo(SPOTS[k], TREE / METRE, 10, TREE, HIGH)
for k in range(2):
    sheet[k * SMALL:(k + 1) * SMALL, 3 * TREE:] = photo(SPOTS[3 + k], SMALL / METRE, SMALL / METRE, SMALL, SMALL)
save("autumn", sheet)

# ---------- the ground from above. An even light leaves the bare colours, with some shade between the leaves
SIDE, MANY = 4.0, 5200
start(SAMPLES, (0.9, (1, 1, 1)), (0, (1, 1, 1)), (0.72, (1, 1, 1)), Vector((-0.5, 0.5, 0.9)).normalized())
MATS = {k: [material(f"{k}{i}", c, 0.95) for i, c in enumerate(v)] for k, v in COLOURS.items()}
rng = np.random.default_rng(77)
q = SIDE
mesh("soil", [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [[0, 1, 2, 3]], material("soil", (0.085, 0.045, 0.022)))
place = np.concatenate([rng.uniform(-SIDE / 2, SIDE / 2, (MANY, 2)), np.sort(rng.random(MANY))[:, None] * 0.16 + 0.02], 1)
face, size = unit(rng.standard_normal((MANY, 3)) * 0.24 + [0, 0, 1]), rng.uniform(0.11, 0.19, MANY)
turn = unit(np.cross(face, rng.standard_normal((MANY, 3))))
every = [*MATS["gold"], *MATS["orange"], *MATS["red"], *MATS["brown"]]
# The old brown ones lie below, the fresh ones on top
fresh = np.array([0.13, 0.10, 0.07, 0.04, 0.13, 0.12, 0.07, 0.07, 0.05, 0.06, 0.02, 0.04, 0.04, 0.03, 0.02, 0.01])
old = np.array([0.04, 0.02, 0.05, 0.03, 0.05, 0.02, 0.06, 0.02, 0.04, 0.02, 0.05, 0.02, 0.17, 0.15, 0.13, 0.13])
colour = np.where(np.arange(MANY) > MANY * 0.45, rng.choice(16, MANY, p=fresh / fresh.sum()), rng.choice(16, MANY, p=old / old.sum()))
across, x, y = np.cross(turn, face), OUTLINE[:, 0], OUTLINE[:, 1] - 0.4
bend = (0.35 * x**2 + 0.22 * y**2)[None, :, None] * rng.uniform(-0.3, 1.0, (MANY, 1, 1))
shape = size[:, None, None] * (across[:, None] * x[None, :, None] + turn[:, None] * y[None, :, None] + face[:, None] * bend)
for k, mat in enumerate(every):
    # Copies on every side, so what leaves by one edge comes in by the opposite one
    v = np.concatenate([(place[colour == k] + [i * SIDE, j * SIDE, 0])[:, None] + shape[colour == k] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    mesh(f"fallen{k}", v, (np.arange(len(v))[:, None, None] * 15 + FAN[None]).reshape(-1, 3), mat)
save("fallen", photo(0, SIDE, SIDE, 1024, 1024, above=True), film=False, quality=80)
