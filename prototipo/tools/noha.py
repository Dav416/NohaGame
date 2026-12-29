"""Grows Noha's coat in Blender and bakes it onto the light model the game uses.

Usage (see tools/bake.mjs for the full order):
    blender -b --factory-startup --python tools/noha.py -- WORK_DIR [size]

Reads  WORK_DIR/noha_shapes.json  (light meshes from `bake.mjs shapes`)
Writes WORK_DIR/noha_uv.json, noha_color.png, noha_normal.png

Coordinates are the game's: Y up, withers at height 1, the dog faces -Z.
"""
import json
import os
import sys

import bpy
import numpy as np

args = sys.argv[sys.argv.index("--") + 1:]
WORK = os.path.abspath(args[0])
SIZE = int(args[1]) if len(args) > 1 else 2048
rng = np.random.default_rng(7)

# hairs: strands grown on the part. length, width: in model units. texels: how much of the atlas it deserves.
PARTS = {
    "dogBody": dict(hairs=420_000, length=0.024, width=0.0021, texels=1.0),
    "dogHead": dict(hairs=120_000, length=0.011, width=0.0011, texels=1.9),
    "dogJaw": dict(hairs=22_000, length=0.009, width=0.0011, texels=1.5),
    "dogEars": dict(hairs=70_000, length=0.013, width=0.0012, texels=1.6),
}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ---------- noise
LATTICE = rng.random((64, 64, 64)).astype(np.float32)


def noise(p):
    i = np.floor(p).astype(np.int64)
    f = (p - i).astype(np.float32)
    f = f * f * (3 - 2 * f)
    out = np.zeros(len(p), np.float32)
    for c in range(8):
        d = np.array([c & 1, (c >> 1) & 1, c >> 2])
        w = np.prod(np.where(d == 1, f, 1 - f), axis=1)
        j = (i + d) & 63
        out += w * LATTICE[j[:, 0], j[:, 1], j[:, 2]]
    return out


def ranked(v):
    """Turns noise into an even 0..1 spread, so a threshold is a share of the coat."""
    r = np.empty(len(v))
    r[np.argsort(v)] = np.linspace(0, 1, len(v))
    return r


# ---------- which way the hair lies, and its colour
def flow(name, p):
    x, y, z = p.T
    d = np.zeros_like(p)
    if name == "dogBody":
        leg = smooth(0.70, 0.52, y)
        d[:, 1] = -0.30 - 1.6 * leg
        d[:, 2] = 1.0 - 0.75 * leg
        neck = smooth(-0.34, -0.55, z) * smooth(0.86, 1.0, y)
        d[:, 1] -= 0.75 * neck
        tail = smooth(0.56, 0.62, z) * smooth(0.86, 0.90, y)
        d[:, 1] = d[:, 1] * (1 - tail) + 0.75 * tail
        # The coat parts over the thigh and swirls behind the elbow
        d += 0.35 * np.stack([noise(p * 5 + 3) - 0.5, noise(p * 5 + 19) - 0.5, noise(p * 5 + 41) - 0.5], 1) * 2
    elif name == "dogEars":
        d[:, 1] = -1
        d[:, 2] = 0.12
    else:
        d[:, 1] = -0.15
        d[:, 2] = 1.0
        d[:, 0] = np.sign(x) * 0.22
    return d


