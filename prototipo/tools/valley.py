"""Builds the valley, its mountains and the city in Blender and renders them as one picture seen from the path.

Usage:
    blender -b --factory-startup --python tools/valley.py [-- width samples]
    blender -b --factory-startup --python tools/valley.py -- 2048 40 winter
    blender -b --factory-startup --python tools/valley.py -- 3072 40 spring      (or dusk, peaks, night)
    blender -b --factory-startup --python tools/valley.py -- 3072 40 night again (only the lights of the city, over the last night that was made)

Afterwards: node tools/stamp.mjs

Writes assets/valley.webp, assets/winter.webp (snow, cold mist and no city) or assets/lake.webp (a lake with its reflection, conifers on its shores and snow on the peaks), assets/hills.webp (the blue hour), assets/clouds.webp (peaks over a sea of clouds) or assets/city.webp (at night): 180 degrees around straight ahead, height given as height over distance, transparent where the sky is.
The numbers here must match ARC, LOW and HIGH in src/pictures.js.

Coordinates while building are Blender's: X right, Y ahead, Z up. The path is at the origin, 100 m above the valley floor.
"""
import math
import os
import sys
import tempfile

import bpy
import numpy as np

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
LOOK = args[2] if len(args) > 2 else "autumn"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", {"autumn": "valley", "winter": "winter", "spring": "lake", "dusk": "hills", "peaks": "clouds", "night": "city"}[LOOK] + ".webp")
WINTER, SPRING, PEAKS = LOOK == "winter", LOOK == "spring", LOOK == "peaks"


def pick(autumn, winter, spring, **others):
    """What this landscape needs. Those that are not named do as the valley of autumn."""
    return {"autumn": autumn, "winter": winter, "spring": spring, **others}.get(LOOK, autumn)


WIDE = int(args[0]) if args else 4096
SAMPLES = int(args[1]) if len(args) > 1 else 40
ARC, LOW, HIGH = math.pi, -0.42, 0.33
HIGH_PX = WIDE // 4
EYE = 2.6
SUN = np.array([-0.42, 0.81, 0.40]) / np.linalg.norm([-0.42, 0.81, 0.40])
rng = np.random.default_rng(12)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- noise
TABLE = rng.random((256, 256)).astype(np.float32)


