"""Builds the walls and the roof of the stone houses in Blender, at the blue hour, and photographs them from the front.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/village.py [-- samples]

Writes assets/village.webp, 2048 x 1024, at 160 pixels a metre: on the left the gable, 4.8 x 6.4 m; on the right the front above and the roof below, 8 x 3.2 m each.
The game folds them into houses: see World._houses().
"""
import math
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import material, mesh, photo, save, start  # noqa: E402  (Blender does not look for modules here by itself)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 64
FRONT, GABLE, ROOF = 0.0, 20.0, 40.0  # where each one stands
rng = np.random.default_rng(4)


def grain(name, color, scale, much, depth):
    """A material with stains and a rough skin."""
    m = material(name, color, 0.9)
    t = m.node_tree
    where, noise, ramp, bump = [t.nodes.new("ShaderNode" + n) for n in ("NewGeometry", "TexNoise", "ValToRGB", "Bump")]
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = scale, 8
    for k, f in enumerate((1 - much, 1 + much)):
        ramp.color_ramp.elements[k].position = (0.3, 0.7)[k]
        ramp.color_ramp.elements[k].color = (*[min(1, c * f) for c in color], 1)
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.8, depth
    face = t.nodes["Principled BSDF"]
    for a, b in [(where.outputs["Position"], noise.inputs["Vector"]), (noise.outputs[0], ramp.inputs[0]), (noise.outputs[0], bump.inputs["Height"]), (ramp.outputs[0], face.inputs["Base Color"]), (bump.outputs[0], face.inputs["Normal"])]:
        t.links.new(a, b)
    return m


def glow(name, color, strength):
    m = material(name, color)
    face = m.node_tree.nodes["Principled BSDF"]
    face.inputs["Emission Color"].default_value, face.inputs["Emission Strength"].default_value = (*color, 1), strength
    return m


def block(x, z, w, h, d, mat, y=0.0, sharp=5.0, turn=0.0):
    """A block with worn edges, centred at x, z. The larger `sharp`, the more it is a box."""
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 24, endpoint=False), np.linspace(0, math.pi, 13), indexing="ij")
    way = np.stack([np.cos(a) * np.sin(b), np.sin(a) * np.sin(b), np.cos(b)], -1)
    v = way / (np.abs(way) ** sharp).sum(-1, keepdims=True) ** (1 / sharp) * (w / 2, d / 2, h / 2)
    c, s = math.cos(turn), math.sin(turn)
    v = np.stack([v[..., 0] * c - v[..., 2] * s, v[..., 1], v[..., 0] * s + v[..., 2] * c], -1) + (x, y, z)
    i, j = np.meshgrid(np.arange(24), np.arange(12), indexing="ij")
    q = lambda i, j: (i % 24) * 13 + j
    mesh("block", v, np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 4), mat, True)


def lamp(x, z, power, y=-0.45):
    light = bpy.data.lights.new("lamp", "POINT")
    light.energy, light.color, light.shadow_soft_size = power, (1, 0.60, 0.26), 0.08
    o = bpy.data.objects.new("lamp", light)
    o.location = (x, y, z)
    bpy.context.scene.collection.objects.link(o)


start(SAMPLES, (0.0, (1, 1, 1)), (0.85, (0.50, 0.66, 1)), (0.75, (0.40, 0.55, 1)))
STONE = [grain(f"stone{i}", c, 5, 0.35, 0.03) for i, c in enumerate([(0.36, 0.32, 0.27), (0.44, 0.38, 0.30), (0.28, 0.26, 0.24), (0.40, 0.33, 0.25), (0.33, 0.31, 0.30)])]
MORTAR, WOOD, DARK = grain("mortar", (0.24, 0.21, 0.18), 12, 0.3, 0.02), grain("wood", (0.20, 0.105, 0.05), 9, 0.4, 0.01), grain("dark", (0.075, 0.045, 0.028), 9, 0.3, 0.01)
PAINT, SLATE = grain("paint", (0.05, 0.17, 0.20), 7, 0.25, 0.005), [grain(f"slate{i}", c, 6, 0.3, 0.02) for i, c in enumerate([(0.105, 0.11, 0.13), (0.14, 0.14, 0.155), (0.085, 0.09, 0.11), (0.15, 0.13, 0.125)])]
GLASS, FLAME = glow("glass", (1, 0.40, 0.085), 1.25), glow("flame", (1, 0.62, 0.25), 9)
LEAF = [material(f"leaf{i}", c, 0.7) for i, c in enumerate([(0.05, 0.12, 0.03), (0.08, 0.17, 0.04), (0.035, 0.085, 0.03)])]
PETAL = [material(f"petal{i}", c, 0.7) for i, c in enumerate([(0.62, 0.07, 0.10), (0.75, 0.30, 0.40), (0.80, 0.70, 0.62)])]