def coat(name, p, d, head_at, head_scale):
    """Linear RGB of every hair, from the photos of Noha."""
    x, y, z = p.T
    n = len(p)
    tone = noise(p * 14 + 5)[:, None]
    brown = np.array([0.030, 0.0125, 0.0080]) * (1 - tone) + np.array([0.074, 0.031, 0.0180]) * tone
    white = np.array([0.50, 0.455, 0.41]) * (1 - tone) + np.array([0.78, 0.745, 0.70]) * tone

    if name == "dogBody":
        # Flecks: noise smeared along the hair, so each one is a lock of white hairs.
        def streak(f, reach, k):
            return sum(noise((p + d * t) * f + k) for t in np.linspace(-reach, reach, 7))
        flecks = ranked(0.62 * ranked(streak(150, 0.013, 0)) + 0.38 * ranked(streak(58, 0.020, 9)))
        drift = noise(p * 7 + 30) - 0.5
        belly = smooth(0.80, 0.58, y) * smooth(0.50, 0.62, y)
        share = 0.24 + 0.14 * smooth(0.95, 0.72, y)                       # darker along the back
        share += 0.20 * belly + 0.26 * smooth(-0.40, -0.52, z) * smooth(0.92, 0.72, y)  # pale chest
        share += 0.22 * smooth(0.46, 0.56, z) * smooth(0.90, 0.74, y)     # pale behind the thighs
        leg = smooth(0.56, 0.42, y)
        share = share * (1 - leg) + leg * (0.46 + 0.16 * smooth(0.30, 0.10, y))
        share += 0.55 * drift
        edge = 0.035 * (noise(p * 38) - 0.5) + 0.018 * (rng.random(n) - 0.5)

        def patch(c, r):
            q = (p - np.array(c)) / np.array(r)
            return smooth(1.12, 0.90, np.linalg.norm(q, axis=1) + edge * 6)
        solid = patch((0, 0.95, 0.47), (0.15, 0.12, 0.15))                # rump, up to the tail
        solid = np.maximum(solid, patch((0.15, 0.80, 0.12), (0.12, 0.10, 0.12)))
        solid = np.maximum(solid, patch((-0.15, 0.74, 0.02), (0.10, 0.08, 0.09)))
        solid = np.maximum(solid, smooth(1.13, 1.19, y + (-0.66 - z) * 0.5 + edge * 1.4) * (z < -0.5))  # joins the head
        share = np.clip(share, 0.06, 0.86) * (1 - solid)
        tail = smooth(0.62, 0.68, z + edge) * smooth(0.90, 0.95, y)
        share = np.maximum(share, 0.93 * tail)
        is_white = flecks + 0.10 * (rng.random(n) - 0.5) > 1 - share
        is_white |= rng.random(n) < 0.012
        c = np.where(is_white[:, None], white, brown)
    else:
        q = (p - head_at) / head_scale
        c = brown * 0.82
        if name != "dogEars":
            qx, qy, qz = q.T
            muzzle = smooth(-0.13, -0.22, qz)
            red = np.array([0.105, 0.036, 0.022]) * (0.75 + 0.5 * tone)
            c = c * (1 - 0.8 * muzzle[:, None]) + red * 0.8 * muzzle[:, None]
            # Thin blaze on the forehead that widens and frays over the bridge of the nose
            wide = 0.0035 + 0.020 * smooth(-0.075, -0.17, qz)
            blaze = smooth(1.5, 0.6, np.abs(qx + 0.004 * (noise(p * 30) - 0.5)) / wide) * (qy > 0.0)
            blaze *= smooth(0.045, 0.0, qz) * smooth(-0.245, -0.20, qz) * (0.85 - 0.30 * muzzle)
            ticks = muzzle * 0.13 * (noise(p * 160) > 0.58)
            is_white = rng.random(n) < np.clip(blaze + ticks, 0, 0.9)
            c = np.where(is_white[:, None], white * 0.8, c)
        else:
            c = c * 0.95
    spread = 0.52 if name == "dogBody" else 0.26  # the head is sleek
    return c * (1 - spread / 2 + spread * rng.random(n))[:, None]


# ---------- meshes
def make_mesh(name, position, faces, normals=None):
    m = bpy.data.meshes.new(name)
    k = faces.shape[1]
    m.vertices.add(len(position))
    m.vertices.foreach_set("co", position.astype(np.float32).ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, k, dtype=np.int32))
    m.update(calc_edges=True)
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if normals is not None:
        m.normals_split_custom_set_from_vertices(normals.tolist())
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    return o


