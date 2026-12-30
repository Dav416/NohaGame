"""Builds the obstacles in Blender: a detailed one to be lit, and a light one that wears its picture in the game.

Usage, then `node tools/stamp.mjs`:
    blender -b --factory-startup --python tools/obstacles.py [-- samples]

Writes assets/props.json, assets/props.bin (same format as tools/pack.mjs) and assets/props.webp

The light is part of the picture. In the game the sun is ahead, so the side of an obstacle that the player sees is always the dark one:
here a second light from behind the player shows its shape. Coordinates are the game's: Y up, the player comes from +Z.
"""
import json
import math
import os
import struct
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets")
SAMPLES = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 64
WIDE, SIZE = 2048, 1024  # the picture. Places in it are measured in its height: x from 0 to 2, y from 0 to 1
rng = np.random.default_rng(5)

# ---------- helpers


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def mix(a, b, t):
    return np.asarray(a) + (np.asarray(b) - np.asarray(a)) * np.asarray(t)[..., None]


LATTICE = rng.random((64, 64)).astype(np.float32)


def noise(x, y, wrap=None):
    """Smooth noise in two dimensions. wrap: y repeats after that many cells."""
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, g = x - i, y - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    row = (lambda k: (k % wrap) & 63) if wrap else (lambda k: k & 63)
    at = lambda a, b: LATTICE[(i + a) & 63, row(j + b)]
    return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g


def layers(x, y, wrap=None, n=4):
    total, size = 0, 0.5
    for k in range(n):
        total = total + size * noise(x * 2**k + 7.3 * k, y * 2**k, wrap * 2**k if wrap else None)
        size /= 2
    return total / (1 - 0.5**n)