def noise(x, y):
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    f, g = x - i, y - j
    f, g = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)
    t = lambda a, b: TABLE[a & 255, b & 255]
    return (t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g


def fbm(x, y, octaves, gain=0.5):
    s, a, total = 0, 1, 0
    for k in range(octaves):
        s = s + a * noise(x + 17.3 * k, y + 9.1 * k)
        total += a
        x, y, a = x * 1.63 - y * 1.21, x * 1.21 + y * 1.63, a * gain  # turned, so the grid never shows
    return s / total


def ridges(x, y, octaves):
    s, a, total, w = 0, 1, 0, 1
    for k in range(octaves):
        r = (1 - np.abs(noise(x + 31.7 * k, y + 5.3 * k) * 2 - 1)) ** 2
        s = s + a * r * w
        w = np.clip(r * 1.6, 0, 1)
        total += a
        x, y, a = x * 1.63 - y * 1.21, x * 1.21 + y * 1.63, a * 0.5
    return s / total


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def height(x, y):
    """Metres above the path: valley floor at -100, foothills, then two ranges."""
    d = np.hypot(x, y)
    if SPRING:
        return shores(x, y, d)
    if PEAKS:
        x, y = 0.978 * x + 0.208 * y, 0.978 * y - 0.208 * x  # turned, to have the highest peak almost ahead
        warp = 260 * (fbm(x * 0.0009 + 7, y * 0.0009 + 3, 3) - 0.5)
        near = smooth(700, 2600, d + warp) * (40 + 1050 * ridges((x + warp) * 0.00062, y * 0.00062, 9))
        back = smooth(3000, 7600, d + warp) * (60 + 2500 * ridges(x * 0.00021 + 4, (y + warp) * 0.00021 + 9, 10))
        return -470 + 455 * smooth(420, 40, d + 0.4 * warp) + 22 * (fbm(x * 0.02, y * 0.02, 5) - 0.5) + near + back
    floor = -100 + 14 * fbm(x * 0.004, y * 0.004, 4)
    warp = 260 * (fbm(x * 0.0009 + 7, y * 0.0009 + 3, 3) - 0.5)
    near = smooth(900, 2600, d + warp) * (60 + 560 * ridges((x + warp) * 0.00062, y * 0.00062, 9))
    back = smooth(3200, 7600, d + warp) * (260 + 1500 * ridges(x * 0.00021 + 4, (y + warp) * 0.00021 + 9, 10))
    return floor + near + back


LAKE = -21.0  # metres from the path down to the water


def shores(x, y, d):
    """The same mountains around a lake: the bank under the path, a wooded hill on the right, and the far shore under the peaks."""
    warp, bays = 260 * (fbm(x * 0.0009 + 7, y * 0.0009 + 3, 3) - 0.5), 620 * (fbm(x * 0.0016 + 21, y * 0.0016 + 5, 4) - 0.5)
    floor = -64 + 16 * fbm(x * 0.004, y * 0.004, 4)
    bank = 50 * smooth(210, 60, d + 0.25 * bays) + 120 * smooth(0.22, 0.85, x / d) * smooth(90, 700, d + 0.5 * bays)
    near = smooth(1150, 3000, d + warp + bays) * (50 + 560 * ridges((x + warp) * 0.00062, y * 0.00062, 9))
    back = smooth(3000, 7200, d + warp) * (300 + 1750 * ridges(x * 0.00021 + 4, (y + warp) * 0.00021 + 9, 10))
    return floor + bank + near + back


# ---------- terrain, finer near the path
RINGS, SPOKES = 900, 2200
angle = np.linspace(-0.62 * math.pi, 0.62 * math.pi, SPOKES)
FIRST = 24 if SPRING or PEAKS else 70
radius = FIRST * (14000 / FIRST) ** (np.linspace(0, 1, RINGS))
A, D = np.meshgrid(angle, radius)
X, Y = np.sin(A) * D, np.cos(A) * D
Z = height(X, Y)
verts = np.stack([X, Y, Z], -1).reshape(-1, 3)
a = (np.arange(RINGS - 1)[:, None] * SPOKES + np.arange(SPOKES - 1)[None]).ravel()
faces = np.stack([a, a + SPOKES, a + SPOKES + 1, a + 1], 1)


def mesh(name, verts, faces, material):
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(verts))
    m.vertices.foreach_set("co", np.asarray(verts, np.float32).ravel())
    n = faces.shape[1]
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    m.update(calc_edges=True)
    m.materials.append(material)
    o = bpy.data.objects.new(name, m)
    scene.collection.objects.link(o)
    return o


# ---------- materials
def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    return m, t, lambda kind, **kw: make(t, kind, kw)


def make(tree, kind, inputs):
    n = tree.nodes.new(kind)
    for k, v in inputs.items():
        if k in ("operation", "data_type", "blend_type", "attribute_name", "noise_dimensions", "feature"):
            setattr(n, k, v)
        else:
            n.inputs[k].default_value = v
    return n


FAR = pick(8200.0, 2600.0, 21000.0, peaks=30000.0, night=12000.0)  # metres after which the air has taken most of the colour


