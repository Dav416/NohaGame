"""Carves the rocks of the high mountain in Blender and photographs them, with the low plants that grow among them, and the stony ground seen from above.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/rocks.py [-- samples [rocks|scree]]

Writes assets/rocks.webp, laid out as assets/pines.webp: three tall crags, and a fourth column with a clump of grass and stones below and a boulder above.
Writes also assets/scree.webp: 4 x 4 m of ground that repeats, without light, because the game lights it.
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
ONLY = args[1] if len(args) > 1 else ""
CELL = (512, 1024)  # pixels of a tall crag
WIDE, TALL = 5.0, 10.0  # metres it covers; the small ones, a square of WIDE / 2


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def stone(name, rng, at, size, mat, detail=(96, 64), faces=26, turn=0.0):
    """A block split by many planes, with a rough skin. size: half of it across, deep and tall."""
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, detail[0], endpoint=False), np.linspace(0, math.pi, detail[1]), indexing="ij")
    way = np.stack([np.cos(a) * np.sin(b), np.sin(a) * np.sin(b), np.cos(b)], -1)
    cuts = unit(rng.standard_normal((faces, 3)))
    reach = rng.uniform(0.62, 1.0, faces)
    far = np.min(np.where((way @ cuts.T) > 0.05, reach / np.maximum(way @ cuts.T, 0.05), 9), -1).clip(0, 1.25)
    for k in range(4):  # cracks and grain
        w = rng.standard_normal((3, 3)) * 3.2 * 2**k
        far = far * (1 + 0.040 / 1.55**k * np.sin(way @ w[0] + 3 * np.sin(way @ w[1])) * np.cos(way @ w[2]))
    v = way * far[..., None] * np.asarray(size)
    c, s = math.cos(turn), math.sin(turn)
    v = np.stack([v[..., 0] * c - v[..., 2] * s, v[..., 1], v[..., 0] * s + v[..., 2] * c], -1) + at
    i, j = np.meshgrid(np.arange(detail[0]), np.arange(detail[1] - 1), indexing="ij")
    q = lambda i, j: (i % detail[0]) * detail[1] + j
    mesh(name, v, np.stack([q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)], -1).reshape(-1, 4), mat)


def grass(rng, x, wide, high, many, mats, flat=False):
    a, d = rng.uniform(0, 2 * math.pi, many), np.sqrt(rng.random(many))
    root = np.stack([x + np.cos(a) * d * wide, np.sin(a) * d * wide - 0.2, np.full(many, -0.03)], -1)
    rise = high * (0.15 + 0.85 * (1 - d**2)) * rng.uniform(0.5, 1.1, many)
    tip = root + np.stack([rng.standard_normal(many) * 0.35 * rise + 0.30 * rise, rng.standard_normal(many) * 0.3 * rise, rise], -1)  # all lean with the wind
    blades(rng, root, tip, rng.uniform(0.006, 0.011, many), mats)


def blades(rng, root, tip, width, mats):
    way = tip - root
    across = unit(np.cross(way, rng.standard_normal(way.shape))) * width[:, None]
    v = np.stack([root - across, root + across, tip], 1)
    which = rng.integers(len(mats), size=len(v))
    for k, mat in enumerate(mats):
        mine = v[which == k].reshape(-1, 3)
        mesh(f"grass{k}", mine, np.arange(len(mine)).reshape(-1, 3), mat)


def rock(name, dark, clear, moss):
    """Bands and stains, with some lichen on what looks up."""
    m = material(name, clear, 0.95)
    t = m.node_tree
    where, noise, ramp, bump, fine = [t.nodes.new("ShaderNode" + n) for n in ("NewGeometry", "TexNoise", "ValToRGB", "Bump", "TexNoise")]
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = 1.6, 9, 0.6
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 9, 8
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.34, 0.66
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*dark, 1), (*clear, 1)
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.9, 0.10
    side, up, mix = t.nodes.new("ShaderNodeSeparateXYZ"), t.nodes.new("ShaderNodeMapRange"), t.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    up.inputs["From Min"].default_value, up.inputs["From Max"].default_value, up.inputs["To Max"].default_value = 0.55, 0.95, 0.75
    mix.inputs["B"].default_value = (*moss, 1)
    face = t.nodes["Principled BSDF"]
    for a, b in [(where.outputs["Position"], noise.inputs["Vector"]), (where.outputs["Position"], fine.inputs["Vector"]), (noise.outputs[0], ramp.inputs[0]), (fine.outputs[0], bump.inputs["Height"]), (where.outputs["Normal"], side.inputs[0]),
                 (side.outputs["Z"], up.inputs["Value"]), (up.outputs[0], mix.inputs["Factor"]), (ramp.outputs[0], mix.inputs["A"]), (mix.outputs["Result"], face.inputs["Base Color"]), (bump.outputs[0], face.inputs["Normal"])]:
        t.links.new(a, b)
    return m


STRAW = [(0.30, 0.26, 0.09), (0.22, 0.24, 0.07), (0.40, 0.33, 0.13), (0.14, 0.18, 0.05)]
if ONLY != "scree":
    start(SAMPLES, (5.2, (1, 0.90, 0.76)), (1.25, (0.92, 0.96, 1)), (1.0, (0.62, 0.77, 1)))
    ROCK = [rock("grey", (0.10, 0.095, 0.095), (0.36, 0.34, 0.32), (0.27, 0.26, 0.13)), rock("brown", (0.115, 0.090, 0.072), (0.37, 0.31, 0.25), (0.25, 0.25, 0.11))]
    GRASS = [material(f"straw{i}", c, 0.8, thin=0.4) for i, c in enumerate(STRAW)]
    SPOTS = [-60, -20, 20, 60, 100]
    rng = np.random.default_rng(8)
    # Crags: a main block, others leaning on it, and rubble at the foot. None is as tall as a tree, so that the clouds are seen behind
    for x, blocks in zip(SPOTS, [
        [(0, 0, 2.6, 1.25, 1.0, 3.6, 0.05), (-1.0, 0.2, 1.4, 0.95, 0.9, 2.1, 0.18), (1.05, -0.1, 1.0, 0.95, 0.9, 1.6, -0.2)],
        [(-0.3, 0, 1.7, 1.55, 1.1, 2.3, -0.12), (1.0, 0.1, 1.2, 1.10, 0.9, 1.7, 0.25), (-1.4, -0.3, 0.6, 0.8, 0.8, 1.0, 0.1)],
        [(0.2, 0, 3.3, 1.0, 0.9, 4.4, -0.06), (-0.7, 0.1, 2.0, 0.9, 0.8, 2.8, 0.10), (0.9, -0.3, 0.7, 1.05, 0.8, 1.2, 0.3)],
    ]):
        for k, (a, d, z, w, l, h, turn) in enumerate(blocks):
            stone("block", rng, np.array([x + a, d, z]), (w, l, h), ROCK[k % 2], (260, 180), 34, turn)
        for _ in range(16):
            r = rng.uniform(0.12, 0.38)
            stone("rubble", rng, np.array([x + rng.uniform(-1.9, 1.9), rng.uniform(-1.4, -0.4), r * 0.4]), (r * 1.3, r, r), ROCK[rng.integers(2)], (40, 28), 16)
        grass(rng, x, 2.0, 0.30, 900, GRASS)
    for _ in range(7):
        r = rng.uniform(0.12, 0.30)
        stone("pebble", rng, np.array([SPOTS[3] + rng.uniform(-0.7, 0.7), rng.uniform(-0.5, 0.3), r * 0.4]), (r * 1.3, r, r), ROCK[rng.integers(2)], (40, 28), 16)
    grass(rng, SPOTS[3], 1.05, 0.55, 2200, GRASS)
    stone("boulder", rng, np.array([SPOTS[4], 0, 0.50]), (0.98, 0.8, 0.85), ROCK[0], (260, 180), 30, 0.1)
    stone("boulder", rng, np.array([SPOTS[4] + 0.62, -0.4, 0.22]), (0.42, 0.4, 0.38), ROCK[1], (120, 80), 22, 0.4)
    grass(rng, SPOTS[4], 1.1, 0.24, 800, GRASS)
    W, H = CELL
    sheet = np.zeros((H, W * 4, 4), np.float32)
    for k in range(3):
        sheet[:, k * W:(k + 1) * W] = photo(SPOTS[k], WIDE, TALL, W, H)
    for k in range(2):
        sheet[k * W:(k + 1) * W, 3 * W:] = photo(SPOTS[3 + k], WIDE / 2, WIDE / 2, W, W)
    save("rocks", sheet)

if ONLY != "rocks":
    SIDE = 4.0
    start(SAMPLES, (0.9, (1, 1, 1)), (0, (1, 1, 1)), (0.72, (1, 1, 1)), Vector((-0.5, 0.5, 0.9)).normalized())
    rng = np.random.default_rng(15)
    q = SIDE
    mesh("soil", [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [[0, 1, 2, 3]], material("soil", (0.13, 0.105, 0.070)))
    GREY = [material(f"stone{i}", c, 0.95) for i, c in enumerate([(0.30, 0.28, 0.26), (0.40, 0.37, 0.33), (0.22, 0.20, 0.19), (0.33, 0.28, 0.21)])]
    GRASS = [material(f"straw{i}", c, 0.95) for i, c in enumerate(STRAW)]
    moves = [np.array([i * SIDE, j * SIDE, 0]) for i in (-1, 0, 1) for j in (-1, 0, 1)]  # what leaves by one edge comes in by the opposite one
    for _ in range(420):
        r, at, seed = 0.035 + 0.16 * rng.random() ** 3.2, np.array([*rng.uniform(-SIDE / 2, SIDE / 2, 2), 0.0]), rng.integers(1 << 30)
        shape, which = (r * rng.uniform(0.9, 1.5), r, r * 0.6), rng.integers(4)
        for m in moves:
            if np.abs((at + m)[:2]).max() < SIDE / 2 + 0.3:
                stone("stone", np.random.default_rng(seed), at + m, shape, GREY[which], (28, 18), 16)
    many = 26000
    root = np.concatenate([rng.uniform(-SIDE / 2, SIDE / 2, (many, 2)), np.zeros((many, 1))], 1)
    wave = lambda v: np.sin(v * 2 * math.pi / SIDE)  # grass grows in patches
    root = root[rng.random(many) < 0.16 + 0.55 * np.clip(0.5 + 0.6 * wave(root[:, 0] + 0.6 * wave(root[:, 1])) * wave(root[:, 1] * 2 + 1), 0, 1)]
    way = np.stack([rng.uniform(0.02, 0.15, len(root)), rng.standard_normal(len(root)) * 0.06, rng.uniform(0.04, 0.14, len(root))], -1)
    width = rng.uniform(0.005, 0.010, len(root))
    blades(rng, np.concatenate([root + m for m in moves]), np.concatenate([root + way + m for m in moves]), np.tile(width, 9), GRASS)
    save("scree", photo(0, SIDE, SIDE, 1024, 1024, above=True), film=False, quality=80)
