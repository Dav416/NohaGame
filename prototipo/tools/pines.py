"""Grows snowy pines in Blender, needle by needle, and photographs them: in the game each one is a flat picture that faces the player.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/pines.py [-- samples]

Writes assets/pines.webp: four columns. Three tall pines, and a fourth with a bush below and a young pine above.
The sizes must match PINES in src/forest.js.

The light is that of the game: the sun ahead and to the left, so the player sees the shaded side with bright edges.
Coordinates are Blender's: X right, Y ahead, Z up.
"""
import math
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import material, mesh, photo, save, start  # noqa: E402  (Blender does not look for modules here by itself)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 48
CELL = (512, 1024)  # pixels of a tall pine
WIDE, TALL = 5.0, 10.0  # metres it covers; the small ones, a square of WIDE / 2

# The low sun of the game through cold mist, and a soft light from the side of the player
start(SAMPLES, (4.6, (1, 0.83, 0.66)), (0.75, (0.80, 0.88, 1)), (0.85, (0.62, 0.76, 1)))
NEEDLES = [material("needles0", (0.030, 0.085, 0.050)), material("needles1", (0.045, 0.115, 0.060)), material("needles2", (0.022, 0.062, 0.045))]
BARK, SNOW = material("bark", (0.10, 0.060, 0.038)), material("snow", (0.88, 0.91, 0.96), 0.6, 0.35)


class Pine:
    """Branches in rings around a trunk; each branch a flat spray of twigs full of needles, with pads of snow resting on it."""

    def __init__(self, seed, height, spread, first, rings, x, snow=0.40, lean=0.0):
        self.rng, self.x, self.lean, self.height = np.random.default_rng(seed), x, lean, height
        self.needles, self.pads, self.pad_faces, self.count = [[], [], []], [], [], 0
        r = self.rng
        for k in range(rings):
            t = k / max(1, rings - 1)
            z = first + (height * 0.965 - first) * t ** 0.92
            reach = spread * (1 - t) ** 0.82 * (0.80 + 0.35 * r.random()) + 0.07
            around = max(3, round(8 - 5 * t**2))
            for j in range(around):
                a = j / around * 2 * math.pi + k * 2.4 + 0.5 * r.random()
                self.branch(z + 0.12 * r.standard_normal() * (1 - t), a, reach * (0.75 + 0.4 * r.random()), 0.32 - 1.5 * t**2.2, snow)
        tip = np.linspace(height * 0.90, height, 7)  # it ends in a point
        line = np.stack([self.at(tip), 0 * tip, tip], -1)
        self.twigs(line[:-1], line[1:])
        self.build()

    def at(self, z):
        return self.x + self.lean * (z / self.height) ** 2

    def branch(self, z, a, reach, droop, snow):
        r = self.rng
        out, side = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        root = np.array([self.at(z), 0, z])

        def spine(s):  # falls under its load and lifts its tip a little
            return root + out * (reach * s)[..., None] + np.array([0, 0, 1.0]) * (reach * (-droop * s - 0.28 * s**2 + 0.20 * s**4))[..., None]

        n = max(2, int(reach / 0.075))
        s = np.linspace(0.12, 1, n)
        for way in (-1, 1):
            length = reach * 0.42 * np.sin(math.pi * np.clip(s * 0.86 + 0.10, 0, 1)) ** 0.8 * r.uniform(0.7, 1.15, n)
            base = spine(s)
            tip = base + (side * way * 0.80 + out * 0.60) * length[:, None] + np.array([0, 0, -0.16]) * length[:, None]
            self.twigs(base, tip)
        self.twigs(spine(s[:-1]), spine(s[1:]))
        if reach < 0.16:
            return
        # Snow: a lumpy pad over the spray, broken here and there
        u, v = np.meshgrid(np.linspace(0.10, 1.03, 15), np.linspace(-1, 1, 9), indexing="ij")
        half = reach * 0.29 * np.sin(math.pi * np.clip(u * 0.84 + 0.10, 0, 1)) ** 0.7
        phase = r.random(4) * 6.28
        lumps = 0.5 + 0.25 * np.sin(u * 13 + phase[0]) * np.cos(v * 3.1 + phase[1]) + 0.25 * np.sin(u * 23 + v * 6 + phase[2])
        high = (0.035 + 0.075 * min(reach, 1.3)) * ((1 - v**2) ** 0.6 * (0.55 + 0.75 * lumps)) - 0.085 * (lumps < 1 - snow - 0.25 * r.random()) - 0.02
        p = spine(u) + side * (v * half * (0.85 + 0.3 * lumps))[..., None] + np.array([0, 0, 1.0]) * (high - 0.16 * np.abs(v) * half)[..., None]
        i = np.arange(14)[:, None] * 9 + np.arange(8)[None]
        self.pads.append(p.reshape(-1, 3))
        self.pad_faces.append(np.stack([i, i + 9, i + 10, i + 1], -1).reshape(-1, 4) + self.count)
        self.count += p.size // 3

    def twigs(self, base, tip):
        """Needles along each twig, pointing to its end."""
        r, n = self.rng, 26
        s = r.random((len(base), n, 1))
        way = tip - base
        long = np.linalg.norm(way, axis=1)[:, None, None]
        at = base[:, None] + way[:, None] * s
        aim = way[:, None] / np.maximum(long, 1e-6) * 0.75 + r.standard_normal((len(base), n, 3)) * np.array([0.5, 0.5, 0.38])
        aim /= np.linalg.norm(aim, axis=2, keepdims=True)
        size = r.uniform(0.055, 0.105, (len(base), n, 1))
        across = np.cross(aim, r.standard_normal(aim.shape))
        across *= 0.0052 / np.maximum(np.linalg.norm(across, axis=2, keepdims=True), 1e-6)
        self.needles[r.integers(3)].append(np.stack([at - across, at + across, at + aim * size], 2).reshape(-1, 3))

    def build(self):
        for k, parts in enumerate(self.needles):
            if parts:
                v = np.concatenate(parts)
                mesh(f"needles{k}", v, np.arange(len(v)).reshape(-1, 3), NEEDLES[k])
        mesh("pads", np.concatenate(self.pads), np.concatenate(self.pad_faces), SNOW, True)
        a, z = np.meshgrid(np.linspace(0, 2 * math.pi, 14, endpoint=False), np.linspace(0, self.height * 0.97, 30), indexing="ij")
        wide = 0.020 * self.height * (1 - z / self.height).clip(0.04) + 0.05 * np.exp(-z.clip(0) * 3)
        v = np.stack([self.at(z.clip(0)) + np.cos(a) * wide, np.sin(a) * wide, z], -1)
        i, j = np.meshgrid(np.arange(14), np.arange(29), indexing="ij")
        q = lambda i, j: (i % 14) * 30 + j
        mesh("trunk", v, np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 4), BARK, True)
        mound(self.x, 0.24 * WIDE * min(1, self.height / 6), 0.05 * self.height**0.7)