def through_air(tree, new, shader):
    """The haze: the farther, the more of the light of the sunset, warmer towards the sun. Adding it here costs nothing and has no grain."""
    link = tree.links.new
    geo, cam = new("ShaderNodeNewGeometry"), new("ShaderNodeCameraData")
    fade = new("ShaderNodeMath", operation="DIVIDE")
    link(cam.outputs["View Distance"], fade.inputs[0])
    fade.inputs[1].default_value = -FAR * 0.80
    power = new("ShaderNodeMath", operation="EXPONENT")
    link(fade.outputs[0], power.inputs[0])
    # Low air is thicker: it pools on the valley floor
    height_ = new("ShaderNodeSeparateXYZ")
    link(geo.outputs["Position"], height_.inputs[0])
    rise = new("ShaderNodeMapRange")
    rise.inputs["From Min"].default_value, rise.inputs["From Max"].default_value = -110, 700
    rise.inputs["To Min"].default_value, rise.inputs["To Max"].default_value = pick(1.9, 1.9, 1.1), 0.8
    link(height_.outputs["Z"], rise.inputs["Value"])
    clear = new("ShaderNodeMath", operation="POWER")
    link(power.outputs[0], clear.inputs[0])
    link(rise.outputs[0], clear.inputs[1])
    toward = new("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    link(geo.outputs["Incoming"], toward.inputs[0])
    toward.inputs[1].default_value = tuple(-SUN)
    warm = new("ShaderNodeMapRange")
    warm.inputs["From Min"].default_value, warm.inputs["From Max"].default_value = -0.1, 0.95
    link(toward.outputs["Value"], warm.inputs["Value"])
    ramp = new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = pick((0.175, 0.170, 0.250, 1), (0.40, 0.46, 0.60, 1), (0.30, 0.44, 0.68, 1), dusk=(0.050, 0.080, 0.190, 1), peaks=(0.34, 0.45, 0.66, 1), night=(0.016, 0.026, 0.066, 1))
    ramp.color_ramp.elements[1].color = pick((0.60, 0.350, 0.215, 1), (0.86, 0.72, 0.60, 1), (0.56, 0.68, 0.84, 1), dusk=(0.300, 0.190, 0.240, 1), peaks=(0.66, 0.72, 0.82, 1), night=(0.050, 0.060, 0.115, 1))
    link(warm.outputs[0], ramp.inputs[0])
    air = new("ShaderNodeEmission")
    link(ramp.outputs[0], air.inputs["Color"])
    mix = new("ShaderNodeMixShader")
    link(clear.outputs[0], mix.inputs[0])
    link(air.outputs[0], mix.inputs[1])
    link(shader, mix.inputs[2])
    out = new("ShaderNodeOutputMaterial")
    link(mix.outputs[0], out.inputs[0])


# Forest, meadows and bare rock, by slope and height
land, t, new = material("land")
geo, pos = new("ShaderNodeNewGeometry"), new("ShaderNodeSeparateXYZ")
t.links.new(geo.outputs["Position"], pos.inputs[0])
crowns = new("ShaderNodeTexVoronoi", Scale=0.19)
t.links.new(geo.outputs["Position"], crowns.inputs["Vector"])
fields = new("ShaderNodeTexNoise", Scale=0.0031, Detail=9.0)
t.links.new(geo.outputs["Position"], fields.inputs["Vector"])
patch = new("ShaderNodeValToRGB")
patch.color_ramp.elements[0].position, patch.color_ramp.elements[1].position = 0.50, 0.60
patch.color_ramp.elements[0].color, patch.color_ramp.elements[1].color = pick(((0.018, 0.042, 0.014, 1), (0.13, 0.17, 0.045, 1)), ((0.10, 0.15, 0.17, 1), (0.80, 0.84, 0.92, 1)), ((0.035, 0.085, 0.022, 1), (0.13, 0.24, 0.050, 1)), peaks=((0.130, 0.150, 0.050, 1), (0.34, 0.275, 0.120, 1)))
t.links.new(fields.outputs["Fac"], patch.inputs[0])
tone = new("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
tone.inputs["Factor"].default_value = pick(0.75, 0.75, 0.30, peaks=0.35)
t.links.new(patch.outputs[0], tone.inputs["A"])
bright = new("ShaderNodeMapRange")
bright.inputs["From Max"].default_value, bright.inputs["To Min"].default_value, bright.inputs["To Max"].default_value = (0.9, *((2.6, 0.5) if WINTER else (1.7, 0.35)))
t.links.new(crowns.outputs["Distance"], bright.inputs["Value"])
t.links.new(bright.outputs[0], tone.inputs["B"])
steep = new("ShaderNodeSeparateXYZ")
t.links.new(geo.outputs["Normal"], steep.inputs[0])
rock = new("ShaderNodeMapRange")
rock.inputs["From Min"].default_value, rock.inputs["From Max"].default_value = (0.80, 0.60) if PEAKS else (0.60, 0.42)
t.links.new(steep.outputs["Z"], rock.inputs["Value"])
colour = new("ShaderNodeMix", data_type="RGBA")
colour.inputs["B"].default_value = pick((0.16, 0.125, 0.095, 1), (0.20, 0.21, 0.25, 1), (0.21, 0.20, 0.19, 1), peaks=(0.36, 0.265, 0.185, 1))
t.links.new(rock.outputs[0], colour.inputs["Factor"])
t.links.new(tone.outputs["Result"], colour.inputs["A"])
bump = new("ShaderNodeBump", Strength=pick(0.8, 0.8, 0.15, peaks=0.5), Distance=3.5)
bump.invert = True
t.links.new(crowns.outputs["Distance"], bump.inputs["Height"])
matte = new("ShaderNodeBsdfDiffuse")
t.links.new(colour.outputs["Result"], matte.inputs["Color"])
t.links.new(bump.outputs[0], matte.inputs["Normal"])
if SPRING:  # what is left of the snow, on the peaks that are not too steep
    high, white, both = new("ShaderNodeMapRange"), new("ShaderNodeMix", data_type="RGBA"), new("ShaderNodeMath", operation="MULTIPLY")
    high.inputs["From Min"].default_value, high.inputs["From Max"].default_value = 520, 760
    edge = new("ShaderNodeMath", operation="MULTIPLY_ADD")
    edge.inputs[1].default_value = 700
    t.links.new(fields.outputs["Fac"], edge.inputs[0])
    lower = new("ShaderNodeMath", operation="SUBTRACT")
    lower.inputs[1].default_value = 350
    t.links.new(pos.outputs["Z"], lower.inputs[0])
    t.links.new(lower.outputs[0], edge.inputs[2])
    t.links.new(edge.outputs[0], high.inputs["Value"])
    lies = new("ShaderNodeMapRange")
    lies.inputs["From Min"].default_value, lies.inputs["From Max"].default_value = 0.38, 0.66
    t.links.new(steep.outputs["Z"], lies.inputs["Value"])
    t.links.new(high.outputs[0], both.inputs[0])
    t.links.new(lies.outputs[0], both.inputs[1])
    white.inputs["B"].default_value = (0.86, 0.90, 0.96, 1)
    t.links.new(both.outputs[0], white.inputs["Factor"])
    t.links.new(colour.outputs["Result"], white.inputs["A"])
    t.links.new(white.outputs["Result"], matte.inputs["Color"])
through_air(t, new, matte.outputs[0])
mesh("land", verts, faces, land)

if PEAKS:  # a sea of clouds, from just under the path to the horizon: only the peaks come out of it
    puffs = -150 + 150 * fbm(X * 0.0022 + 3, Y * 0.0022 + 8, 7, 0.52) - 70 * np.abs(fbm(X * 0.011, Y * 0.011, 5) - 0.5)
    cloud, t, new = material("cloud")
    soft = new("ShaderNodeBsdfDiffuse")
    soft.inputs["Color"].default_value = (0.66, 0.68, 0.73, 1)
    through_air(t, new, soft.outputs[0])
    mesh("sea", np.stack([X, Y, puffs], -1).reshape(-1, 3), faces, cloud)

if SPRING:
    # The lake mirrors what is around it, broken a little by the breeze
    water, t, new = material("water")
    geo, ripples = new("ShaderNodeNewGeometry"), new("ShaderNodeTexNoise", Scale=0.10, Detail=4.0)
    wide = new("ShaderNodeMapping")
    wide.inputs["Scale"].default_value = (0.45, 1.0, 1.0)
    t.links.new(geo.outputs["Position"], wide.inputs["Vector"])
    t.links.new(wide.outputs[0], ripples.inputs["Vector"])
    wave = new("ShaderNodeBump", Strength=0.10, Distance=1.0)
    t.links.new(ripples.outputs["Fac"], wave.inputs["Height"])
    body = new("ShaderNodeBsdfPrincipled", Roughness=0.05, IOR=1.45)
    body.inputs["Base Color"].default_value = (0.008, 0.115, 0.165, 1)
    t.links.new(wave.outputs[0], body.inputs["Normal"])
    through_air(t, new, body.outputs[0])
    q = 9000
    mesh("lake", np.array([[-q, -q, LAKE], [q, -q, LAKE], [q, q, LAKE], [-q, q, LAKE]], float), np.array([[0, 1, 2, 3]]), water)

    # Conifers from the shore up to the bare rock, thinner towards the meadows
    MANY = 260000
    turn, d = rng.uniform(-0.6 * math.pi, 0.6 * math.pi, MANY), 90 * (4200 / 90) ** (rng.random(MANY) ** 0.62)
    x, y = np.sin(turn) * d, np.cos(turn) * d
    ground, thick = height(x, y), fbm(x * 0.0040 + 40, y * 0.0040 + 11, 4)
    keep = (ground > LAKE + 1.5) & (rng.random(MANY) < smooth(0.36, 0.54, thick) * smooth(430, 230, ground)) & ((d > 620) | (x > 0.38 * d) & (d > 190))  # none hides the lake
    x, y, ground = x[keep], y[keep], ground[keep]
    n = len(x)
    print("CONIFERS", n)
    tall = rng.uniform(13, 27, n)
    a = np.linspace(0, 2 * math.pi, 6, endpoint=False)
    ring = np.stack([np.cos(a), np.sin(a)], -1)
    parts, tops = [], [(0.02, 0.62, 0.17), (0.34, 1.0, 0.115)]  # two skirts: from, to and width, as shares of its height
    for low, top, wide in tops:
        p = np.zeros((n, 7, 3))
        p[:, :6, :2] = ring[None] * (tall * wide)[:, None, None] * rng.uniform(0.8, 1.2, (n, 6, 1))
        p[:, :6, 2], p[:, 6, 2] = (tall * low)[:, None], tall * top
        parts.append(p)
    v = np.concatenate(parts, 1) + np.stack([x, y, ground], -1)[:, None]
    cone = np.array([[k, (k + 1) % 6, 6] for k in range(6)])
    f = (np.arange(n)[:, None, None] * 14 + np.concatenate([cone, cone + 7])[None]).reshape(-1, 3)
    woods, t, new = material("woods")
    tone = new("ShaderNodeAttribute", attribute_name="tint")
    leaf = new("ShaderNodeBsdfDiffuse")
    t.links.new(tone.outputs["Color"], leaf.inputs["Color"])
    through_air(t, new, leaf.outputs[0])
    forest = mesh("woods", v.reshape(-1, 3), f, woods)
    tint = np.array([0.040, 0.100, 0.034]) * rng.uniform(0.55, 1.5, (n, 1)) * rng.uniform(0.85, 1.15, (n, 3))
    layer = forest.data.attributes.new("tint", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.repeat(np.concatenate([tint, np.ones((n, 1))], 1), 14, axis=0).astype(np.float32).ravel())

# ---------- the city: blocks with streets, taller towards its centres, brick as in Medellín
houses, colours, floors = [], [], []
centres = np.array([[-1500, 1500], [-560, 2150], [-2500, 1500], [-1300, 3000], [250, 3300]])
COUNT = 45000
x, y = rng.uniform(-5200, 1900, COUNT * 4), rng.uniform(-900, 5200, COUNT * 4)
GRID = 46.0
gx, gy = np.round(x / GRID), np.round(y / GRID)
x, y = gx * GRID + rng.uniform(-13, 13, len(x)), gy * GRID + rng.uniform(-13, 13, len(x))
d = np.hypot(x, y)
ground = height(x, y)
dense = fbm(x * 0.0016 + 40, y * 0.0016 + 11, 3)
# It thins out towards its edges and climbs the hillsides, instead of ending in a line
edge = smooth(760, 1400, d) * smooth(5200, 3600, d) * smooth(170, 10, ground) * smooth(1500, -300, x - 0.12 * y) * smooth(0.30, 0.52, dense)
keep = rng.random(len(x)) < pick(edge, 0 * edge, 0 * edge, dusk=0.45 * edge, peaks=0 * edge)
x, y, d, ground, dense = (v[keep][:COUNT] for v in (x, y, d, ground, dense))
core = np.exp(-(np.min(np.hypot(x[:, None] - centres[:, 0], y[:, None] - centres[:, 1]), 1) / 420) ** 2)
tall = rng.random(len(x)) < (0.012 + 0.34 * core) * smooth(800, 1300, d)
h = np.where(tall, rng.uniform(26, 60, len(x)) + 50 * core * rng.random(len(x)), rng.uniform(5, 13, len(x)))
w, l = np.where(tall, rng.uniform(11, 19, len(x)), rng.uniform(7, 17, len(x))), np.where(tall, rng.uniform(11, 21, len(x)), rng.uniform(7, 20, len(x)))
turn = 0.35 + 0.25 * np.round(3 * fbm(x * 0.0008, y * 0.0008, 2))
palette = np.array([[0.40, 0.155, 0.080], [0.50, 0.21, 0.11], [0.33, 0.13, 0.075], [0.62, 0.52, 0.41], [0.72, 0.68, 0.62], [0.42, 0.38, 0.34], [0.55, 0.36, 0.22]])
tint = palette[rng.choice(len(palette), len(x), p=[0.24, 0.20, 0.14, 0.14, 0.12, 0.08, 0.08])] * rng.uniform(0.75, 1.2, (len(x), 1))
corner = np.array([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], float)
c, s = np.cos(turn), np.sin(turn)
bx, by = corner[None, :, 0] * w[:, None] / 2, corner[None, :, 1] * l[:, None] / 2
V = np.stack([x[:, None] + bx * c[:, None] - by * s[:, None], y[:, None] + bx * s[:, None] + by * c[:, None], ground[:, None] - 3 + corner[None, :, 2] * (h[:, None] + 3)], -1).reshape(-1, 3)
box = np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]])
F = (np.arange(len(x))[:, None, None] * 8 + box[None]).reshape(-1, 4)

