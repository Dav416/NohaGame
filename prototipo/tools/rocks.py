"""Carves the rocks of the high mountain in Blender and photographs them, with the pines bent by the wind and the flowers that grow among them, and the meadow with stones seen from above.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/rocks.py [-- samples [rocks|scree]]

Writes assets/rocks.webp, laid out as assets/pines.webp: an outcrop, a pine leaning over rocks and a slim pine, and a fourth column with grass and flowers below and a boulder above.
Writes also assets/scree.webp: 4 x 4 m of ground that repeats, without light, because the game lights it.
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
CELL = (512, 1024)  # pixels of a tall crag
WIDE, TALL = 5.0, 10.0  # metres it covers; the small ones, a square of WIDE / 2


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def stone(name, rng, at, size, mat, detail=(96, 64), faces=26, turn=0.0, wear=1.0):
    """A block split by many planes, with a rough skin. size: half of it across, deep and tall. wear: how rough its skin is."""
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, detail[0], endpoint=False), np.linspace(0, math.pi, detail[1]), indexing="ij")
    way = np.stack([np.cos(a) * np.sin(b), np.sin(a) * np.sin(b), np.cos(b)], -1)
    cuts = unit(rng.standard_normal((faces, 3)))
    reach = rng.uniform(0.62, 1.0, faces)
    far = np.min(np.where((way @ cuts.T) > 0.05, reach / np.maximum(way @ cuts.T, 0.05), 9), -1).clip(0, 1.25)
    for k in range(4):  # cracks and grain
        w = rng.standard_normal((3, 3)) * 3.2 * 2**k
        far = far * (1 + wear * 0.040 / 1.55**k * np.sin(way @ w[0] + 3 * np.sin(way @ w[1])) * np.cos(way @ w[2]))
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
    """Granite: broad stains, a fine grain, a few cracks that wander, and lichen on what looks up."""
    m = material(name, clear, 0.95)
    t = m.node_tree
    new = lambda kind: t.nodes.new("ShaderNode" + kind)
    where, flat, layers, grain, cracks, side = new("NewGeometry"), new("Mapping"), new("TexNoise"), new("TexNoise"), new("TexVoronoi"), new("SeparateXYZ")
    flat.inputs["Scale"].default_value, flat.inputs["Rotation"].default_value = (0.8, 0.8, 1.5), (0.30, 0.45, 0)
    layers.inputs["Scale"].default_value, layers.inputs["Detail"].default_value, layers.inputs["Roughness"].default_value = 1.5, 10, 0.68
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 13, 8
    bent = new("Mix")
    bent.data_type, bent.blend_type, bent.inputs["Factor"].default_value = "RGBA", "ADD", 0.35
    bent.clamp_factor = False
    cracks.feature = "DISTANCE_TO_EDGE"
    cracks.inputs["Scale"].default_value = 0.55
    tone, gap, up, coat, lines, rough, deep = new("ValToRGB"), new("MapRange"), new("MapRange"), new("Mix"), new("Mix"), new("Bump"), new("Bump")
    tone.color_ramp.elements[0].position, tone.color_ramp.elements[1].position = 0.36, 0.60
    tone.color_ramp.elements[0].color, tone.color_ramp.elements[1].color = (*dark, 1), (*clear, 1)
    gap.inputs["From Max"].default_value, gap.inputs["To Min"].default_value = 0.016, 0.62
    up.inputs["From Min"].default_value, up.inputs["From Max"].default_value, up.inputs["To Max"].default_value = 0.55, 0.95, 0.70
    coat.data_type = lines.data_type = "RGBA"
    lines.blend_type, lines.inputs["Factor"].default_value = "MULTIPLY", 1
    coat.inputs["B"].default_value = (*moss, 1)
    rough.inputs["Strength"].default_value, rough.inputs["Distance"].default_value = 0.7, 0.05
    deep.inputs["Strength"].default_value, deep.inputs["Distance"].default_value = 0.8, 0.09
    face = t.nodes["Principled BSDF"]
    for a, b in [(where.outputs["Position"], flat.inputs["Vector"]), (flat.outputs[0], layers.inputs["Vector"]), (where.outputs["Position"], grain.inputs["Vector"]), (where.outputs["Position"], bent.inputs["A"]), (grain.outputs["Color"], bent.inputs["B"]), (bent.outputs["Result"], cracks.inputs["Vector"]),
                 (layers.outputs[0], tone.inputs[0]), (cracks.outputs["Distance"], gap.inputs["Value"]), (where.outputs["Normal"], side.inputs[0]), (side.outputs["Z"], up.inputs["Value"]),
                 (up.outputs[0], coat.inputs["Factor"]), (tone.outputs[0], coat.inputs["A"]), (coat.outputs["Result"], lines.inputs["A"]), (gap.outputs[0], lines.inputs["B"]), (lines.outputs["Result"], face.inputs["Base Color"]),
                 (grain.outputs[0], rough.inputs["Height"]), (layers.outputs[0], deep.inputs["Height"]), (deep.outputs[0], rough.inputs["Normal"]), (rough.outputs[0], face.inputs["Normal"])]:
        t.links.new(a, b)
    return m


def outcrop(rng, x, wide, high, many, turn):
    """Slabs that broke along the same planes: the tallest in the middle, and all leaning to the same side."""
    for k in range(many):
        off = (k / max(1, many - 1) * 2 - 1) if many > 1 else 0
        off += rng.uniform(-0.14, 0.14)
        tall = high * (1 - 0.62 * abs(off - 0.12) ** 1.3) * rng.uniform(0.72, 1.0)
        size = (wide * rng.uniform(0.30, 0.42), rng.uniform(0.6, 0.9), tall * 0.62)
        stone("slab", rng, np.array([x + off * wide * 0.78, rng.uniform(-0.45, 0.45) + 0.5 * (1 - abs(off)), tall * 0.42]), size, ROCK[rng.integers(2)], (200, 150), 15, turn + rng.uniform(-0.07, 0.07), 0.35)


def flowers(rng, x, wide, high, many, size, y=0.0):
    """Small open flowers over the grass, in families of one colour."""
    a, d = rng.uniform(0, 2 * math.pi, many), np.sqrt(rng.random(many)) * 0.92
    at = np.stack([x + np.cos(a) * d * wide, np.sin(a) * d * wide * 0.6 + y, high * (0.30 + 0.75 * (1 - d**2)) * rng.uniform(0.7, 1.1, many)], -1)
    open_flowers(rng, at, unit(rng.standard_normal((many, 3)) * 0.35 + [0, -0.8, 0.6]), size * rng.uniform(0.75, 1.25, many))


def open_flowers(rng, at, facing, size):
    along = unit(np.cross(facing, rng.standard_normal(at.shape)))
    across = np.cross(along, facing)
    a = np.linspace(0, 2 * math.pi, 20, endpoint=False)
    reach = 0.35 + 0.65 * np.abs(np.sin(a * 2.5)) ** 0.6
    which = rng.integers(len(BLOOM), size=len(at))
    fan = np.array([[k, (k + 1) % 20, 20] for k in range(20)])
    for k, mat in enumerate(BLOOM):
        for r, lift, look in ((reach, 0.0, mat), (np.full(20, 0.24), 0.12, HEART)):
            o, u, v, f, s = at[which == k], along[which == k], across[which == k], facing[which == k], size[which == k][:, None, None]
            ring = o[:, None] + s * (u[:, None] * (np.cos(a) * r)[None, :, None] + v[:, None] * (np.sin(a) * r)[None, :, None] + f[:, None] * (0.15 + lift))
            middle = o[:, None] + s * f[:, None] * lift
            both = np.concatenate([ring, middle], 1)
            if len(both):
                mesh("bloom", both, (np.arange(len(both))[:, None, None] * 21 + fan[None]).reshape(-1, 3), look)


STRAW = [(0.52, 0.42, 0.100), (0.31, 0.38, 0.075), (0.62, 0.48, 0.15), (0.20, 0.31, 0.055)]
PETALS = [(0.10, 0.16, 0.72), (0.92, 0.62, 0.04), (0.88, 0.87, 0.80), (0.74, 0.16, 0.38)]  # gentian, arnica, daisy and alpine rose
if ONLY != "scree":
    start(SAMPLES, (6.0, (1, 0.86, 0.66)), (1.0, (0.95, 0.96, 1)), (0.85, (0.66, 0.78, 1)), Vector((-0.80, -0.16, 0.58)).normalized())  # from the side, as over the peaks: it shows the edges of the stone
    ROCK = [rock("grey", (0.17, 0.145, 0.125), (0.47, 0.41, 0.34), (0.40, 0.36, 0.13)), rock("brown", (0.19, 0.135, 0.095), (0.50, 0.39, 0.28), (0.46, 0.32, 0.10))]
    GRASS = [material(f"straw{i}", c, 0.8, thin=0.4) for i, c in enumerate(STRAW)]
    BLOOM, HEART = [material(f"petal{i}", c, 0.7, thin=0.4) for i, c in enumerate(PETALS)], material("heart", (0.80, 0.42, 0.02), 0.8)
    PINE = {"needles": [material(f"needles{i}", c, thin=0.35) for i, c in enumerate([(0.105, 0.190, 0.050), (0.180, 0.270, 0.065), (0.065, 0.135, 0.045)])], "bark": material("bark", (0.24, 0.155, 0.100))}
    SPOTS = [-60, -20, 20, 60, 100]
    rng = np.random.default_rng(8)
    # None is as tall as a tree of the valley, so that the peaks are seen behind
    outcrop(rng, SPOTS[0], 1.8, 5.6, 8, -0.16)
    Pine(41, 5.6, 1.70, 1.15, 21, SPOTS[1] - 0.55, PINE, lean=1.05)
    outcrop(rng, SPOTS[1] - 0.2, 1.35, 1.3, 4, -0.2)
    Pine(53, 7.0, 1.45, 0.80, 30, SPOTS[2] - 0.30, PINE, lean=0.55)
    for k, x in enumerate(SPOTS[:3]):
        for _ in range((12, 8, 6)[k]):
            r = rng.uniform(0.12, 0.34)
            stone("rubble", rng, np.array([x + rng.uniform(-1.7, 1.7), rng.uniform(-1.5, -0.6), r * 0.35]), (r * 1.35, r, r), ROCK[rng.integers(2)], (48, 32), 12, 0.0, 0.4)
        grass(rng, x, 1.95, 0.50, 2600, GRASS)
        flowers(rng, x, 1.7, 0.40, 34, 0.075, -0.9)
    grass(rng, SPOTS[3], 1.08, 0.62, 3000, GRASS)
    flowers(rng, SPOTS[3], 1.0, 0.60, 110, 0.075)
    stone("boulder", rng, np.array([SPOTS[4] - 0.05, 0, 0.50]), (0.86, 0.8, 0.82), ROCK[0], (260, 180), 14, 0.1, 0.4)
    stone("boulder", rng, np.array([SPOTS[4] + 0.60, -0.4, 0.24]), (0.46, 0.4, 0.42), ROCK[1], (120, 80), 12, 0.4, 0.4)
    grass(rng, SPOTS[4], 1.1, 0.34, 1300, GRASS)
    flowers(rng, SPOTS[4], 1.0, 0.24, 30, 0.070, -0.7)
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
    mesh("soil", [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [[0, 1, 2, 3]], material("soil", (0.17, 0.16, 0.055)))
    GREY = [material(f"stone{i}", c, 0.95) for i, c in enumerate([(0.42, 0.38, 0.32), (0.52, 0.47, 0.39), (0.34, 0.30, 0.25), (0.46, 0.37, 0.27)])]
    GRASS = [material(f"straw{i}", [min(1, 1.45 * v) for v in c], 0.95) for i, c in enumerate(STRAW)]
    moves = [np.array([i * SIDE, j * SIDE, 0]) for i in (-1, 0, 1) for j in (-1, 0, 1)]  # what leaves by one edge comes in by the opposite one
    for _ in range(105):
        r, at, seed = 0.035 + 0.16 * rng.random() ** 3.2, np.array([*rng.uniform(-SIDE / 2, SIDE / 2, 2), 0.0]), rng.integers(1 << 30)
        shape, which = (r * rng.uniform(0.9, 1.5), r, r * 0.6), rng.integers(4)
        for m in moves:
            if np.abs((at + m)[:2]).max() < SIDE / 2 + 0.3:
                stone("stone", np.random.default_rng(seed), at + m, shape, GREY[which], (28, 18), 16)
    many = 52000
    root = np.concatenate([rng.uniform(-SIDE / 2, SIDE / 2, (many, 2)), np.zeros((many, 1))], 1)
    wave = lambda v: np.sin(v * 2 * math.pi / SIDE)  # grass grows in patches
    root = root[rng.random(many) < 0.55 + 0.45 * np.clip(0.5 + 0.6 * wave(root[:, 0] + 0.6 * wave(root[:, 1])) * wave(root[:, 1] * 2 + 1), 0, 1)]
    way = np.stack([rng.uniform(0.02, 0.15, len(root)), rng.standard_normal(len(root)) * 0.06, rng.uniform(0.04, 0.14, len(root))], -1)
    width = rng.uniform(0.005, 0.010, len(root))
    blades(rng, np.concatenate([root + m for m in moves]), np.concatenate([root + way + m for m in moves]), np.tile(width, 9), GRASS)
    BLOOM, HEART = [material(f"petal{i}", c, 0.95) for i, c in enumerate(PETALS)], material("heart", (0.80, 0.42, 0.02), 0.95)
    homes = rng.uniform(-SIDE / 2, SIDE / 2, (13, 2))  # flowers come in families
    at = (homes[rng.integers(len(homes), size=130)] + rng.standard_normal((130, 2)) * 0.32 + SIDE / 2) % SIDE - SIDE / 2
    at = np.concatenate([at, rng.uniform(0.15, 0.19, (130, 1))], 1)
    facing, size = unit(rng.standard_normal((130, 3)) * 0.22 + [0, 0, 1]), 0.044 * rng.uniform(0.75, 1.25, 130)
    for m in moves:
        open_flowers(np.random.default_rng(4), at + m, facing, size)
    save("scree", photo(0, SIDE, SIDE, 1024, 1024, above=True), film=False, quality=80)
