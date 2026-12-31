"""Grows conifers in Blender, needle by needle, for pines.py (with snow) and spring.py (without it).

Coordinates are Blender's: X right, Y ahead, Z up.
"""
import math

import numpy as np

from studio import mesh


class Pine:
    """Branches in rings around a trunk; each branch a flat spray of twigs full of needles.
    looks: the materials of its needles (three), its bark and its snow, which rests on it in pads; without snow, those pads are thick with more needles.
    """

    def __init__(self, seed, height, spread, first, rings, x, looks, snow=0.40, lean=0.0):
        self.rng, self.x, self.lean, self.height, self.looks = np.random.default_rng(seed), x, lean, height, looks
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
        if "snow" not in self.looks:  # nothing covers the spray: twigs of twigs, so that it is as thick
            for s in (r.uniform(0.15, 0.95, 3 * n) for _ in range(2)):
                half = reach * 0.36 * np.sin(math.pi * np.clip(s * 0.86 + 0.10, 0, 1)) ** 0.8
                way = r.uniform(-1, 1, 3 * n)
                base = spine(s) + side * (way * half * 0.75)[:, None] - np.array([0, 0, 0.12]) * (np.abs(way) * half)[:, None]
                self.twigs(base, base + (out * 0.75 + side * np.sign(way)[:, None] * 0.5 + np.array([0, 0, -0.10])) * r.uniform(0.10, 0.22, (3 * n, 1)))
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
                v = np.concatenate(parts).reshape(-1, 3, 3)
                if not self.pads:  # no branch goes into the ground
                    v = v[v[..., 2].min(1) > 0.03]
                v = v.reshape(-1, 3)
                mesh(f"needles{k}", v, np.arange(len(v)).reshape(-1, 3), self.looks["needles"][k])
        if self.pads:
            mesh("pads", np.concatenate(self.pads), np.concatenate(self.pad_faces), self.looks["snow"], True)
        a, z = np.meshgrid(np.linspace(0, 2 * math.pi, 14, endpoint=False), np.linspace(0, self.height * 0.97, 30), indexing="ij")
        wide = 0.020 * self.height * (1 - z / self.height).clip(0.04) + 0.05 * np.exp(-z.clip(0) * 3)
        v = np.stack([self.at(z.clip(0)) + np.cos(a) * wide, np.sin(a) * wide, z], -1)
        i, j = np.meshgrid(np.arange(14), np.arange(29), indexing="ij")
        q = lambda i, j: (i % 14) * 30 + j
        mesh("trunk", v, np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 4), self.looks["bark"], True)
        if self.pads:
            mound(self.looks["snow"], self.x, 1.2 * min(1, self.height / 6), 0.05 * self.height**0.7)


def mound(snow, x, wide, high):
    """Drifted snow at the foot. It hides where the picture meets the ground."""
    a, d = np.meshgrid(np.linspace(0, 2 * math.pi, 40, endpoint=False), np.linspace(0, 1, 14), indexing="ij")
    lump = 1 + 0.16 * np.sin(a * 3 + x) + 0.09 * np.sin(a * 5 + 2 * x)
    v = np.stack([x + np.cos(a) * d * wide * lump, np.sin(a) * d * wide * lump, high * (np.cos(d * math.pi) * 0.5 + 0.5) - 0.05], -1)
    i, j = np.meshgrid(np.arange(40), np.arange(13), indexing="ij")
    q = lambda i, j: (i % 40) * 14 + j
    mesh("mound", v, np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 4), snow, True)
