"""Builds the valley, its mountains and the city in Blender and renders them as one picture seen from the path.

Usage:
    blender -b --factory-startup --python tools/valley.py [-- width samples]
    blender -b --factory-startup --python tools/valley.py -- 2048 40 winter

Afterwards: node tools/stamp.mjs

Writes assets/valley.webp, or assets/winter.webp (snow, cold mist and no city): 180 degrees around straight ahead, height given as height over distance, transparent where the sky is.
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
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "winter.webp" if "winter" in args else "valley.webp")
WINTER = "winter" in args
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
    floor = -100 + 14 * fbm(x * 0.004, y * 0.004, 4)
    warp = 260 * (fbm(x * 0.0009 + 7, y * 0.0009 + 3, 3) - 0.5)
    near = smooth(900, 2600, d + warp) * (60 + 560 * ridges((x + warp) * 0.00062, y * 0.00062, 9))
    back = smooth(3200, 7600, d + warp) * (260 + 1500 * ridges(x * 0.00021 + 4, (y + warp) * 0.00021 + 9, 10))
    return floor + near + back


# ---------- terrain, finer near the path
RINGS, SPOKES = 900, 2200
angle = np.linspace(-0.62 * math.pi, 0.62 * math.pi, SPOKES)
radius = 70 * (14000 / 70) ** (np.linspace(0, 1, RINGS))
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


FAR = 2600.0 if WINTER else 8200.0  # metres after which the air has taken most of the colour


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
    rise.inputs["To Min"].default_value, rise.inputs["To Max"].default_value = 1.9, 0.8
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
    ramp.color_ramp.elements[0].color = (0.40, 0.46, 0.60, 1) if WINTER else (0.175, 0.170, 0.250, 1)
    ramp.color_ramp.elements[1].color = (0.86, 0.72, 0.60, 1) if WINTER else (0.60, 0.350, 0.215, 1)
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
patch.color_ramp.elements[0].color, patch.color_ramp.elements[1].color = ((0.10, 0.15, 0.17, 1), (0.80, 0.84, 0.92, 1)) if WINTER else ((0.018, 0.042, 0.014, 1), (0.13, 0.17, 0.045, 1))
t.links.new(fields.outputs["Fac"], patch.inputs[0])
tone = new("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
tone.inputs["Factor"].default_value = 0.75
t.links.new(patch.outputs[0], tone.inputs["A"])
bright = new("ShaderNodeMapRange")
bright.inputs["From Max"].default_value, bright.inputs["To Min"].default_value, bright.inputs["To Max"].default_value = (0.9, *((2.6, 0.5) if WINTER else (1.7, 0.35)))
t.links.new(crowns.outputs["Distance"], bright.inputs["Value"])
t.links.new(bright.outputs[0], tone.inputs["B"])
steep = new("ShaderNodeSeparateXYZ")
t.links.new(geo.outputs["Normal"], steep.inputs[0])
rock = new("ShaderNodeMapRange")
rock.inputs["From Min"].default_value, rock.inputs["From Max"].default_value = 0.60, 0.42
t.links.new(steep.outputs["Z"], rock.inputs["Value"])
colour = new("ShaderNodeMix", data_type="RGBA")
colour.inputs["B"].default_value = (0.20, 0.21, 0.25, 1) if WINTER else (0.16, 0.125, 0.095, 1)
t.links.new(rock.outputs[0], colour.inputs["Factor"])
t.links.new(tone.outputs["Result"], colour.inputs["A"])
bump = new("ShaderNodeBump", Strength=0.8, Distance=3.5)
bump.invert = True
t.links.new(crowns.outputs["Distance"], bump.inputs["Height"])
matte = new("ShaderNodeBsdfDiffuse")
t.links.new(colour.outputs["Result"], matte.inputs["Color"])
t.links.new(bump.outputs[0], matte.inputs["Normal"])
through_air(t, new, matte.outputs[0])
mesh("land", verts, faces, land)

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
keep = rng.random(len(x)) < (0 * edge if WINTER else edge)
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
lamp = maths("MULTIPLY", glass, maths("GREATER_THAN", dice.outputs["Value"], 0.86))
face = new("ShaderNodeMix", data_type="RGBA")
face.inputs["B"].default_value = (0.045, 0.050, 0.060, 1)
t.links.new(glass, face.inputs["Factor"])
t.links.new(shade.outputs["Color"], face.inputs["A"])
body = new("ShaderNodeBsdfPrincipled", Roughness=0.6)
t.links.new(face.outputs["Result"], body.inputs["Base Color"])
body.inputs["Emission Color"].default_value = (1.0, 0.55, 0.20, 1)
t.links.new(maths("MULTIPLY", lamp, 1.6), body.inputs["Emission Strength"])
through_air(t, new, body.outputs[0])
if not WINTER:
    city = mesh("city", V, F, town)
    layer = city.data.attributes.new("tint", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.repeat(np.concatenate([tint, np.ones((len(x), 1))], 1), 8, axis=0).astype(np.float32).ravel())

# ---------- light: the low sun of the game and the sky around it
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = *((3.4, (1, 0.84, 0.70)) if WINTER else (5.2, (1, 0.66, 0.38))), math.radians(1.2)
o = bpy.data.objects.new("sun", sun)
from mathutils import Vector  # noqa: E402  (only exists inside Blender)
o.rotation_euler = Vector(SUN).to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(o)
world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.72, 0.92, 1) if WINTER else (0.50, 0.52, 0.72, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.75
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
for i in range(SLICES):
    eye.rotation_euler = (math.pi / 2, 0, -((i + 0.5) / SLICES - 0.5) * ARC)
    scene.render.filepath = os.path.join(tempfile.gettempdir(), "noha-valley-slice.exr")
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath)
    image.colorspace_settings.name = "Non-Color"
    px = np.empty(w_px * HIGH_PX * 4, np.float32)
    image.pixels.foreach_get(px)
    strip[:, i * w_px:(i + 1) * w_px] = px.reshape(HIGH_PX, w_px, 4)
    bpy.data.images.remove(image)
os.remove(scene.render.filepath)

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