town, t, new = material("town")
shade = new("ShaderNodeAttribute", attribute_name="tint")
geo = new("ShaderNodeNewGeometry")
parts, side = new("ShaderNodeSeparateXYZ"), new("ShaderNodeSeparateXYZ")
t.links.new(geo.outputs["Position"], parts.inputs[0])
t.links.new(geo.outputs["Normal"], side.inputs[0])


def maths(op, a, b=None):
    n = new("ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            t.links.new(v, n.inputs[i])
    return n.outputs[0]


# Windows: rows every 3 m, columns along the wall
along = maths("ADD", maths("MULTIPLY", parts.outputs["X"], side.outputs["Y"]), maths("MULTIPLY", parts.outputs["Y"], maths("MULTIPLY", side.outputs["X"], -1.0)))
row, col = maths("FRACT", maths("DIVIDE", parts.outputs["Z"], 3.1)), maths("FRACT", maths("DIVIDE", along, 3.6))
wall = maths("LESS_THAN", maths("ABSOLUTE", side.outputs["Z"]), 0.5)
glass = maths("MULTIPLY", wall, maths("MULTIPLY", maths("GREATER_THAN", row, 0.42), maths("GREATER_THAN", col, 0.45)))
pane = new("ShaderNodeCombineXYZ")
t.links.new(maths("FLOOR", maths("DIVIDE", parts.outputs["Z"], 3.1)), pane.inputs[0])
t.links.new(maths("FLOOR", maths("DIVIDE", along, 3.6)), pane.inputs[1])
t.links.new(maths("FLOOR", maths("DIVIDE", parts.outputs["X"], 23.0)), pane.inputs[2])
dice = new("ShaderNodeTexWhiteNoise")
t.links.new(pane.outputs[0], dice.inputs["Vector"])
lamp = maths("MULTIPLY", glass, maths("GREATER_THAN", dice.outputs["Value"], pick(0.86, 0.86, 0.86, dusk=0.62, night=0.90)))
face = new("ShaderNodeMix", data_type="RGBA")
face.inputs["B"].default_value = (0.045, 0.050, 0.060, 1)
t.links.new(glass, face.inputs["Factor"])
t.links.new(shade.outputs["Color"], face.inputs["A"])
body = new("ShaderNodeBsdfPrincipled", Roughness=0.6)
t.links.new(face.outputs["Result"], body.inputs["Base Color"])
body.inputs["Emission Color"].default_value = (1.0, 0.55, 0.20, 1)
glows = maths("MULTIPLY", lamp, pick(1.6, 1.6, 1.6, dusk=2.4, night=2.2))
t.links.new(maths("ADD", glows, 0.022) if LOOK == "night" else glows, body.inputs["Emission Strength"])  # at night the streets light the walls a little, and city.py puts their lamps
through_air(t, new, body.outputs[0])
if len(x):
    city = mesh("city", V, F, town)
    layer = city.data.attributes.new("tint", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.repeat(np.concatenate([tint, np.ones((len(x), 1))], 1), 8, axis=0).astype(np.float32).ravel())

# ---------- light: the low sun of the game and the sky around it. Over the peaks it comes from the side, or all that is seen of them is in the shade
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = *pick((5.2, (1, 0.66, 0.38)), (3.4, (1, 0.84, 0.70)), (5.0, (1, 0.90, 0.74)), dusk=(0.55, (1, 0.56, 0.44)), peaks=(5.8, (1, 0.80, 0.58)), night=(0.55, (0.62, 0.76, 1))), math.radians(1.2)
o = bpy.data.objects.new("sun", sun)
from mathutils import Vector  # noqa: E402  (only exists inside Blender)
o.rotation_euler = Vector((-0.86, -0.10, 0.50) if PEAKS else SUN).to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(o)
world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = pick((0.50, 0.52, 0.72, 1), (0.62, 0.72, 0.92, 1), (0.48, 0.66, 0.95, 1), dusk=(0.17, 0.26, 0.56, 1), peaks=(0.46, 0.60, 0.92, 1), night=(0.050, 0.080, 0.190, 1))
world.node_tree.nodes["Background"].inputs[1].default_value = pick(0.75, 0.75, 1.15, peaks=1.0)
scene.world = world

# ---------- one narrow view after another, so that straight lines stay straight
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for device in prefs.devices:
            device.use = device.type == kind
        if any(device.use for device in prefs.devices):
            scene.cycles.device = "GPU"
            break
    except TypeError:
        pass
print("rendering on", scene.cycles.device)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = "OPEN_EXR"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "32"
SLICES = 16
half = math.tan(ARC / SLICES / 2)
cam = bpy.data.cameras.new("eye")
cam.clip_end = 40000
eye = bpy.data.objects.new("eye", cam)
eye.location = (0, 0, EYE)
scene.collection.objects.link(eye)
scene.camera = eye
w_px = WIDE // SLICES
scene.render.resolution_x, scene.render.resolution_y = w_px, HIGH_PX
scene.render.pixel_aspect_y = ((HIGH - LOW) / HIGH_PX) / (2 * half / w_px)
if scene.render.pixel_aspect_y < 1:  # Blender only takes 1 or more
    scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = 1 / scene.render.pixel_aspect_y, 1
cam.sensor_fit = "HORIZONTAL"
cam.angle_x = 2 * math.atan(half)
cam.shift_y = ((HIGH + LOW) / 2) / (2 * half)
strip = np.zeros((HIGH_PX, WIDE, 4), np.float32)
LAST = os.path.join(tempfile.gettempdir(), f"noha-night-{WIDE}.npy")  # the night without its lights
AGAIN = LOOK == "night" and "again" in args
for i in range(0 if AGAIN else SLICES):
    eye.rotation_euler = (math.pi / 2, 0, -((i + 0.5) / SLICES - 0.5) * ARC)
    scene.render.filepath = os.path.join(tempfile.gettempdir(), "noha-valley-slice.exr")
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath)
    image.colorspace_settings.name = "Non-Color"
    px = np.empty(w_px * HIGH_PX * 4, np.float32)
    image.pixels.foreach_get(px)
    strip[:, i * w_px:(i + 1) * w_px] = px.reshape(HIGH_PX, w_px, 4)
    bpy.data.images.remove(image)
if not AGAIN:
    os.remove(scene.render.filepath)
if LOOK == "night":
    sys.dont_write_bytecode = True
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from city import lights  # noqa: E402  (Blender does not look for modules here by itself)
    if AGAIN:
        strip = np.load(LAST)
    else:
        np.save(LAST, strip)
    strip = lights(strip, EYE, (ARC, LOW, HIGH), (angle, radius, Z), np.stack([x, y, h], -1), height, fbm, smooth)

# ---------- the same final colours as the screen of the game: ACES, as three.js does it. Alpha stays multiplied in.
alpha = strip[..., 3:4]
light = strip[..., :3] / np.maximum(alpha, 1e-4) / 0.6
into = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]])
back = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
v = light @ into.T
v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)
v = np.clip(v @ back.T, 0, 1)
v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
out = bpy.data.images.new("valley", WIDE, HIGH_PX, alpha=True)
out.colorspace_settings.name = "Non-Color"
out.alpha_mode = "CHANNEL_PACKED"
out.pixels.foreach_set(np.concatenate([v, alpha], -1).astype(np.float32).ravel())
out.filepath_raw = os.path.abspath(OUT)
out.file_format = "WEBP"
out.save(quality=88)
print("wrote", out.filepath_raw)
