"""Grows snowy pines in Blender, needle by needle, and photographs them: in the game each one is a flat picture that faces the player.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/pines.py [-- samples]

Writes assets/pines.webp: four columns. Three tall pines, and a fourth with a bush below and a young pine above.
The sizes must match PINES in src/forest.js.

The light is that of the game: the sun ahead and to the left, so the player sees the shaded side with bright edges.
Coordinates are Blender's: X right, Y ahead, Z up.
"""
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from conifer import Pine  # noqa: E402  (Blender does not look for modules here by itself)
from studio import material, photo, save, start  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 48
CELL = (512, 1024)  # pixels of a tall pine
WIDE, TALL = 5.0, 10.0  # metres it covers; the small ones, a square of WIDE / 2

# The low sun of the game through cold mist, and a soft light from the side of the player
start(SAMPLES, (4.6, (1, 0.83, 0.66)), (0.75, (0.80, 0.88, 1)), (0.85, (0.62, 0.76, 1)))
LOOKS = {"needles": [material("needles0", (0.030, 0.085, 0.050)), material("needles1", (0.045, 0.115, 0.060)), material("needles2", (0.022, 0.062, 0.045))],
         "bark": material("bark", (0.10, 0.060, 0.038)), "snow": material("snow", (0.88, 0.91, 0.96), 0.6, 0.35)}

# Far enough apart so that none shades another
SPOTS = [-60, -20, 20, 60, 100]
Pine(3, 9.4, 2.10, 1.0, 30, SPOTS[0], LOOKS)
Pine(11, 8.2, 1.95, 0.7, 26, SPOTS[1], LOOKS, snow=0.48, lean=0.12)
Pine(23, 9.0, 1.65, 0.85, 29, SPOTS[2], LOOKS, snow=0.34, lean=-0.15)
Pine(31, 0.95, 0.95, 0.16, 7, SPOTS[3], LOOKS, snow=0.6)  # wide and low: a bush
Pine(47, 2.2, 0.85, 0.22, 12, SPOTS[4], LOOKS, snow=0.5)

W, H = CELL
sheet = np.zeros((H, W * 4, 4), np.float32)
for k in range(3):
    sheet[:, k * W:(k + 1) * W] = photo(SPOTS[k], WIDE, TALL, W, H)
for k in range(2):
    sheet[k * W:(k + 1) * W, 3 * W:] = photo(SPOTS[3 + k], WIDE / 2, WIDE / 2, W, W)
save("pines", sheet)