def paint(obj, colors):
    a = obj.data.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.c_[colors, np.ones(len(colors))].astype(np.float32).ravel())


def grow(name, cfg, P, N, F, head_at, head_scale):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    n = cfg["hairs"]
    t = rng.choice(len(F), n, p=area / area.sum())
    u, v = rng.random(n), rng.random(n)
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    w = np.stack([1 - u - v, u, v], 1)
    root = np.einsum("ij,ijk->ik", w, P[F[t]])
    normal = unit(np.einsum("ij,ijk->ik", w, N[F[t]]))
    d = flow(name, root) + 0.13 * rng.normal(size=(n, 3))
    d = unit(d - normal * np.sum(d * normal, 1, keepdims=True))
    tint = coat(name, root, d, head_at, head_scale)
    # Paws and other thin spots carry shorter hair
    thin = 0.45 + 0.55 * smooth(0.06, 0.45, root[:, 1]) if name == "dogBody" else np.ones(n)
    length = cfg["length"] * thin * (0.65 + 0.6 * rng.random(n))
    side = unit(np.cross(normal, d))
    roll = rng.normal(0, 0.42, n)[:, None]
    side = unit(side * np.cos(roll) + normal * np.sin(roll))
    lift = 0.10 + 0.12 * rng.random(n)
    rows, seg = [], 3
    for k in range(seg + 1):
        s = k / seg
        mid = root + d * (length * s)[:, None] + normal * (length * lift * (s * 1.5 - 0.8 * s * s) + 0.0004)[:, None]
        half = side * (cfg["width"] * 0.5 * (1 - 0.8 * s ** 2) * (0.7 + 0.6 * thin))[:, None]
        rows += [mid - half, mid + half]
    V = np.stack(rows, 1).reshape(-1, 3)
    base = (np.arange(n) * (seg + 1) * 2)[:, None]
    quads = np.concatenate([base + np.array([2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1]) for k in range(seg)])
    hair = make_mesh(name + "_hair", V, quads)
    shade = np.repeat([0.55, 0.86, 1.03, 1.12], 2)  # darker towards the skin
    paint(hair, (tint[:, None, :] * shade[None, :, None]).reshape(-1, 3))
    skin = make_mesh(name + "_skin", P - N * 0.0006, F, N)
    paint(skin, np.tile([0.030, 0.015, 0.011], (len(P), 1)))
    return [hair, skin]


# ---------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type == kind
        if any(dev.use for dev in prefs.devices):
            scene.cycles.device = "GPU"
            break
    except TypeError:
        continue

with open(os.path.join(WORK, "noha_shapes.json")) as fh:
    shapes = json.load(fh)
head_at, head_scale = np.array(shapes["headAt"]), shapes["headScale"]

low, high = {}, {}
for name, cfg in PARTS.items():
    g = shapes["parts"][name]
    P, N = (np.array(g[k]).reshape(-1, 3) for k in ("position", "normal"))
    F = np.array(g["index"]).reshape(-1, 3)
    good = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-10
    F = F[good]
    N = unit(N)
    low[name] = make_mesh(name, P, F, N)
    high[name] = grow(name, cfg, P, N, F, head_at, head_scale)
    PARTS[name].update(P=P, N=N, F=F)
    print("GROWN", name, len(P), "vertices", cfg["hairs"], "hairs")


def only(objs, active):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


# One atlas for the four parts. Parts seen up close get more of it.
for name, o in low.items():
    only([o], o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=0.0, area_weight=0.3, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    m = o.data
    uv = np.empty(len(m.loops) * 2, np.float32)
    m.uv_layers[0].data.foreach_get("uv", uv)
    T = uv.reshape(-1, 3, 2)
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    flat = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2
    P, F = PARTS[name]["P"], PARTS[name]["F"]
    solid = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1).sum() / 2
    uv *= np.sqrt(solid / flat) * PARTS[name]["texels"]
    m.uv_layers[0].data.foreach_set("uv", uv)