def wall(x0, wide, high, holes):
    """Courses of stones, larger at the corners. holes: x, z, width and height of doors and windows, from the lower left corner of the wall."""
    mesh("mortar", [(x0 - 1, 0, -1), (x0 + wide + 1, 0, -1), (x0 + wide + 1, 0, high + 1), (x0 - 1, 0, high + 1)], [[0, 1, 2, 3]], MORTAR)
    z = -0.25
    while z < high + 0.2:
        h, x = rng.uniform(0.17, 0.30), -rng.uniform(0.05, 0.4)
        while x < wide + 0.1:
            w = rng.uniform(0.22, 0.62)
            if not any(a - b / 2 - 0.02 < x + w and x < a + b / 2 + 0.02 and c - d / 2 - 0.04 < z + h / 2 < c + d / 2 + 0.04 for a, c, b, d in holes):
                block(x0 + x + w / 2, z + h / 2, w - 0.025, h - 0.022, rng.uniform(0.10, 0.19), STONE[rng.integers(5)], 0, 5, rng.normal(0, 0.012))
            x += w
        z += h


def window(x, z, w=0.95, h=1.15, shutters=True):
    mesh("glass", [(x - w / 2, -0.03, z - h / 2), (x + w / 2, -0.03, z - h / 2), (x + w / 2, -0.03, z + h / 2), (x - w / 2, -0.03, z + h / 2)], [[0, 1, 2, 3]], GLASS)
    for s in (-1, 1):
        block(x + s * w / 2, z, 0.11, h + 0.1, 0.24, DARK, sharp=12)
        block(x, z + s * h / 2, w + 0.2, 0.11, 0.24, DARK, sharp=12)
    block(x, z, 0.055, h, 0.14, DARK, sharp=12)
    for k in (-1, 1):
        block(x, z + k * h / 6, w, 0.045, 0.14, DARK, sharp=12)
    block(x, z + h / 2 + 0.17, w + 0.55, 0.24, 0.30, STONE[1], sharp=8)  # lintel
    if shutters:
        for s in (-1, 1):
            for k in range(3):
                block(x + s * (w / 2 + 0.16 + k * 0.145), z, 0.135, h + 0.04, 0.27, PAINT, sharp=14)
            for k in (-1, 1):
                block(x + s * (w / 2 + 0.305), z + k * h * 0.32, 0.42, 0.07, 0.33, PAINT, sharp=12)
    block(x, z - h / 2 - 0.16, w + 0.25, 0.20, 0.50, WOOD, -0.10, 12)  # flowers
    bunch(x, z - h / 2 - 0.02, (w + 0.2) / 2, 0.13, 420, LEAF, 0.035, -0.22)
    bunch(x, z - h / 2 + 0.05, (w + 0.2) / 2, 0.12, 130, PETAL, 0.038, -0.30)
    lamp(x, z, 5, -0.7)


def bunch(x, z, wide, high, many, mats, size, y=-0.14):
    at = np.stack([x + rng.uniform(-1, 1, many) * wide, y + rng.standard_normal(many) * 0.05, z + np.clip(rng.standard_normal(many) * 0.5, -1.2, 1.2) * high], -1)
    leaves(at, mats, size)


