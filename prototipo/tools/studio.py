"""What the scripts that photograph things in Blender share: meshes, materials, the light of a landscape, and pictures with the final colours of the game.

Coordinates are Blender's: X right, Y ahead, Z up. The camera looks ahead, and the sun of the game is ahead and to the left.
"""
import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Vector

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
SUN = Vector((-0.42, 0.81, 0.40)).normalized()


def start(samples, sun, fill, sky, sun_way=SUN):
    """An empty scene. sun, fill: strength and colour of the sun and of a soft light from the side of the player. sky: the same for the air."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    for name, way, (energy, color), angle in [("sun", sun_way, sun, 2.0), ("fill", Vector((0.35, -0.8, 0.5)).normalized(), fill, 40)]:
        light = bpy.data.lights.new(name, "SUN")
        light.energy, light.color, light.angle = energy, color, math.radians(angle)
        o = bpy.data.objects.new(name, light)
        o.rotation_euler = way.to_track_quat("Z", "Y").to_euler()
        s.collection.objects.link(o)
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*sky[1], 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = sky[0]
    s.world = world
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for device in prefs.devices:
                device.use = device.type == kind
            if any(device.use for device in prefs.devices):
                s.cycles.device = "GPU"
                break
        except TypeError:
            pass
    print("rendering on", s.cycles.device)
    s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = samples, False, 4
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.render.image_settings.file_format = "OPEN_EXR"
    s.render.image_settings.color_mode, s.render.image_settings.color_depth = "RGBA", "32"
    cam = bpy.data.cameras.new("eye")
    cam.type, cam.clip_end = "ORTHO", 200
    eye = bpy.data.objects.new("eye", cam)
    s.collection.objects.link(eye)
    s.camera = eye


def material(name, color, rough=0.9, through=0.0, thin=0.0):
    """through: light that spreads inside. thin: light that crosses it, as in a leaf."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if through:
        b.inputs["Subsurface Weight"].default_value = through
        b.inputs["Subsurface Radius"].default_value = (0.06, 0.08, 0.10)
    if thin:
        glow, mix = t.nodes.new("ShaderNodeBsdfTranslucent"), t.nodes.new("ShaderNodeMixShader")
        glow.inputs[0].default_value = (*color, 1)
        mix.inputs[0].default_value = thin
        t.links.new(b.outputs[0], mix.inputs[1])
        t.links.new(glow.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs[0])
    return m


def mesh(name, verts, faces, mat, smooth=False):
    m = bpy.data.meshes.new(name)
    v, f = np.asarray(verts, np.float32).reshape(-1, 3), np.asarray(faces, np.int32)
    m.vertices.add(len(v))
    m.vertices.foreach_set("co", v.ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f.ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, f.shape[1], dtype=np.int32))
    m.update(calc_edges=True)
    m.materials.append(mat)
    if smooth:
        m.shade_smooth()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def photo(x, wide, tall, w, h, above=False):
    """A picture of what stands at x, a little below the ground so that the foot is never cut; or, from above, of the ground around it."""
    s = bpy.context.scene
    s.camera.data.ortho_scale = max(wide, tall)
    s.camera.location = (x, 0, 50) if above else (x, -50, tall / 2 - 0.02 * tall)
    s.camera.rotation_euler = (0, 0, 0) if above else (math.pi / 2, 0, 0)
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.filepath = os.path.join(tempfile.gettempdir(), "noha-photo.exr")
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(s.render.filepath)
    image.colorspace_settings.name = "Non-Color"
    px = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(px)
    bpy.data.images.remove(image)
    os.remove(s.render.filepath)
    return px.reshape(h, w, 4)


def save(name, sheet, film=True, quality=84):
    """Writes the picture. film: with the same colours as the screen of the game, which are ACES as three.js does it; without it, the bare colours, for what the game lights itself."""
    alpha = sheet[..., 3:4]
    v = sheet[..., :3] / np.maximum(alpha, 1e-4)
    if film:
        into = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]])
        back = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
        v = v / 0.6 @ into.T
        v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)
        v = v @ back.T
    v = np.clip(v, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    v = np.where(alpha > 0.003, v, 0)
    print("LIGHT", [round(float(np.percentile(v[alpha[..., 0] > 0.6].mean(1), p)), 2) for p in (5, 50, 95)])
    h, w = sheet.shape[:2]
    out = bpy.data.images.new(name, w, h, alpha=True)
    out.colorspace_settings.name = "Non-Color"
    out.alpha_mode = "CHANNEL_PACKED"
    out.pixels.foreach_set(np.concatenate([v, alpha], -1).astype(np.float32).ravel())
    out.filepath_raw = os.path.abspath(os.path.join(ASSETS, name + ".webp"))
    out.file_format = "WEBP"
    out.save(quality=quality)
    print("wrote", out.filepath_raw)