def plates(x, y, around):
    """Cracked plates over a jittered grid. Returns how deep inside its plate each point is, and a number for each plate."""
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    first, second, who = np.full(x.shape, 9.0), np.full(x.shape, 9.0), np.zeros(x.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            u, v = i + a, (j + b) % around
            r1, r2, r3 = (LATTICE[(u * 7 + k) & 63, (v * 5 + k * 11) & 63] for k in (0, 17, 31))
            dx, dy = np.abs(i + a + 0.2 + 0.6 * r1 - x), np.abs(j + b + 0.2 + 0.6 * r2 - y)
            d = (dx**4 + dy**4) ** 0.25  # nearly square plates
            closer = d < first
            second = np.where(closer, first, np.minimum(second, d))
            who, first = np.where(closer, r3, who), np.where(closer, d, first)
    return second - first, who


def curve(points, t):
    """Smooth line through points [x, y, z, radius]; t from 0 to 1. Returns places and radii."""
    p = np.array(points, float)
    s = np.clip(t, 0, 1) * (len(p) - 1)
    k = np.minimum(s.astype(int), len(p) - 2)
    f = (s - k)[..., None]
    a, b, c, d = p[np.maximum(k - 1, 0)], p[k], p[k + 1], p[np.minimum(k + 2, len(p) - 1)]
    q = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    return q[..., :3], q[..., 3]


def frame(points, t):
    e = 1e-3
    along = curve(points, t + e)[0] - curve(points, t - e)[0]
    along /= np.linalg.norm(along, axis=-1, keepdims=True)
    up = np.array([0, 1.0, 0]) if abs(along.reshape(-1, 3)[0, 1]) < 0.8 else np.array([0, 0, 1.0])
    side = np.cross(along, up)
    side /= np.linalg.norm(side, axis=-1, keepdims=True)
    return along, side, np.cross(side, along)


# ---------- pieces: surfaces over (u around, v along), both from 0 to 1, that return places and colours
PALE, WARM, WOOD, GAP = (0.72, 0.60, 0.41), (0.54, 0.43, 0.27), (0.36, 0.23, 0.12), (0.16, 0.07, 0.03)


def bark(points, scale=1.0, tone=None, roots=0.0):
    """A trunk or branch covered with pale plates; between them shows the red wood below. roots: how far they spread at its foot."""
    pale, warm = tone or (PALE, WARM)
    length = np.sum(np.linalg.norm(np.diff(np.array(points)[:, :3], axis=0), axis=1))
    radius = np.mean(np.array(points)[:, 3])
    around, long = max(5, round(2 * math.pi * radius / (0.085 * scale))), length / (0.95 * scale)  # longer than wide, or they look like cobbles

    def f(u, v, fine):
        place, r = curve(points, v)
        _, side, up = frame(points, v)
        a = (u - 0.5) * 2 * math.pi  # the seam stays at the back
        lumps = 1 + 0.10 * (layers(v * length * 1.6 + 3, u * 4, 4) - 0.5)
        warp = 0.22 * (layers(v * long * 0.7, u * around, around) - 0.5)
        inside, who = plates(v * long + warp, u * around + warp, around)
        grain = layers(v * long * 3, u * around * 4, around * 4)
        rough = layers(v * long * 5, u * around * 2, around * 2)
        lost = smooth(0.90, 0.93, who)  # some plates fell off
        raised = smooth(0.03, 0.13, inside + 0.14 * (rough - 0.5)) * (1 - lost)
        if roots:
            r = r + roots * np.exp(-(place[..., 1].clip(0) / 0.2)) * (0.35 + 0.65 * np.maximum(0, np.cos(a * 5 + 0.6)) ** 1.5)
        r = r * lumps + (0.022 * scale * raised * (0.6 + 0.8 * who) + 0.006 * scale * grain if fine else 0.016 * scale)
        color = mix(warm, pale, smooth(0.1, 0.75, who * 0.75 + grain * 0.45))
        fibre = layers(v * length * 1.8, u * around * 5, around * 5)  # bare wood, with its lines along the trunk
        bare = mix(GAP, WOOD, smooth(0.25, 0.6, fibre) * np.maximum(lost * smooth(0.02, 0.14, inside), 0.45))
        color = mix(bare, color * (0.74 + 0.26 * smooth(0.28, 0.55, fibre) + 0.2 * grain)[..., None], raised)
        # moss, more of it on top
        wet = layers(v * length * 1.5 + 11, u * 5, 5) + 0.14 * np.sin(a) + 0.10 * (rough - 0.5)
        moss = mix((0.05, 0.10, 0.015), (0.18, 0.27, 0.055), layers(v * length * 22, u * around * 3, around * 3))
        color = mix(color, moss, 0.85 * smooth(0.69, 0.75, wet) * (scale == 1))
        return place + side * (np.cos(a) * r)[..., None] + up * (np.sin(a) * r)[..., None], color

    return f


def cut(points, end, bulge=0.0):
    """The sawn end of a trunk: light wood with its rings."""
    def f(u, v, fine):
        t = np.full(u.shape, float(end))
        place, r = curve(points, t)
        along, side, up = frame(points, t)
        a, r = u * 2 * math.pi, (r + 0.016) * v
        x, y = np.cos(a), np.sin(a)
        wobble = 0.10 * (layers(x * 1.5 + 9, y * 1.5 + 9) - 0.5) * v
        rings = 0.5 + 0.5 * np.sin((v + wobble) * 2 * math.pi * 6.5)
        color = mix((0.34, 0.17, 0.075), (0.70, 0.48, 0.27), smooth(0.05, 0.6, rings) * (0.75 + 0.25 * v))
        crack = smooth(0.05, 0.0, np.abs(np.sin(a * 1.5 + 0.7 + wobble * 9)) * v) * smooth(0.1, 0.3, v)
        color = mix(mix(color, GAP, crack * 0.8), GAP, smooth(0.90, 0.95, v))
        out = (1 if end else -1) * (bulge * (1 - v * v) - (0.004 * (1 - rings) if fine else 0))
        return place + side * (x * r)[..., None] + up * (y * r)[..., None] + along * out[..., None], color
    return f


def grid(name, f, nu, nv, fine, rect=None, flip=False):
    """Turns a piece into a mesh. rect: where its picture goes in the shared one, as x, y, width, height."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    place, color = f(u, v, fine)
    at = lambda i, j: j * (nu + 1) + i
    i, j = (a.ravel() for a in np.meshgrid(np.arange(nu), np.arange(nv)))
    quads = np.stack([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], 1)
    if not flip:
        quads = quads[:, ::-1]
    m = bpy.data.meshes.new(name)
    m.vertices.add(place.size // 3)
    m.vertices.foreach_set("co", place.reshape(-1).astype(np.float32))
    m.loops.add(quads.size)
    m.loops.foreach_set("vertex_index", quads.reshape(-1).astype(np.int32))
    m.polygons.add(len(quads))
    m.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    m.polygons.foreach_set("use_smooth", np.ones(len(quads), bool))
    if fine:
        rgba = np.concatenate([color, np.ones(color.shape[:-1] + (1,))], -1)
        m.color_attributes.new("Col", "FLOAT_COLOR", "POINT").data.foreach_set("color", rgba.reshape(-1).astype(np.float32))
    else:
        x, y, w, h = rect
        uv = np.stack([(x + v * w) * SIZE / WIDE, y + u * h], -1).reshape(-1, 2)[quads.reshape(-1)]
        m.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.reshape(-1).astype(np.float32))
    m.update()
    m.validate()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


# ---------- materials
def material(name, color=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    shader = t.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 1
    shader.inputs["Specular IOR Level"].default_value = 0
    if color:
        shader.inputs["Base Color"].default_value = (*color, 1)
    return m, t, shader


def painted():
    m, t, shader = material("painted")
    a = t.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Col"
    t.links.new(a.outputs["Color"], shader.inputs["Base Color"])
    return m


def weathered(name, base_, stain=(0.55, 0.51, 0.44), pore=(0.42, 0.40, 0.36), moss_=0.0, veins=(), rough=0.5):
    """A worn surface, with moss where water stays: on top, in the hollows and near the ground. moss_: more or less of it."""
    m, t, shader = material(name)
    new, link = t.nodes.new, t.links.new
    place = new("ShaderNodeTexCoord").outputs["Object"]

    def cloud(scale, detail):
        n = new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        link(place, n.inputs["Vector"])
        return n.outputs["Fac"]

    def ramp(value, stops):
        r = new("ShaderNodeValToRGB")
        for k, (at, c) in enumerate(stops):
            e = r.color_ramp.elements[k]
            e.position, e.color = at, (*c, 1)
        link(value, r.inputs["Fac"])
        return r.outputs["Color"]

    def blend(kind, amount, a, b):
        n = new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", kind
        n.inputs["Factor"].default_value = amount
        link(a, n.inputs["A"])
        link(b, n.inputs["B"])
        return n.outputs["Result"]

    def math_(kind, a, b):
        n = new("ShaderNodeMath")
        n.operation = kind
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                link(v, n.inputs[k])
        return n.outputs[0]

    def height(source):
        n = new("ShaderNodeSeparateXYZ")
        link(source, n.inputs[0])
        return n.outputs["Y"]

    base = ramp(cloud(4, 8), [(0.32, base_[0]), (0.66, base_[1])])
    stains = ramp(cloud(11, 8), [(0.36, stain), (0.52, (1, 1, 1))])
    pores = ramp(cloud(60, 4), [(0.36, pore), (0.45, (1, 1, 1))])

    def over(cover, below, above):
        n = new("ShaderNodeMix")
        n.data_type = "RGBA"
        link(cover, n.inputs["Factor"])
        link(below, n.inputs["A"])
        link(above, n.inputs["B"])
        return n.outputs["Result"]

    stone = blend("MULTIPLY", 0.8, blend("MULTIPLY", 0.8, base, stains), pores)
    for size, color in veins:
        line = ramp(math_("ABSOLUTE", math_("SUBTRACT", cloud(size, 7), 0.5), 0), [(0.0, (0.95, 0.95, 0.95)), (0.035, (0, 0, 0))])
        stone = over(line, stone, ramp(cloud(20, 4), [(0.3, tuple(c * 0.7 for c in color)), (0.6, color)]))
    up = math_("MULTIPLY", height(new("ShaderNodeNewGeometry").outputs["Normal"]), 0.05)
    low = math_("MULTIPLY", math_("SUBTRACT", 0.25, height(place)), 0.16)
    wet = math_("ADD", math_("ADD", cloud(3.4, 9), math_("ADD", up, moss_)), math_("MAXIMUM", low, 0))
    moss = ramp(cloud(45, 5), [(0.35, (0.05, 0.10, 0.015)), (0.65, (0.18, 0.27, 0.055))])
    cover = ramp(wet, [(0.555, (0, 0, 0)), (0.60, (0.9, 0.9, 0.9))])
    link(over(cover, stone, moss), shader.inputs["Base Color"])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = rough, 0.01
    link(cloud(38, 6), bump.inputs["Height"])
    link(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


# ---------- obstacles: lists of (detailed, light) objects
def log():
    trunk = [[-2.72, 0.25, 0.03, 0.245], [-1.2, 0.26, -0.02, 0.24], [0.6, 0.255, 0.02, 0.232], [2.68, 0.25, 0, 0.215]]
    # Sawn branches turned to the player: a round cut with its rings says "log" at once
    stubs = [([[-1.05, 0.31, 0.05, 0.155], [-1.02, 0.37, 0.20, 0.148], [-0.99, 0.42, 0.32, 0.144]], (0.0, 0.36)), ([[1.32, 0.30, 0.05, 0.125], [1.35, 0.36, 0.18, 0.12], [1.38, 0.41, 0.29, 0.116]], (0.26, 0.36))]
    twigs = [([[0.32, 0.42, 0.02, 0.036], [0.36, 0.60, 0.05, 0.026], [0.46, 0.74, 0.04, 0.010]], (0.52, 0.36)), ([[-1.9, 0.42, 0, 0.032], [-1.98, 0.57, 0.04, 0.022], [-1.95, 0.70, 0.08, 0.009]], (0.52, 0.42))]
    out = [("trunk", bark(trunk), (900, 2600), (14, 12), (0, 0, 1, 0.33), False)]
    for k, end in enumerate((0, 1)):
        out.append((f"end{k}", cut(trunk, end, 0.02), (300, 120), (14, 2), (0.78, 0.36 + 0.1 * k, 0.2, 0.09), end == 1))
    for k, (line, (x, y)) in enumerate(stubs):
        out.append((f"stub{k}", bark(line, 0.6), (300, 200), (9, 2), (x, y, 0.11, 0.18), False))
        out.append((f"face{k}", cut(line, 1, 0.012), (300, 120), (9, 2), (x + 0.125, y, 0.11, 0.18), True))
    for k, (line, (x, y)) in enumerate(twigs):
        out.append((f"twig{k}", bark(line, 0.35), (120, 160), (5, 3), (x, y, 0.2, 0.05), False))
    wood = painted()
    pairs = []
    for name, f, (hu, hv), (lu, lv), rect, flip in out:
        fine, light = grid(name + "_fine", f, hu, hv, True, flip=flip), grid(name, f, lu, lv, False, rect, flip)
        fine.data.materials.append(wood)
        pairs.append((fine, light))
    return pairs


def bench():
    """The stone bench of an old park: a thick seat over two carved legs."""
    def block(outline, depth, round_, segments):
        n = len(outline)
        m = bpy.data.meshes.new("block")
        m.from_pydata([(x, y, z) for z in (depth / 2, -depth / 2) for x, y in outline], [], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(k, k + n, (k + 1) % n + n, (k + 1) % n) for k in range(n)])
        o = bpy.data.objects.new("block", m)
        bpy.context.scene.collection.objects.link(o)
        b = o.modifiers.new("round", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = round_, segments, "ANGLE", math.radians(40)
        apply(o)
        return o

    def build(name, fine):
        k = 5 if fine else 1
        parts = [block([(-0.80, 0.36), (0.80, 0.36), (0.80, 0.53), (-0.80, 0.53)], 0.56, 0.035, k)]
        side = [(0.21, 0.0), (0.21, 0.08), (0.135, 0.12), (0.115, 0.20), (0.135, 0.28), (0.20, 0.33), (0.20, 0.37)]  # foot, waist and head of a leg
        for x in (-0.50, 0.50):
            parts.append(block([(x + a, y) for a, y in side] + [(x - a, y) for a, y in reversed(side)], 0.46, 0.018, k))
        pick(*parts)
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = name
        if fine:  # chipped by the years
            wear(o, 0.009, ((0.22, 0.030), (0.05, 0.014)))
        for p in o.data.polygons:
            p.use_smooth = True
        return o

    fine, light = build("bench_fine", True), build("bench", False)
    fine.data.materials.append(weathered("stone", ((0.40, 0.37, 0.31), (0.72, 0.69, 0.60))))
    unwrap(light, (0.0, 0.56, 0.44, 0.44))
    return [(fine, light)]


def wear(o, voxel, bumps):
    """Makes one body of all its pieces and wears its surface. bumps: (size, strength) of each layer."""
    r = o.modifiers.new("one", "REMESH")
    r.mode, r.voxel_size = "VOXEL", voxel
    for size, strength in bumps:
        texture = bpy.data.textures.new("worn", "CLOUDS")
        texture.noise_scale, texture.noise_depth = size, 3
        d = o.modifiers.new("worn", "DISPLACE")
        d.texture, d.strength, d.mid_level = texture, strength, 0.5
    apply(o)
    for p in o.data.polygons:
        p.use_smooth = True


def mesh_of(name, points, faces):
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(map(float, p)) for p in points], [], faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def rock():
    """A boulder with flat broken faces, pale granite crossed by ochre veins."""
    def hull(name):
        own = np.random.default_rng(23)
        way = unit(own.normal(size=(26, 3)))
        points = way * own.uniform(0.86, 1.08, (26, 1)) * [0.80, 0.86, 0.46] + [0, 0.40, 0]
        points[:, 0] += (points[:, 1] - 0.5) * -0.22  # leaning, or it looks like an egg
        points[:, 1] = points[:, 1].clip(-0.03, 1.22)
        import bmesh
        b = bmesh.new()
        for p in points:
            b.verts.new(p)
        bmesh.ops.convex_hull(b, input=b.verts)
        bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context="VERTS")
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        o = mesh_of(name, [], [])
        b.to_mesh(o.data)
        b.free()
        return o

    fine, light = hull("rock_fine"), hull("rock")
    e = fine.modifiers.new("round", "BEVEL")
    e.width, e.segments = 0.02, 2
    wear(fine, 0.011, ((0.35, 0.05), (0.09, 0.030), (0.025, 0.010)))
    fine.data.materials.append(weathered("granite", ((0.36, 0.38, 0.39), (0.70, 0.72, 0.71)), (0.50, 0.50, 0.50), (0.35, 0.36, 0.38), -0.045, ((1.7, (0.74, 0.40, 0.13)), (2.6, (0.88, 0.83, 0.72))), 0.7))
    unwrap(light, (1.0, 0.58, 0.41, 0.41))
    return [(fine, light)]


def bin_():
    """A park bin on wheels. It shows its back, a little turned: the handle and the wheels tell what it is."""
    from mathutils import Matrix

    def stack(name, loops, n):
        """Rounded boxes one over another: half width, half depth, height, corner (0 to 1)."""
        points = []
        for w, d, y, c in loops:
            a = (np.arange(n) + 0.5) / n * 2 * math.pi
            p = 2 / (2 + 9 * (1 - c))  # from a circle to nearly a square
            points += [(w * math.copysign(abs(math.cos(k)) ** p, math.cos(k)), y, d * math.copysign(abs(math.sin(k)) ** p, math.sin(k))) for k in a]
        faces = [(k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n) for k in range(len(loops) - 1) for i in range(n)]
        top = (len(loops) - 1) * n
        return mesh_of(name, points, faces + [tuple(range(n)), tuple(reversed(range(top, top + n)))])

    def tube(a, b, r, n):
        a, b = np.array(a, float), np.array(b, float)
        along = unit(b - a)
        side = unit(np.cross(along, [0, 1, 0] if abs(along[1]) < 0.9 else [0, 0, 1]))
        up = np.cross(side, along)
        k = np.arange(n) / n * 2 * math.pi
        ring = np.cos(k)[:, None] * side * r + np.sin(k)[:, None] * up * r
        faces = [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)] + [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
        return mesh_of("tube", np.concatenate([a + ring, b + ring]), faces)

    def build(fine):
        n, r = (72, 28) if fine else (12, 8)
        body = [(0.235, 0.235, 0.07, 0.4), (0.25, 0.25, 0.10, 0.4), (0.305, 0.31, 0.74, 0.4), (0.335, 0.34, 0.76, 0.4), (0.345, 0.35, 0.99, 0.4)]
        lid = [(0.385, 0.39, 0.99, 0.4), (0.385, 0.39, 1.05, 0.4), (0.33, 0.33, 1.13, 0.5), (0.17, 0.17, 1.19, 0.8)]
        green = [stack("body", body, n), stack("lid", lid, n), tube((-0.25, 1.03, 0.36), (-0.25, 1.07, 0.50), 0.025, r), tube((0.25, 1.03, 0.36), (0.25, 1.07, 0.50), 0.025, r), tube((-0.29, 1.07, 0.50), (0.29, 1.07, 0.50), 0.032, r)]
        dark = [tube((s * 0.20, 0.15, 0.30), (s * 0.33, 0.15, 0.30), 0.15, 40 if fine else 12) for s in (-1, 1)]
        hub = [tube((s * 0.32, 0.15, 0.30), (s * 0.345, 0.15, 0.30), 0.07, 24 if fine else 6) for s in (-1, 1)]
        if fine:
            for o in green + dark + hub:
                b = o.modifiers.new("round", "BEVEL")
                b.width, b.segments, b.limit_method, b.angle_limit = 0.008, 2, "ANGLE", math.radians(35)
                apply(o)
            paint = weathered("plastic", ((0.10, 0.34, 0.09), (0.19, 0.50, 0.14)), (0.70, 0.72, 0.60), (0.8, 0.8, 0.8), -1, (), 0.12)
            rubber, metal = material("rubber", (0.045, 0.045, 0.05))[0], material("metal", (0.55, 0.55, 0.52))[0]
            for group, m in ((green, paint), (dark, rubber), (hub, metal)):
                for o in group:
                    o.data.materials.append(m)
        pick(*green, *dark, *hub)
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.data.transform(Matrix.Rotation(math.radians(-24), 4, "Y"))
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        return o

    fine, light = build(True), build(False)
    unwrap(light, (0.47, 0.57, 0.42, 0.42))
    return [(fine, light)]


# ---------- leaves: solid ones, cheaper than pictures with holes
LEAF = [((1.88, 0.58 + 0.14 * k, 0.10, 0.12), c) for k, c in enumerate(((0.15, 0.36, 0.03), (0.24, 0.45, 0.04), (0.09, 0.27, 0.03)))]


def leaf(place, facing, along, size, kind):
    """One broad leaf with its point, folded along the middle."""
    facing, along = unit(np.array(facing, float)), np.array(along, float)
    along = unit(along - facing * (along @ facing))
    side = np.cross(along, facing)

    def f(u, v, fine):
        wide = 0.47 * np.sin(math.pi * v.clip(0, 1) ** 0.62) ** 0.85
        x = (u - 0.5) * 2 * wide
        rise = np.abs(x) * 0.45 - 0.35 * (v - 0.4) ** 2
        out = np.array(place) + (side * x[..., None] + along * v[..., None] + facing * rise[..., None]) * size
        vein = np.maximum(smooth(0.05, 0.015, np.abs(x)), 0.6 * smooth(0.10, 0.03, np.abs(((v - np.abs(x) * 0.8) * 6) % 1 - 0.5)) * smooth(0.0, 0.1, np.abs(x)))
        color = mix(np.array(LEAF[kind][1]) * 0.85, np.array(LEAF[kind][1]) * 1.15, layers(u * 5, v * 5))
        return out, mix(color, (0.38, 0.55, 0.14), vein * 0.5)

    return f


def leaves(name, spots):
    """Light leaves at (place, facing, along, size). They wear the picture of the three of sample_leaves()."""
    return [grid(f"{name}{k}", leaf(*spot, k % 3), 2, 3, False, LEAF[k % 3][0], True) for k, spot in enumerate(spots)]


def sample_leaves():
    """Three leaves alone in the air, only to take their picture."""
    pairs = []
    for k in range(3):
        f = leaf((2.0 * k, 2, 0), (0, 0.55, 0.85), (0.2, -1, 0), 0.3, k)
        fine = grid(f"leaf{k}_fine", f, 60, 80, True, flip=True)
        fine.data.materials.append(painted())
        pairs.append((fine, grid(f"leaf{k}", f, 2, 3, False, LEAF[k][0], True)))
    return pairs


CLUMP = (1.43, 0.58, 0.42, 0.42)


def clump_shape():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    return bpy.context.active_object


def clump(place, size):
    """A ball of foliage made of thousands of leaves, and the light one that wears its picture."""
    own = np.random.default_rng(9)
    n = 3000
    way = unit(own.normal(size=(n, 3)))
    lumps = 0.80 + 0.30 * layers(way[:, 0] * 2.2 + 9 + way[:, 1], way[:, 2] * 2.2 + 9 - way[:, 1])
    root = way * (lumps * own.uniform(0.82, 1.04, n))[:, None]
    facing = unit(way + own.normal(size=(n, 3)) * 0.45)
    along = own.normal(size=(n, 3)) + [0, -0.5, 0]
    along = unit(along - facing * np.sum(along * facing, 1)[:, None])
    side, long = np.cross(facing, along), own.uniform(0.22, 0.36, n)[:, None]
    points = np.stack([root, root + along * long * 0.45 + side * long * 0.30, root + along * long, root + along * long * 0.45 - side * long * 0.30], 1).reshape(-1, 3)
    fine = mesh_of("clump_fine", points * size + place, [(k, k + 1, k + 2, k + 3) for k in range(0, 4 * n, 4)])
    color = mix((0.42, 0.72, 0.08), (0.78, 0.98, 0.20), own.random(n)) * (0.80 + 0.35 * own.random(n))[:, None]
    rgba = np.concatenate([np.repeat(color, 4, 0), np.ones((4 * n, 1))], 1)
    fine.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT").data.foreach_set("color", rgba.reshape(-1).astype(np.float32))
    fine.data.materials.append(painted())
    core = clump_shape()
    core.scale, core.location = [0.80 * size] * 3, place
    core.data.materials.append(material("core", (0.20, 0.38, 0.05))[0])
    pick(fine, core)
    bpy.ops.object.join()
    light = clump_shape()
    unwrap(light, CLUMP)
    seen = np.array([v.co for v in light.data.vertices])
    copies = lambda where, big, turn=0: worn_copy(light, seen, where, big, turn)
    light.data.vertices.foreach_set("co", (seen * 0.97 * size + place).astype(np.float32).reshape(-1))
    light.data.update()
    return (fine, light, 0.30 * size), copies


def worn_copy(light, seen, where, big, turn):
    """The same ball somewhere else, a little turned, so they do not look repeated."""
    o = light.copy()
    o.data = light.data.copy()
    bpy.context.scene.collection.objects.link(o)
    c, s = math.cos(turn), math.sin(turn)
    p = np.stack([seen[:, 0] * c + seen[:, 2] * s, seen[:, 1], seen[:, 2] * c - seen[:, 0] * s], 1)
    o.data.vertices.foreach_set("co", (p * np.array(big) * 0.97 + where).astype(np.float32).reshape(-1))
    o.data.update()
    return o


BROWN = ((0.50, 0.34, 0.18), (0.32, 0.20, 0.09))


def limbs(name, lines, row):
    """Thin branches. row: their place in the picture."""
    out = []
    for k, line in enumerate(lines):
        f = bark(line, 0.5, BROWN)
        fine, light = grid(f"{name}{k}_fine", f, 160, 300, True), grid(f"{name}{k}", f, 6, 4, False, (1.0 + 0.2 * (row + k), 0.50, 0.19, 0.06))
        fine.data.materials.append(painted())
        out.append((fine, light))
    return out


def around(own, place, size, n, reach):
    """Loose leaves over a ball of foliage: they break its outline."""
    out = []
    for way in unit(own.normal(size=(n, 3)) + [0, 0.1, 0.35]):
        out.append((np.array(place) + way * size * 0.88, way * 0.5 + [0, 0.45, 0.7], way + own.normal(size=3) * 0.5 + [0, -0.35, 0], reach * own.uniform(0.8, 1.25)))
    return out


def tree():
    """A small broad oak: roots, a thick trunk that opens in three, and a dense round top."""
    own = np.random.default_rng(4)
    f = bark([[0, -0.05, 0, 0.23], [0.01, 0.7, 0, 0.205], [0.02, 1.5, 0, 0.19], [0, 2.4, 0, 0.17]], 1.0, BROWN, 0.34)
    fine, light = grid("oak_fine", f, 500, 900, True), grid("oak", f, 15, 9, False, (1.0, 0.0, 0.49, 0.31))
    fine.data.materials.append(painted())
    pairs = [(fine, light)]
    pairs += limbs("oak_limb", [[[0, 1.75, 0, 0.12], [-0.30, 2.15, 0.05, 0.085], [-0.60, 2.5, 0.05, 0.05]], [[0, 1.85, 0, 0.12], [0.32, 2.2, 0.03, 0.085], [0.62, 2.6, 0, 0.05]]], 0)
    top = (np.array([0, 3.25, 0.05]), 0.72)
    ball, copies = clump(*top)
    pairs.append(ball)
    balls = [((-0.58, 2.80, 0.10), 0.50, 0.5), ((0.60, 2.86, 0.06), 0.50, -0.4), ((0.05, 2.62, -0.25), 0.46, 0.2)]
    extra = [copies(np.array(w), [s, s * 0.88, s], a) for w, s, a in balls]
    spots = around(own, *top, 26, 0.26)
    for w, s, _ in balls:
        spots += around(own, w, s, 13, 0.24)
    return pairs, extra + leaves("oak_leaf", spots), copies


def branch(copies):
    """The arm of a tree across the path, at the height of the head, with broad bright leaves."""
    own = np.random.default_rng(12)
    line = [[-3.3, 1.25, 0, 0.17], [-2.2, 1.42, 0.03, 0.145], [-0.6, 1.36, -0.02, 0.125], [1.2, 1.40, 0.02, 0.10], [2.9, 1.52, 0, 0.035]]
    trunk = [[-3.32, -0.05, 0, 0.27], [-3.3, 1.3, 0, 0.25], [-3.4, 3.2, 0, 0.21], [-3.3, 4.9, 0, 0.10]]
    pairs = []
    for name, f, (hu, hv), (lu, lv), rect in (("arm", bark(line, 0.9, BROWN), (500, 2200), (10, 14), (1.0, 0.33, 0.98, 0.15)), ("side", bark(trunk, 1.0, BROWN, 0.25), (400, 1000), (10, 7), (1.5, 0.0, 0.48, 0.31))):
        fine, light = grid(name + "_fine", f, hu, hv, True), grid(name, f, lu, lv, False, rect)
        fine.data.materials.append(painted())
        pairs.append((fine, light))
    twigs = [[[-1.4, 1.42, 0, 0.055], [-1.05, 1.72, 0.08, 0.038], [-0.75, 2.02, 0.10, 0.012]], [[0.5, 1.4, 0, 0.05], [0.9, 1.68, 0.08, 0.035], [1.4, 1.92, 0.12, 0.012]]]
    pairs += limbs("twig", twigs, 2)
    spots = []
    for path, n, size in ((line, 40, 0.34), (twigs[0], 7, 0.30), (twigs[1], 7, 0.30)):
        for t in np.linspace(0.16 if path is line else 0.35, 1.0, n):
            place, r = curve(path, np.array(t))
            a = own.uniform(0, 2 * math.pi)
            out = np.array([own.uniform(-0.5, 0.9), math.sin(a) * 0.8 + 0.25, 0.35 + 0.4 * abs(math.cos(a))])
            spots.append((place + np.array([0, math.sin(a) * 0.7, 0.7]) * r, np.array([own.uniform(-0.35, 0.35), 0.55, 0.85]), out, size * own.uniform(0.75, 1.2)))
    extra = leaves("arm_leaf", spots) + [copies(np.array(w), [s, s * 0.85, s], a) for w, s, a in (((-3.3, 5.0, 0), 1.25, 0.4), ((-2.45, 4.5, 0.35), 0.85, -0.5), ((-4.15, 4.5, -0.2), 0.9, 0.9))]
    return pairs, extra


def apply(o):
    pick(o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def pick(o, *more):
    bpy.ops.object.select_all(action="DESELECT")
    for x in (o, *more):
        x.select_set(True)
    bpy.context.view_layer.objects.active = o


def unwrap(o, rect):
    pick(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    layer = o.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, np.float32)
    layer.foreach_get("uv", uv)
    x, y, w, h = rect
    layer.foreach_set("uv", ((uv.reshape(-1, 2) * [w, h] + [x, y]) * [SIZE / WIDE, 1]).astype(np.float32).reshape(-1))


# ---------- light
def lights():
    def sun(name, towards, color, strength, soft):
        d = bpy.data.lights.new(name, "SUN")
        d.color, d.energy, d.angle = color, strength, soft
        o = bpy.data.objects.new(name, d)
        from mathutils import Vector
        o.rotation_euler = Vector(towards).to_track_quat("Z", "Y").to_euler()
        bpy.context.scene.collection.objects.link(o)

    sun("sun", (-0.42, 0.40, -0.81), (1, 0.74, 0.46), 1.5, 0.5)  # the one of the park: softer, or the top edges look polished
    sun("shape", (-0.45, 0.62, 0.75), (1, 0.93, 0.82), 2.6, 0.35)  # from behind the player
    w = bpy.context.scene.world or bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.74, 0.82, 1, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5
    bpy.ops.mesh.primitive_plane_add(size=30, rotation=(math.pi / 2, 0, 0))  # the path: its warm light comes back up
    floor = bpy.context.active_object
    floor.rotation_euler = (-math.pi / 2, 0, 0)
    floor.data.materials.append(material("floor", (0.34, 0.16, 0.09))[0])
    return floor


def render_setup():
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = SAMPLES, False, 4
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                s.cycles.device = "GPU"
                break
        except TypeError:
            pass
    b = s.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin, b.use_clear = True, 0.05, 0.12, 8, False
    print("DEVICE", s.cycles.device)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if not bpy.context.scene.world:
        bpy.context.scene.world = bpy.data.worlds.new("world")
    bpy.ops.preferences.addon_enable(module="cycles")
    render_setup()
    lights()
    image = bpy.data.images.new("props", WIDE, SIZE, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    paper, t, _ = material("paper")
    node = t.nodes.new("ShaderNodeTexImage")
    node.image = image
    t.nodes.active = node

    kinds = {"log": (log(), []), "bench": (bench(), []), "rock": (rock(), []), "bin": (bin_(), []), "leaf": (sample_leaves(), [])}
    pairs, extra, copies = tree()
    kinds["tree"], kinds["branch"] = (pairs, extra), branch(copies)
    every = [o for pairs, extra in kinds.values() for o in [*extra, *(o for pair in pairs for o in pair[:2])]]
    parts = {}
    for name, (pairs, extra) in kinds.items():
        mine = {o for pair in pairs for o in pair[:2]}  # extra ones wear a picture already taken
        for o in every:
            o.hide_render = o not in mine
        for _, light, *_ in pairs:
            light.data.materials.clear()
            light.data.materials.append(paper)
            light.visible_shadow = light.visible_diffuse = False  # only the detailed one gives shade
        for fine, light, *far in pairs:
            pick(light, fine)
            b = bpy.context.scene.render.bake
            b.cage_extrusion, b.max_ray_distance = (far[0], far[0] * 2.5) if far else (0.05, 0.12)
            bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "INDIRECT", "COLOR", "DIFFUSE"})
        if name == "leaf":
            continue
        parts[name] = export([light for _, light, *_ in pairs] + extra)
        print(f"{name}: {parts[name]['index'].size // 3} triangles")
    save_pack(parts)
    save_picture(image)


# ---------- files
def export(objects):
    """One list of corners for all of them: corners that share place and picture are the same."""
    places, uvs, index, base = [], [], [], 0
    for o in objects:
        m = o.data
        m.calc_loop_triangles()
        tri = np.empty(len(m.loop_triangles) * 3, np.int32)
        m.loop_triangles.foreach_get("loops", tri)
        where = np.empty(len(m.loops), np.int32)
        m.loops.foreach_get("vertex_index", where)
        co = np.empty(len(m.vertices) * 3, np.float32)
        m.vertices.foreach_get("co", co)
        uv = np.empty(len(m.loops) * 2, np.float32)
        m.uv_layers.active.data.foreach_get("uv", uv)
        corners = np.concatenate([co.reshape(-1, 3)[where], uv.reshape(-1, 2)], 1)[tri]
        one, back = np.unique(np.round(corners, 5), axis=0, return_inverse=True)
        places.append(one[:, :3])
        uvs.append(one[:, 3:])
        index.append(back.reshape(-1) + base)
        base += len(one)
    return {"position": np.concatenate(places).astype("<f4"), "uv": np.round(np.clip(np.concatenate(uvs), 0, 1) * 65535).astype("<u2"), "index": np.concatenate(index).astype("<u2")}


def save_pack(parts):
    names, blob, manifest = {"<f4": "Float32Array", "<u2": "Uint16Array"}, b"", {}
    for part, arrays in parts.items():
        manifest[part] = {}
        for key, a in arrays.items():
            manifest[part][key] = [names[a.dtype.str], len(blob), int(a.size)]
            blob += a.tobytes()
            blob += b"\0" * (-len(blob) % 4)
    with open(os.path.join(OUT, "props.bin"), "wb") as f:
        f.write(blob)
    with open(os.path.join(OUT, "props.json"), "w") as f:
        json.dump({"parts": manifest}, f, separators=(",", ":"))


def save_picture(image):
    """Stored like a photo, so the dark tones keep their detail. The game undoes it and applies its own film curve."""
    a = np.empty(WIDE * SIZE * 4, np.float32)
    image.pixels.foreach_get(a)
    a = a.reshape(-1, 4)
    print("LIGHT", [round(float(np.percentile(a[a[:, 3] > 0, :3].mean(1), p)), 2) for p in (5, 50, 95, 99.5)])
    c = np.clip(a[:, :3], 0, 1)
    a[:, :3] = np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
    a[:, 3] = 1
    out = bpy.data.images.new("out", WIDE, SIZE, alpha=False)
    out.pixels.foreach_set(a.reshape(-1))
    out.filepath_raw = os.path.join(OUT, "props.webp")
    out.file_format = "WEBP"
    out.save(quality=88)


main()