only(low.values(), low["dogBody"])
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=5 / SIZE)
bpy.ops.object.mode_set(mode="OBJECT")

fur = bpy.data.materials.new("fur")
fur.use_nodes = True
nt = fur.node_tree
nt.nodes.clear()
attr = nt.nodes.new("ShaderNodeVertexColor")
attr.layer_name = "tint"
glow = nt.nodes.new("ShaderNodeEmission")
out = nt.nodes.new("ShaderNodeOutputMaterial")
nt.links.new(attr.outputs[0], glow.inputs[0])
nt.links.new(glow.outputs[0], out.inputs[0])
for objs in high.values():
    for o in objs:
        o.data.materials.append(fur)

target = bpy.data.materials.new("target")
target.use_nodes = True
slot = target.node_tree.nodes.new("ShaderNodeTexImage")
target.node_tree.nodes.active = slot
for o in low.values():
    o.data.materials.append(target)

bake = scene.render.bake
bake.use_selected_to_active = True
bake.margin = 10
bake.margin_type = "EXTEND"
bake.cage_extrusion = 0.012
bake.max_ray_distance = 0.03


def run(kind, samples):
    img = bpy.data.images.new(kind, SIZE, SIZE, alpha=False, float_buffer=True, is_data=True)
    slot.image = img
    scene.cycles.samples = samples
    for i, (name, o) in enumerate(low.items()):
        for other, objs in high.items():
            for h in objs:
                h.hide_render = other != name  # an ear must not print itself on the cheek
        for other in low.values():
            other.hide_render = other is not o
        only(high[name] + [o], o)
        bake.use_clear = i == 0
        bpy.ops.object.bake(type=kind)
        print("BAKED", kind, name)
    px = np.empty(SIZE * SIZE * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(SIZE, SIZE, 4)[..., :3]


color = run("EMIT", 12)
normal = run("NORMAL", 12)
scene.world = bpy.data.worlds.new("w")
scene.world.light_settings.distance = 0.05
shade = run("AO", 20).mean(axis=2, keepdims=True)
color = color * (0.45 + 0.55 * np.clip(shade * 1.25, 0, 1))


def save(name, px):
    img = bpy.data.images.new(name, SIZE, SIZE, alpha=False, is_data=True)
    img.pixels.foreach_set(np.dstack([np.clip(px, 0, 1), np.ones((SIZE, SIZE))]).astype(np.float32).ravel())
    img.filepath_raw = os.path.join(WORK, name + ".png")
    img.file_format = "PNG"
    img.save()


save("noha_color", np.where(color <= 0.0031308, 12.92 * color, 1.055 * np.maximum(color, 1e-6) ** (1 / 2.4) - 0.055))
save("noha_normal", normal)

# Vertices are split wherever the atlas has a seam.
result = {}
for name, o in low.items():
    m, cfg = o.data, PARTS[name]
    uv = np.empty(len(m.loops) * 2, np.float32)
    m.uv_layers[0].data.foreach_get("uv", uv)
    vi = np.empty(len(m.loops), np.int32)
    m.loops.foreach_get("vertex_index", vi)
    key = np.c_[vi, np.round(uv.reshape(-1, 2) * 1e5).astype(np.int64)]
    _, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = vi[first]
    result[name] = dict(position=np.round(cfg["P"][v], 6).ravel().tolist(), normal=np.round(cfg["N"][v], 5).ravel().tolist(),
                        uv=np.round(uv.reshape(-1, 2)[first], 6).ravel().tolist(), index=index.ravel().tolist())
    print("UV", name, len(cfg["P"]), "->", len(v), "vertices")
with open(os.path.join(WORK, "noha_uv.json"), "w") as fh:
    json.dump(result, fh)
print("DONE")