def mound(x, wide, high):
    """Drifted snow at the foot. It hides where the picture meets the ground."""
    a, d = np.meshgrid(np.linspace(0, 2 * math.pi, 40, endpoint=False), np.linspace(0, 1, 14), indexing="ij")
    lump = 1 + 0.16 * np.sin(a * 3 + x) + 0.09 * np.sin(a * 5 + 2 * x)
    v = np.stack([x + np.cos(a) * d * wide * lump, np.sin(a) * d * wide * lump, high * (np.cos(d * math.pi) * 0.5 + 0.5) - 0.05], -1)
    i, j = np.meshgrid(np.arange(40), np.arange(13), indexing="ij")
    q = lambda i, j: (i % 40) * 14 + j
    mesh("mound", v, np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 4), SNOW, True)


# Far enough apart so that none shades another
SPOTS = [-60, -20, 20, 60, 100]
Pine(3, 9.4, 2.10, 1.0, 30, SPOTS[0])
Pine(11, 8.2, 1.95, 0.7, 26, SPOTS[1], snow=0.48, lean=0.12)
Pine(23, 9.0, 1.65, 0.85, 29, SPOTS[2], snow=0.34, lean=-0.15)
Pine(31, 0.95, 0.95, 0.16, 7, SPOTS[3], snow=0.6)  # wide and low: a bush
Pine(47, 2.2, 0.85, 0.22, 12, SPOTS[4], snow=0.5)

W, H = CELL
sheet = np.zeros((H, W * 4, 4), np.float32)
for k in range(3):
    sheet[:, k * W:(k + 1) * W] = photo(SPOTS[k], WIDE, TALL, W, H)
for k in range(2):
    sheet[k * W:(k + 1) * W, 3 * W:] = photo(SPOTS[3 + k], WIDE / 2, WIDE / 2, W, W)
save("pines", sheet)