def leaves(at, mats, size):
    a, b = [rng.standard_normal((len(at), 3)) * (1, 0.5, 1) for _ in range(2)]
    a, b = [v / np.linalg.norm(v, axis=1, keepdims=True) * size * rng.uniform(0.7, 1.3, (len(at), 1)) for v in (a, b)]
    v, which = np.stack([at - a, at - b * 0.7, at + a, at + b * 0.7], 1), rng.integers(len(mats), size=len(at))
    for k, m in enumerate(mats):
        mine = v[which == k].reshape(-1, 3)
        mesh("leaves", mine, np.arange(len(mine)).reshape(-1, 4), m)


def ivy(x, z, side, high):
    """It climbs from the ground, thinner as it goes up."""
    n = 5200
    up = rng.random(n) ** 1.5 * high
    reach = (1 - up / high) ** 0.7 * 0.9 * (0.75 + 0.25 * np.sin(up * 7)) + 0.08
    leaves(np.stack([x + side * rng.random(n) * reach, -0.12 - rng.random(n) * 0.10, z + up], -1), LEAF, 0.045)


# The front: a door between two windows
wall(FRONT - 4, 8, 3.2, [(4.0, 1.05, 1.15, 2.2), (1.75, 1.65, 1.05, 1.25), (6.25, 1.65, 1.05, 1.25)])
window(FRONT - 2.25, 1.65)
window(FRONT + 2.25, 1.65)
for k in range(6):
    block(FRONT - 0.4375 + k * 0.175, 1.03, 0.168, 2.1, 0.12, WOOD, sharp=14)
for z in (0.45, 1.65):
    block(FRONT, z, 1.0, 0.06, 0.17, DARK, sharp=10)
block(FRONT + 0.38, 1.05, 0.07, 0.07, 0.25, DARK, sharp=2)
for s in (-1, 1):
    for k in range(4):
        block(FRONT + s * 0.66, 0.27 + k * 0.54, 0.26 + 0.07 * (k % 2), 0.52, 0.27, STONE[1], sharp=8)
block(FRONT, 2.33, 1.75, 0.32, 0.32, STONE[1], sharp=8)
block(FRONT, 0.02, 1.5, 0.16, 0.6, STONE[4], -0.15, 8)
block(FRONT + 1.02, 2.02, 0.17, 0.27, 0.17, FLAME, -0.26, 8)
block(FRONT + 1.02, 2.20, 0.25, 0.07, 0.25, DARK, -0.26, 6)
block(FRONT + 1.02, 1.86, 0.21, 0.05, 0.21, DARK, -0.26, 6)
lamp(FRONT + 1.02, 2.0, 16, -0.6)
ivy(FRONT + 4.1, -0.05, -1, 3.1)
# The gable: a window below and a small one under the roof
wall(GABLE - 2.4, 4.8, 6.3, [(2.4, 1.65, 1.05, 1.25), (2.4, 4.05, 0.75, 0.85)])
window(GABLE, 1.65)
window(GABLE, 4.05, 0.62, 0.72, False)
ivy(GABLE + 2.5, -0.05, -1, 4.0)
# The roof: courses of slates, each over the one below
mesh("under", [(ROOF - 5, 0.05, -1), (ROOF + 5, 0.05, -1), (ROOF + 5, 0.05, 4), (ROOF - 5, 0.05, 4)], [[0, 1, 2, 3]], DARK)
for row in range(16):
    x = ROOF - 4.3 - rng.uniform(0, 0.2)
    while x < ROOF + 4.2:
        w = rng.uniform(0.20, 0.34)
        o_z, d = 0.10 + row * 0.215 + rng.normal(0, 0.012), rng.uniform(0.05, 0.10)
        block(x + w / 2, o_z, w - 0.014, 0.27, d, SLATE[rng.integers(4)], -0.02 - (15 - row) * 0.004, 9, rng.normal(0, 0.014))
        x += w
bunch(ROOF - 2.4, 0.4, 0.7, 0.25, 260, LEAF, 0.02, -0.12)  # moss

sheet = np.zeros((1024, 2048, 4), np.float32)
sheet[:, :768] = photo(GABLE, 4.8, 6.4, 768, 1024)
sheet[512:, 768:] = photo(FRONT, 8, 3.2, 1280, 512)
sheet[:512, 768:] = photo(ROOF, 8, 3.2, 1280, 512)
sheet[..., 3] = 1
save("village", sheet)
