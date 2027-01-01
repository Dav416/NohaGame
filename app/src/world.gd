class_name World extends Node3D
## Everything around Noha and the gnome: the ground, the trees of each landscape, the obstacles, the light and what flies in the air. See prototipo/src/world.js.

const SUN := Vector3(-0.42158391511193627, 0.4015084905827965, -0.8130546934301629)
const SUN_RIGHT := Vector3(-0.8877545314489295, 0, 0.46031716445500037)
const SUN_UP := Vector3(0.1848212498896801, 0.9158553007926113, 0.3564409819300974)
const LOOP := 160.0 # the park repeats every this many metres
const HALF := 2.5 # half the width of the path
const FLAG_WIDE := 5.8
const FLAG_TOP := 4.75
const LONG := 20.0 # metres of each stretch of trees
const TREES := 130.0 # metres ahead that always have trees, whatever the stretch. They come out little by little just before
const GROUND := 175.0 # metres of ground ahead
const ROWS := 95.0 # and obstacles, which grow over the first metres

var mat: Materials
var stage: Stage
var floor: Array[MeshInstance3D] = [] ## path and soil
var squirrel: MeshInstance3D
var prey: Node3D ## what she chases: the squirrel, or a Creature. See hunt()
var rich := false
var time := 0.0
var goalpost := 0.0 ## where the record is
var groves := {} ## the trees of each landscape by their name, in stretches: [Array of MultiMeshInstance3D]

var _far := Node3D.new()
var _halo: ShaderMaterial
var _sky: ShaderMaterial
var _ground := Node3D.new()
var _small: Array[MultiMesh] = []
var _drift: MultiMeshInstance3D
var _flakes: MultiMeshInstance3D
var _rays: MultiMeshInstance3D
var _rows := {}
var _light_now := [] # the border and the light that are set
var _seen := -1
var _texel := 26 / 1280.0
var _box := Rect2()
var _blobs: Array[MeshInstance3D] = []
var _sole := Shapes.plane(1, 1, true)
var _puffs: Array[Puff] = []
var _next_puff := 0
var _leash := ArrayMesh.new()
var _leashes: Array[MeshInstance3D] = []
var _hunted := {} # the animals that have been chased, by their kind
var _flag := Node3D.new()
var _cloth: ShaderMaterial
var _sign: Banner
var _sewn: Array = [] # the last flag that was painted: [metres, picture]
var _confetti: MultiMeshInstance3D
var _party := 9.0 # seconds since it began
var _party_from := 0.0
var _bits: Array = []
var _prize := {}

class Puff:
	var node: MeshInstance3D
	var look: ShaderMaterial
	var life := 0.0
	var most := 1.0
	var size := 0.0
	var v := Vector3.ZERO

static func rnd(i: float, k := 0.0) -> float:
	var s := sin(i * 127.1 + k * 311.7) * 43758.5453
	return s - floorf(s)
## Cross-section of the park. It never changes along the run, so the ground can be recycled.
static func slope(x: float) -> float: return (-pow(-x - 8.5, 1.35) * 0.22 if x < -8.5 else 0.0) + (pow(x - 4, 1.2) * 0.075 if x > 4 else 0.0)

static func turned(x: float, y: float, z: float, size := 1.0) -> Basis: return Basis.from_euler(Vector3(x, y, z), EULER_ORDER_XYZ) * Basis.from_scale(Vector3.ONE * size)

func _init(p_stage: Stage, p_mat: Materials) -> void:
	stage = p_stage
	mat = p_mat
	# Far away: always centred on the player
	add_child(_far)
	_sky = Materials.scenery("sky", { "map": Materials.picture("sky") })
	var sky := _add(_far, Shapes.screen(), _sky)
	sky.material_override.render_priority = -10 # Godot draws it among what is see-through, before all of it
	_halo = Materials.scenery("halo", { "color": Landscapes.LOOKS.autumn.glow, "core": 0.9, "stops": Vector4(0.12, 0.4, 0.42, 0.13), "opacity": 0.8 })
	var halo := _add(_far, Shapes.plane(1, 1), _halo)
	halo.position = SUN * 3000
	halo.scale = Vector3.ONE * 2600
	for o: MeshInstance3D in [sky, halo]: o.custom_aabb = Shapes.EVERYWHERE

	# Ground, shifted in whole texture periods so it never appears to jump
	add_child(_ground)
	for part: Array in [["path", mat.path], ["soilLeft", mat.ground], ["soilRight", mat.ground]]: floor.append(_add(_ground, Shapes.get_mesh(part[0]), part[1]))
	var kerbs: Array[Transform3D] = []
	for i in 340:
		var k := i >> 1
		var r := k % 20
		kerbs.append(Transform3D(turned(0, 0.05 * (rnd(r, 3 + i % 2) - 0.5), 0), Vector3((1 if i % 2 else -1) * (HALF + 0.07), 0.03 + 0.02 * (rnd(r, i % 2) - 0.5), 12 - k)))
	_many(_ground, Shapes.get_mesh("curb"), mat.curb, kerbs)
	_plant()
	_roadside()
	for m: ShaderMaterial in [mat.path, mat.ground, mat.tiles, mat.curb, mat.lamp, mat.glow]: m.render_priority = 3
	_light()
	_pennant()
	_papers()
	for i in 90:
		var p := Puff.new()
		p.look = Materials.scenery("sprite", { "color": Landscapes.LOOKS.autumn.dust, "core": 0.5, "stops": Vector4(0.5, 0.999, 0.2, 0), "opacity": 0.0 })
		p.node = _add(self, Shapes.plane(1, 1), p.look, Stage.ACTORS)
		p.node.visible = false
		_puffs.append(p)
	squirrel = _solid(self, "squirrel", mat.fur)
	squirrel.scale = Vector3.ONE * 1.7
	squirrel.visible = false
	prey = squirrel
	_hunted.squirrel = squirrel
	for look: Array in [[mat.leash, Stage.ACTORS], [mat.depth_both, Stage.CASTERS]]:
		_leashes.append(_add(self, _leash, look[0], look[1]))
		_leashes[-1].custom_aabb = Shapes.EVERYWHERE

## Changes what she chases. Each animal is made the first time it is chosen.
func hunt(kind: String) -> void:
	if not _hunted.has(kind):
		_hunted[kind] = Creature.new(kind, _solid, mat.animal)
		_hunted[kind].visible = false
		add_child(_hunted[kind])
	if prey == _hunted[kind]: return
	prey.visible = false
	prey = _hunted[kind]
func show_leash(on: bool) -> void: for o in _leashes: o.visible = on

func _add(parent: Node3D, mesh: Mesh, material: Material, layer := Stage.SCENERY) -> MeshInstance3D:
	var o := MeshInstance3D.new()
	o.mesh = mesh
	o.material_override = material
	o.layers = layer
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(o)
	return o

## Something of the first plane that casts a shadow. The sun sees the back of what is closed, and both sides of the rest.
func _solid(parent: Node3D, mesh: String, material: ShaderMaterial, casts := true) -> MeshInstance3D:
	var o := _add(parent, Shapes.get_mesh(mesh), material, Stage.ACTORS)
	o.set_meta("full", material)
	if casts: _add(o, o.mesh, mat.depth_leaves if material == mat.tree_leaves else mat.depth_both if material in [mat.prop, mat.bin] else mat.depth, Stage.CASTERS)
	return o

func _many(parent: Node3D, mesh: Mesh, material: Material, places: Array[Transform3D], wears: Array[Color] = [], layer := Stage.SCENERY) -> MultiMeshInstance3D:
	var m := MultiMesh.new()
	m.transform_format = MultiMesh.TRANSFORM_3D
	m.use_custom_data = not wears.is_empty()
	m.mesh = mesh
	m.instance_count = places.size()
	for i in places.size():
		m.set_instance_transform(i, places[i])
		if wears: m.set_instance_custom_data(i, wears[i])
	var o := MultiMeshInstance3D.new()
	o.multimesh = m
	o.material_override = material
	o.layers = layer
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	o.custom_aabb = Shapes.EVERYWHERE
	parent.add_child(o)
	return o

## Trees of one landscape for the whole loop. Nothing here is worked out again during the run: stretches only move ahead once left behind.
## base: a number of its own, so that each landscape falls differently. rows: from the path outwards, as [metres from the middle, how much they vary, how many along the loop on the left, and on the right].
## small: how many bushes on each side. low: share of them of the first kind. least, vary: the smallest tree and how much they vary. dark: the most a tree can be darker than another. slim: size of those on the left, which are then all of the narrowest kind, to see what is behind.
func _grove(material: ShaderMaterial, wide: float, base: int, rows: Array, small: int, low: float, least: float, vary: float, dark: float, slim := 0.0) -> Array:
	var count := int(LOOP / LONG)
	var places := []
	var wears := []
	for k in count:
		places.append([] as Array[Transform3D])
		wears.append([] as Array[Color])
	var add := func(id: int, x: float, z: float, kind: int, size: float) -> void:
		z = fmod(z, LOOP)
		var k := int(z / LONG) % count
		places[k].append(Transform3D(Basis.from_scale(Vector3.ONE * size), Vector3(x, slope(x) - 0.03, -z)))
		wears[k].append(Color(kind, 1 if rnd(id, 50) < 0.5 else 0, dark * rnd(id, 55)))
	for row in rows.size():
		for s: int in [-1, 1]:
			var n: int = rows[row][2 if s < 0 else 3]
			for k in n:
				var id := base + row * 100 + k * 2 + (1 if s > 0 else 0)
				add.call(id, s * (rows[row][0] + rows[row][1] * rnd(id, 51)), ((k + 0.8 * rnd(id, 52) + (0.5 if s > 0 else 0.0)) * LOOP) / n, 2 if slim and s < 0 else floori(rnd(id, 53) * 3), (least + vary * rnd(id, 54)) * (slim if slim and s < 0 else 1.0))
	for s: int in [-1, 1]:
		for k in small:
			var id := base + 600 + k * 2 + (1 if s > 0 else 0)
			add.call(id, s * (3.7 + 2.2 * rnd(id, 51)), ((k + 0.9 * rnd(id, 52)) * LOOP) / small, 3 if rnd(id, 53) < low else 4, 0.55 + 0.5 * rnd(id, 54))
	var shape := Shapes.plane(wide / 102.4, 10, false, 5)
	var stretches := []
	for k in count:
		var o := _many(self, shape, material, places[k], wears[k])
		o.custom_aabb = AABB(Vector3(-24, -10, -(k + 1) * LONG - 4), Vector3(48, 26, LONG + 8))
		stretches.append(o)
	return stretches

## Two houses on the right and one on the left in each stretch, with pines behind them and flowers in front.
func _village() -> Array:
	var green := _grove(mat.trees.hedges, 512, 2100, [[14.0, 3.0, 5, 12]], 20, 0.75, 0.66, 0.30, 0.1)
	var shape := _house()
	var stretches := []
	for k in green.size():
		var places: Array[Transform3D] = []
		var wears: Array[Color] = []
		for i in 3:
			var id := 2900 + k * 3 + i
			if i == 2 and k % 3 == 2: continue # a gap, for the valley
			var s := -1.0 if i == 2 else 1.0
			var size := 0.92 + 0.22 * rnd(id, 51)
			var z := -(9.2 + 10.0 * (i % 2) + 1.2 * (rnd(id, 52) - 0.5)) if i < 2 else -(12.0 + 5.0 * rnd(id, 52))
			places.append(Transform3D(Basis.from_scale(Vector3(s * size, size, size)), Vector3(s * (6.3 + 0.9 * rnd(id, 53)), slope(6.3) - 0.05 if s > 0 else 0.0, -k * LONG + z + 8)))
			wears.append(Color())
		var both := Node3D.new()
		add_child(both)
		var o := _many(both, shape, mat.trees.village, places, wears)
		o.custom_aabb = AABB(Vector3(-16, -4, -(k + 1) * LONG - 4), Vector3(32, 14, LONG + 14))
		remove_child(green[k])
		both.add_child(green[k])
		stretches.append(both)
	return stretches

## A house 8 m long, with its front to -X and its gable to the player, folded out of village.webp.
func _house() -> ArrayMesh:
	var v := PackedVector3Array()
	var uv := PackedVector2Array()
	var gable := func(x: float, y: float) -> Vector2: return Vector2(0.375 * clampf(x / 4.8, 0.003, 0.997), 1 - (y + 0.128) / 6.4)
	var front := func(z: float, y: float) -> Vector2: return Vector2(0.375 + 0.625 * clampf(1 + z / 8, 0.003, 0.997), 0.5 * clampf(1 - (y + 0.064) / 3.2, 0.004, 0.99))
	var tiles := func(z: float, up: float) -> Vector2: return Vector2(0.375 + 0.625 * lerpf(0.004, 0.996, z), lerpf(0.985, 0.51, up))
	var quad := func(p: Array, t: Array) -> void:
		for i: int in [0, 1, 2, 0, 2, 3]:
			v.append(p[i])
			uv.append(t[i])
	var foot := -2.0 # under the ground, which is not flat
	quad.call([Vector3(0, 0, 0), Vector3(4.8, 0, 0), Vector3(4.8, 3.2, 0), Vector3(0, 3.2, 0)], [gable.call(0, 0), gable.call(4.8, 0), gable.call(4.8, 3.2), gable.call(0, 3.2)])
	quad.call([Vector3(0, 3.2, 0), Vector3(4.8, 3.2, 0), Vector3(2.4, 5.6, 0), Vector3(2.4, 5.6, 0)], [gable.call(0, 3.2), gable.call(4.8, 3.2), gable.call(2.4, 5.6), gable.call(2.4, 5.6)])
	quad.call([Vector3(0, foot, 0), Vector3(4.8, foot, 0), Vector3(4.8, 0, 0), Vector3(0, 0, 0)], [gable.call(0, 0.7), gable.call(4.8, 0.7), gable.call(4.8, 0), gable.call(0, 0)])
	quad.call([Vector3(0, 0, -8), Vector3(0, 0, 0), Vector3(0, 3.2, 0), Vector3(0, 3.2, -8)], [front.call(-8, 0), front.call(0, 0), front.call(0, 3.2), front.call(-8, 3.2)])
	quad.call([Vector3(0, foot, -8), Vector3(0, foot, 0), Vector3(0, 0, 0), Vector3(0, 0, -8)], [front.call(-8, 0.5), front.call(0, 0.5), front.call(0, 0), front.call(-8, 0)])
	for s: float in [-1.0, 1.0]: # both sides of the roof, and its edge
		var low := Vector3(2.4 + s * 2.8, 2.8, 0.35)
		var top := Vector3(2.4, 5.6, 0.35)
		var far := Vector3(0, 0, -8.7)
		quad.call([low + far, low, top, top + far], [tiles.call(0, 0), tiles.call(1, 0), tiles.call(1, 1), tiles.call(0, 1)])
		var thick := Vector3(0, -0.17, 0)
		quad.call([low + thick, top + thick, top, low], [tiles.call(0, 0.0), tiles.call(0.5, 0.0), tiles.call(0.5, 0.05), tiles.call(0, 0.05)])
		quad.call([low + far + thick, low + thick, low, low + far], [tiles.call(0, 0), tiles.call(1, 0), tiles.call(1, 0.05), tiles.call(0, 0.05)])
	var a := Vector3(2.75, 4.7, -1.9) # chimney
	for f: Array in [[Vector3(0.75, 0, 0), 0.75], [Vector3(0, 0, -0.75), 0.75]]:
		var up := Vector3(0, 1.75, 0)
		quad.call([a, a + f[0], a + f[0] + up, a + up], [gable.call(0.2, 2.6), gable.call(0.95, 2.6), gable.call(0.95, 4.35), gable.call(0.2, 4.35)])
	quad.call([a + Vector3(-0.08, 1.75, 0.08), a + Vector3(0.83, 1.75, 0.08), a + Vector3(0.83, 1.93, 0.08), a + Vector3(-0.08, 1.93, 0.08)], [tiles.call(0.2, 0), tiles.call(0.3, 0), tiles.call(0.3, 0.05), tiles.call(0.2, 0.05)])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = v
	arrays[Mesh.ARRAY_TEX_UV] = uv
	var made := ArrayMesh.new()
	made.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return made

## The trees of every landscape. All stand on the same metres, one after the other.
func _plant() -> void:
	# On the left they leave gaps for the valley and the city
	var grow := {
		"autumn": func() -> Array: return _grove(mat.trees.autumn, 600, 300, [[5.6, 1.6, 9, 14], [9.8, 3.2, 9, 16], [14.0, 4.0, 0, 16]], 22, 0.55, 0.74, 0.34, 0.16),
		"pines": func() -> Array: return _grove(mat.trees.pines, 512, 900, [[5.4, 1.6, 17, 17], [8.2, 2.4, 20, 20], [12.4, 3.4, 20, 20]], 26, 0.6, 0.72, 0.42, 0),
		# The green pines stand where the trees of autumn do: they share the shade on the ground and the gaps, which let the lake be seen
		"spring": func() -> Array: return _grove(mat.trees.spring, 512, 300, [[5.6, 1.6, 9, 14], [9.8, 3.2, 0, 16], [14.0, 4.0, 0, 16]], 34, 0.72, 0.74, 0.34, 0.12, 0.72),
		"rocks": func() -> Array: return _grove(mat.trees.rocks, 512, 1500, [[6.0, 1.4, 5, 10], [9.8, 3.2, 0, 13], [14.0, 4.0, 0, 13]], 34, 0.70, 0.68, 0.42, 0.12, 0.62),
	}
	grow["village"] = _village
	for name in Landscapes.ROUTE:
		var kind: String = Landscapes.LOOKS[name].trees
		if not groves.has(kind): groves[kind] = grow[kind].call()
	var still := func(n: int) -> Array[Transform3D]:
		var out: Array[Transform3D] = []
		for i in n: out.append(Transform3D.IDENTITY)
		return out
	var each: Array[Color] = []
	var value := func(i: int) -> float: # snow in the air
		var s := sin((i + 1) * 91.7) * 43758.5453
		return s - floorf(s)
	for i in 170: each.append(Color(value.call(i * 4), value.call(i * 4 + 1), value.call(i * 4 + 2), value.call(i * 4 + 3)))
	_flakes = _many(self, Shapes.plane(1, 1), Materials.scenery("flakes", {}), still.call(170), each)
	var beams: Array[Color] = []
	for i in 9:
		var s := func(k: int) -> float:
			var v := sin((i + 1) * 57.3 + k * 19.1) * 43758.5453
			return v - floorf(v)
		beams.append(Color(-6.5 + 9 * s.call(1), ((i + 0.6 * s.call(2)) / 9) * 72, 0.8 + 1.5 * s.call(3), s.call(4)))
	_rays = _many(self, Shapes.plane(1, 1), Materials.scenery("rays", {}), still.call(9), beams)

static func _hsl(h: float, s: float, l: float) -> Color:
	var a := s * minf(l, 1 - l)
	var f := func(n: float) -> float:
		var k := fposmod(n + h * 12, 12)
		return l - a * maxf(-1, minf(minf(k - 3, 9 - k), 1))
	return Color(f.call(0.0), f.call(8.0), f.call(4.0))

## Lamps, fallen leaves and drifting leaves: near things passing by are what make speed visible.
func _roadside() -> void:
	var posts: Array[Transform3D] = []
	for i in 18: posts.append(Transform3D(Basis.IDENTITY, Vector3(3.05 if i % 2 else -3.05, 0, 10 - (i >> 1) * 20 - (10 if i % 2 else 0))))
	_many(_ground, Shapes.get_mesh("post"), mat.lamp, posts)
	_many(_ground, Shapes.get_mesh("globe"), mat.glow, posts)
	# These repeat every 20 m, like the ground they lie on. The loose ones lie on the ground of the trees, not quite flat: they give it depth
	var litter: Array[Transform3D] = []
	var loose: Array[Transform3D] = []
	var litter_wears: Array[Color] = []
	var loose_wears: Array[Color] = []
	for i in 1260:
		var k := i % 180
		var tile := i / 180
		var side := -1 if rnd(k, 12) < 0.5 else 1
		litter.append(Transform3D(turned(0.25 * (rnd(k, 15) - 0.5), rnd(k, 16) * 6.28, 0.25 * (rnd(k, 17) - 0.5), 0.6 + 0.8 * rnd(k, 18)), Vector3(side * (2.42 - 2.3 * pow(rnd(k, 13), 2.2)), 0.022 + 0.012 * rnd(k, 14), 12 - tile * 20 - rnd(k, 11) * 20)))
		litter_wears.append(_hsl(0.045 + 0.075 * rnd(k, 19), 0.75, 0.42 + 0.2 * rnd(k, 20)))
		var far := side * (2.75 + 5 * pow(rnd(k, 21), 1.3))
		loose.append(Transform3D(turned(1.1 * (rnd(k, 24) - 0.5), rnd(k, 25) * 6.28, 1.1 * (rnd(k, 26) - 0.5), 0.9 + 0.7 * rnd(k, 27)), Vector3(far, slope(far) + 0.015 + 0.03 * rnd(k, 22), 12 - tile * 20 - rnd(k, 23) * 20)))
		loose_wears.append(_hsl(0.02 + 0.10 * rnd(k, 28), 0.85, 0.40 + 0.2 * rnd(k, 29)))
	var flat := Shapes.plane(0.17, 0.17, true)
	_small = [_many(_ground, flat, mat.drift, litter, litter_wears).multimesh, _many(_ground, flat, mat.drift, loose, loose_wears).multimesh]
	var air: Array[Transform3D] = []
	var air_wears: Array[Color] = []
	for i in 70:
		air.append(Transform3D.IDENTITY)
		air_wears.append(_hsl(0.05 + 0.09 * rnd(i, 31), 0.8, 0.5))
	_drift = _many(self, Shapes.plane(0.15, 0.15), mat.drift, air, air_wears)

func _blow(z: float, t: float) -> void:
	if not _drift.visible: return
	const S := 44.0
	for i in 70:
		var y := 5.5 - fmod(rnd(i, 32) * 5.5 + t * (0.5 + 0.5 * rnd(i, 33)), 5.5)
		var w := -fmod(rnd(i, 34) * S + t * 1.5, S)
		_drift.multimesh.set_instance_transform(i, Transform3D(turned(t * (1 + rnd(i, 36) * 2) + i, t * 1.4 + i, 0), Vector3((rnd(i, 35) - 0.5) * 15 + sin(t * 1.3 + i) * 0.5, y, w - floorf((w - z - 4) / S + 1) * S)))

## The light and the air of the landscape at that metre. Nothing is built or prepared here: only numbers change.
func _weather(dist: float) -> void:
	var b := Landscapes.border(dist)
	var here: Dictionary = Landscapes.LOOKS[b.here]
	var there: Dictionary = Landscapes.LOOKS[b.there]
	# The ground before the border, after it, or both: the last ones are out of sight behind the player or too far ahead
	var seen := 0 if dist < b.at - GROUND or here.soil == there.soil else 1 if dist > b.at + 20 else 2
	if seen != _seen:
		_seen = seen
		mat.ground.set_shader_parameter("seen", seen)
	if _light_now == [b.at, b.light]: return
	if not _light_now or _light_now[0] != b.at: _pair(b, here, there)
	_light_now = [b.at, b.light]
	RenderingServer.global_shader_parameter_set("border", Vector4(b.at, b.light, here.snow, there.snow))
	for key: String in ["sun", "bounce", "ground", "sky"]: RenderingServer.global_shader_parameter_set(key + "_light", here[key].lerp(there[key], b.light))
	RenderingServer.global_shader_parameter_set("dim", here.get("dim", Vector3.ONE).lerp(there.get("dim", Vector3.ONE), b.light))
	RenderingServer.global_shader_parameter_set("lamps", lerpf(here.get("lamps", 0.0), there.get("lamps", 0.0), b.light))
	RenderingServer.global_shader_parameter_set("fog_air", here.fog.lerp(there.fog, b.light))
	_halo.set_shader_parameter("color", here.glow.lerp(there.glow, b.light))
	for d in _puffs: d.look.set_shader_parameter("color", here.dust.lerp(there.dust, b.light))
	for name: String in mat.trees: mat.trees[name].set_shader_parameter("tint", mat.tint(name, b.here).lerp(mat.tint(name, b.there), b.light))
	var white: float = lerpf(here.snow, there.snow, b.light)
	_flakes.visible = white > 0
	_rays.visible = white > 0
	if white > 0:
		var p := Landscapes.piece("snow", dist)
		for o in [_flakes, _rays]: o.material_override.set_shader_parameter("piece", Vector4(p.from, p.to, p.light, 0))
	_sky.set_shader_parameter("veil", 0.0 if here.snow + there.snow > 0 else 0.97 * smoothstep(0, 0.4, b.light) * (1 - smoothstep(0.6, 1, b.light))) # the snow brings its own
	_drift.visible = lerpf(_bare(here), _bare(there), b.light) < 1

## 1 where no leaf flies.
static func _bare(look: Dictionary) -> float: return 1.0 if look.snow > 0 or look.shade == "none" else 0.0

## Another border is the nearest one: which pictures and shades are before and after it.
func _pair(b: Dictionary, here: Dictionary, there: Dictionary) -> void:
	RenderingServer.global_shader_parameter_set("cast", Vector4(float(here.shade == "pines"), float(there.shade == "pines"), float(here.shade == "none"), float(there.shade == "none")))
	RenderingServer.global_shader_parameter_set("fresh", Vector2(here.fresh, there.fresh))
	for side: Array in [["here", here], ["there", there]]:
		var look: Dictionary = side[1]
		_sky.set_shader_parameter(side[0], mat.far[look.land])
		_sky.set_shader_parameter(side[0] + "_sky", look.heaven)
		if look.has("air"):
			var air: Array = look.air
			_sky.set_shader_parameter(side[0] + "_air", Projection(_column(air[0]), _column(air[1]), _column(air[2]), _column(air[3])))
		mat.ground.set_shader_parameter(side[0], mat.soils[look.soil])
		mat.ground.set_shader_parameter(side[0] + "_worn", look.worn)
	mat.ground.set_shader_parameter("drop", Vector2(here.get("drop", 0.0), there.get("drop", 0.0)))

static func _column(c: Color) -> Vector4: return Vector4(c.r, c.g, c.b, c.a)

func _light() -> void:
	# The sun only has to look at the path, where everything that moves is: seen from it, that is this box around the point it aims at
	var from := Vector2.ZERO
	var to := Vector2.ZERO
	for x: float in [-2.9, 2.9]:
		for y: float in [0, 4.6]:
			for z: float in [8, -30]:
				var at := Vector2(Vector3(x, y, z).dot(SUN_RIGHT), Vector3(x, y, z).dot(SUN_UP))
				from = from.min(at)
				to = to.max(at)
	_box = Rect2(from, to - from)
	stage.sun_eye.basis = Basis(SUN_RIGHT, SUN_UP, SUN)
	stage.sun_eye.near = 1
	stage.sun_eye.far = 70
	for size: Vector3 in [Vector3(0.95, 1, 1.9), Vector3(0.85, 1, 0.85)]:
		var b := _add(self, _sole, Materials.scenery("blob", {}))
		b.scale = size
		_blobs.append(b)

func puff(x: float, y: float, z: float, size := 0.35, power := 1.0) -> void:
	var p := _puffs[_next_puff % _puffs.size()]
	_next_puff += 1
	p.most = 0.55 + 0.35 * randf()
	p.life = p.most
	p.size = size
	p.node.position = Vector3(x, y, z)
	p.v = Vector3(randf() - 0.5, 0.3 + randf() * 0.8, 0.3 + randf()) * power
	p.node.visible = true
	p.look.set_shader_parameter("turn", randf() * 6)
func burst(x: float, y: float, z: float) -> void:
	for i in 16: puff(x + (randf() - 0.5) * 0.7, y + randf() * 0.6, z, 0.55, 2.2)

func draw_leash(a: Vector3, b: Vector3, sag: float, t: float) -> void:
	const N := 20
	const AROUND: Array[Vector2] = [Vector2(1, 0), Vector2(0, 1), Vector2(-1, 0), Vector2(0, -1)]
	var d := b - a
	var l := Vector2(d.x, d.z).length()
	if l == 0: l = 1
	var side := Vector3(-d.z / l, 0, d.x / l) * 0.012
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var index := PackedInt32Array()
	for i in N:
		var u := i / (N - 1.0)
		var hump := 4 * u * (1 - u)
		var over := maxf(0, 1 - absf(u - 0.8) / 0.2) * 0.045 # rides over her hips
		var at := Vector3(a.x + d.x * u + sin(t * 38 + u * 9) * 0.006 * hump, a.y + d.y * u - sag * hump + over, a.z + d.z * u)
		for k in AROUND:
			v.append(at + side * k.x + Vector3(0, k.y * 0.006, 0))
			n.append(Vector3.ZERO)
	for i in N - 1:
		for k in 4:
			var p := i * 4 + k
			var q := i * 4 + (k + 1) % 4
			for f: Array in [[p, q, p + 4], [q, q + 4, p + 4]]:
				var up := (v[f[1]] - v[f[0]]).cross(v[f[2]] - v[f[0]])
				for j: int in f: n[j] += up
				index.append_array([f[0], f[2], f[1]])
	for i in n.size(): n[i] = n[i].normalized()
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = v
	arrays[Mesh.ARRAY_NORMAL] = n
	arrays[Mesh.ARRAY_INDEX] = index
	_leash.clear_surfaces()
	_leash.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)

func _make_row(row: Rules.Row) -> Node3D:
	var g := Node3D.new()
	if row.type in Rules.DANGER_TYPES: _make_danger(g, row)
	elif row.look == "log":
		_solid(g, "log", mat.prop)
		_foot(g, 5.7, 1.1)
	elif row.look == "pile": # logs side by side for as long as the jump has to be
		var n := maxi(3, floori((row.depth * 2) / 0.62 + 0.5))
		for i in n:
			var o := _solid(g, "log", mat.prop)
			o.position = Vector3(0.12 * (rnd(i, row.id) - 0.5), 0, (i / (n - 1.0) - 0.5) * 2 * row.depth)
			o.rotation.y = PI if i % 2 else 0.0
		_foot(g, 5.7, row.depth * 2 + 1.1)
	elif row.look == "bone":
		_bone(g).position.x = Rules.LANES[row.lanes[0]]
	elif row.look == "branch": # a tree of the park with an arm of its own; the shade below tells where to duck
		_solid(g, "branchTree", mat.bark)
		_solid(g, "branchTreeLeaves", mat.tree_leaves)
		_solid(g, "branch", mat.prop)
		_foot(g, 5.6, 1.5, mat.below)
	else:
		for lane: int in row.lanes:
			var o := Node3D.new()
			o.position.x = Rules.LANES[lane]
			g.add_child(o)
			if row.look == "bench":
				_solid(o, "bench", mat.prop)
				_foot(o, 2, 1.1)
			elif row.look == "rock":
				_solid(o, "rock", mat.stone)
				o.rotation.y = rnd(row.id, lane) * 6
			elif row.look == "bin": _solid(o, "bin", mat.bin).scale = Vector3.ONE * 1.12
			else:
				_solid(o, "sapling", mat.bark)
				_solid(o, "saplingLeaves", mat.tree_leaves)
				o.rotation.y = rnd(row.id, lane) * 6
	g.position.z = -row.z
	add_child(g)
	_finish(g)
	return g

## A tree beside the path that falls over some lanes, something slippery on them, or an animal.
func _make_danger(g: Node3D, row: Rules.Row) -> void:
	if row.type == "cross":
		g.add_child(Creature.new(row.look, _solid, mat.animal))
		_foot(g, 0.95, 0.75, mat.below)
	elif row.type == "slip":
		var from: float = Rules.LANES[row.lanes.min()] - 0.88
		var to: float = Rules.LANES[row.lanes.max()] + 0.88
		var ice := row.look == "ice"
		var size := Vector2(minf(to, HALF) - maxf(from, -HALF), row.depth * 2 + (0.5 if ice else 1.6))
		var o := _add(g, _sole, Materials.scenery("slick", { "grains": Materials.grains(), "size": size, "ice": 1.0 if ice else 0.0, "which": rnd(row.id, 3) * 9, "heaven": Vector3(0.24, 0.52, 0.86) if ice else Vector3(0.36, 0.60, 0.98) })) # with the scenery: with every pixel of the screen, as what he looks at, it was the dearest thing of the game just as he jumped it
		o.scale = Vector3(size.x, 1, size.y)
		o.position = Vector3((maxf(from, -HALF) + minf(to, HALF)) / 2, 0.02, 0)
	elif row.type == "roll" or row.look == "boulder":
		for lane: int in row.lanes:
			var o := Node3D.new()
			g.add_child(o)
			if row.type == "roll": _solid(o, "barrel", mat.animal).scale = Vector3.ONE * 0.92 # a jump goes over it
			else: _solid(o, "rock", mat.stone).position.y = -0.58 # it turns around its middle
			_foot(g, 1.5, 1.2, mat.below)
	elif row.type == "drop":
		var post := Node3D.new()
		post.position = Vector3(row.dir * 3.05, 0.1, 0)
		post.scale = Vector3(1.7, 1.62, 1.7) # lying there it goes from kerb to kerb
		_solid(post, "post", mat.lamp)
		_add(post, Shapes.get_mesh("globe"), mat.glow, Stage.ACTORS)
		g.add_child(post)
		_foot(g, 1, 0.9, mat.below)
	else:
		var tree := Node3D.new()
		tree.position = Vector3(row.dir * 3.55, 0, 0)
		tree.scale = Vector3(1.25, 0.76 if row.lanes.size() == 1 else 1.12, 1.15) # wide: lying there it is taller than he is, and nobody tries to jump it
		_solid(tree, "sapling", mat.bark)
		_solid(tree, "fallLeaves", mat.tree_leaves)
		g.add_child(tree)
		_foot(g, 1, 1.9, mat.below)

## Where a danger is by now.
func _move_danger(g: Node3D, row: Rules.Row, dist: float, dt: float) -> void:
	if row.type == "slip": return
	var k := row.come(dist)
	var shade: Node3D = g.get_child(1)
	if row.type == "cross":
		var animal: Creature = g.get_child(0)
		animal.update(dt, time, row.dir, Rules.LANES[row.lanes[0]], k, row.hit)
		shade.position.x = animal.position.x
		return
	if row.type == "roll": # it comes faster than he goes, and is where the rules say when they meet
		var far := (row.z - maxf(dist, row.from)) * 0.35
		for i in row.lanes.size():
			var o: Node3D = g.get_child(i * 2)
			o.position = Vector3(Rules.LANES[row.lanes[i]], 0.415 + 0.05 * absf(sin(far * 1.9 + i)), -far - i * 0.25)
			o.rotation.x = -far / 0.41 + i * 1.7
			var under: Node3D = g.get_child(i * 2 + 1)
			under.position = Vector3(o.position.x, 0.03, o.position.z)
		return
	if row.look == "boulder": # they come down the slope in leaps, and stay
		for i in row.lanes.size():
			var left := 1 - clampf(k * 1.12 - 0.12 * i, 0, 1)
			var o: Node3D = g.get_child(i * 2)
			o.position = Vector3(Rules.LANES[row.lanes[i]] + row.dir * 7.5 * left, 0.80 + 2.6 * left * absf(cos((1 - left) * PI * 2.5)), 0)
			o.rotation = Vector3(0, i * 2.0 + row.id, row.dir * 7.0 * left)
			o.scale = Vector3(1.22, 1.38, 1.5)
			o.visible = k > 0
			var under: Node3D = g.get_child(i * 2 + 1)
			under.position = Vector3(o.position.x, 0.03, 0)
			under.visible = k > 0
		return
	if row.type == "drop":
		g.get_child(0).position.x = row.dir * lerpf(3.05, 2.62, smoothstep(0.35, 1, k)) # its foot gives way too
		for o: Node3D in g.get_child(0).find_children("", "MeshInstance3D", false, false).slice(1): o.visible = k < 1 # the glass breaks, and goes out once
	# It creaks and leans a little, and then goes faster and faster. The dark grows on the lanes it is going to close
	var fall := maxf(0, (k - 0.35) / 0.65)
	var after := (dist - row.set_at) * 0.35
	var bounce := 0.07 * absf(sin(after * 2.4)) * exp(-after) if k >= 1 else 0.0
	g.get_child(0).rotation.z = row.dir * (0.10 * smoothstep(0.0, 0.35, k) + 1.40 * pow(fall, 2.3) - bounce) + (0.012 * sin(time * 38) if k > 0 and k < 0.5 else 0.0)
	var inner: float = Rules.LANES[row.lanes.min() if row.dir > 0 else row.lanes.max()] - row.dir * 0.8
	var wide := absf(row.dir * 2.6 - inner)
	shade.scale.x = maxf(0.01, wide * smoothstep(0.0, 0.7, k))
	shade.position.x = row.dir * (2.6 - shade.scale.x / 2)

## Soft dark on the ground under an obstacle, `wide` by `deep` metres.
func _foot(parent: Node3D, wide: float, deep: float, material := mat.foot) -> void:
	var o := _add(parent, _sole, material, Stage.ACTORS)
	o.scale = Vector3(wide, 1, deep)
	o.position.y = 0.015

## Reflections on the obstacles are only for the high level: they are drawn at full resolution.
func _finish(o: Node) -> void:
	if o.has_meta("full"): o.material_override = o.get_meta("full") if rich else mat.matte(o.get_meta("full"))
	for c in o.get_children(): _finish(c)

## The prize: the bone of the marker, solid, swinging in the air with a golden glow behind.
func _bone(parent: Node3D) -> Node3D:
	if not _prize: _prize = {
		"dark": Materials.scenery("line", { "color": Materials.linear("#2b1d14"), "behind": 6000.0 }), "cream": Materials.scenery("line", { "color": Materials.linear("#fff6e6"), "behind": 12000.0 }),
		"glow": Materials.scenery("sprite", { "color": Vector3(1, 0.42, 0.03), "core": 0.8, "stops": Vector4(0.35, 0.999, 0.35, 0), "opacity": 0.95 }) }
	var g := Node3D.new()
	var turn := Node3D.new()
	var halo := _add(g, Shapes.plane(1, 1), _prize.glow, Stage.ACTORS)
	halo.scale = Vector3.ONE * 2.4
	halo.position.z = -0.55
	g.add_child(turn)
	_solid(turn, "bone", mat.ivory)
	_solid(turn, "boneEdge", _prize.dark, false)
	_solid(turn, "boneRim", _prize.cream, false)
	turn.rotation.z = 0.35
	turn.scale = Vector3.ONE * 0.92
	g.position.y = 1.2
	g.scale = Vector3.ONE * 1.35
	parent.add_child(g)
	return g

## The flag of the record: a red and gold banner hung over the path, with Noha's coin in the middle.
func _pennant() -> void:
	var gold := Materials.scenery("plain", { "color": Vector3(0.85, 0.46, 0.08) })
	var wood := Materials.scenery("plain", { "color": Vector3(0.3, 0.13, 0.05) })
	for s: int in [-1, 1]:
		_add(_flag, Shapes.get_mesh("pole"), wood, Stage.ACTORS).position.x = s * (FLAG_WIDE / 2 + 0.1)
		_add(_flag, Shapes.get_mesh("ball"), gold, Stage.ACTORS).position = Vector3(s * (FLAG_WIDE / 2 + 0.1), FLAG_TOP + 0.25, 0)
	_sign = Banner.new()
	add_child(_sign)
	_cloth = Materials.scenery("cloth", {})
	_sign.painted.connect(func(picture: Texture2D, metres: int) -> void:
		_sewn = [metres, picture]
		if goalpost == metres: _cloth.set_shader_parameter("map", picture))
	_add(_flag, Shapes.get_mesh("cloth"), _cloth, Stage.ACTORS)
	_add(_flag, Shapes.get_mesh("beam"), gold, Stage.ACTORS).position.y = FLAG_TOP
	_add(_flag, Shapes.plane(HALF * 2, 0.36, true), Materials.scenery("plain", { "color": Vector3(0.75, 0.02, 0.02) }), Stage.ACTORS).position.y = 0.025
	_flag.visible = false
	add_child(_flag)

## Where the record is, in metres. 0 takes the flag away.
func mark(metres: int) -> void:
	goalpost = metres
	_flag.position = Vector3(0, 0, -metres)
	_flag.visible = false
	if _sewn and _sewn[0] == metres: _cloth.set_shader_parameter("map", _sewn[1])
	elif metres: _sign.paint(metres)
## Paints the flag of the next run while there is time, for it takes several frames. The one of this run stays as it is.
func sew(metres: int) -> void:
	if metres: await _sign.paint(metres)
func _wave(dist: float, t: float) -> void:
	var ahead := goalpost - dist
	_flag.visible = goalpost > 0 and ahead > -5 and ahead < 125
	if _flag.visible: _cloth.set_shader_parameter("at", t)

## Bits of paper for a new record. They are thrown forward, so they rain around someone who runs.
func _papers() -> void:
	var places: Array[Transform3D] = []
	var wears: Array[Color] = []
	for i in 160:
		places.append(Transform3D.IDENTITY)
		wears.append(Color(["#ffc933", "#e8263a", "#fff6e6", "#f0701c", "#ffe27a"][i % 5]).srgb_to_linear())
	_confetti = _many(self, Shapes.plane(0.13, 0.085), Materials.scenery("paper", { "dyed": true }), places, wears, Stage.ACTORS)
	_confetti.visible = false
## from: at how many metres.
func celebrate(speed: float, from: float) -> void:
	_party = 0
	_party_from = -from
	_bits.clear()
	for i in 160: _bits.append({ "x": (randf() - 0.5) * FLAG_WIDE, "y": 2.6 + randf() * 2, "vx": (randf() - 0.5) * 5, "vy": 1 + randf() * 3.5, "vz": speed * (0.75 + randf() * 0.75), "spin": 4 + randf() * 9 })
func _rain(dt: float) -> void:
	_confetti.visible = _party < 3.2
	if not _confetti.visible: return
	_party += dt
	var t := _party
	var k := 1 - exp(-2 * t)
	for i in _bits.size():
		var b: Dictionary = _bits[i]
		var y: float = b.y + (b.vy * k) / 2 - 1.5 * maxf(0, t - k / 2)
		_confetti.multimesh.set_instance_transform(i, Transform3D(turned(t * b.spin, t * b.spin * 0.7 + i, 0, 1.0 if y > 0 else 0.0), Vector3(b.x + (b.vx * k) / 2 + 0.12 * sin(t * b.spin), y, _party_from - b.vz * t)))

func reset() -> void:
	for g: Node3D in _rows.values(): g.queue_free()
	_rows.clear()
	for p in _puffs:
		p.life = 0
		p.node.visible = false
	_party = 9
	_confetti.visible = false

## Puts each stretch of trees where the walker is about to need it, if it belongs to the landscape there.
func _place(stretches: Array, dist: float, name: String) -> void:
	var n := stretches.size()
	var first := floori((dist - 9) / LONG)
	for i in range(first, first + n):
		var k := posmod(i, n)
		stretches[k].visible = i * LONG - dist < TREES + LONG and Landscapes.LOOKS[Landscapes.at(i * LONG)].trees == name
		stretches[k].position.z = (k - i) * LONG

func scenery(dist: float) -> void:
	_weather(dist)
	for name: String in groves: _place(groves[name], dist, name)
	_ground.position.z = -floorf(dist / 20) * 20

## actors: where Noha and the gnome are.
func update(dt: float, dist: float, rows: Array[Rules.Row], actors: Array[Vector3]) -> void:
	var z := -dist
	_far.position.z = z
	scenery(dist)
	var live := {}
	for row in rows:
		if row.type == "yank" or row.gone or row.z + (row.depth if row.type == "slip" else 0.0) < dist - 1.4 or row.z > dist + ROWS: continue
		live[row.id] = true
		if not _rows.has(row.id): _rows[row.id] = _make_row(row)
		var grown := clampf((dist + ROWS - row.z) / 12, 0.02, 1)
		_rows[row.id].scale = Vector3(-grown if row.look == "branch" and row.id % 2 else grown, grown, grown)
		if row.type in Rules.DANGER_TYPES: _move_danger(_rows[row.id], row, dist, dt)
		if row.look == "bone":
			var b: Node3D = _rows[row.id].get_child(0)
			b.position.y = 1.2 + 0.09 * sin(time * 4)
			b.get_child(1).rotation.y = 0.75 * sin(time * 2.8)
	for id: int in _rows.keys():
		if not live.has(id):
			_rows[id].queue_free()
			_rows.erase(id)
	time += dt
	_blow(z, time)
	_wave(dist, time)
	_rain(dt)
	# The shadow map moves in whole texels, so shadow edges do not crawl
	var at := Vector3(0, 0, z - 5)
	for axis: Vector3 in [SUN_RIGHT, SUN_UP]:
		var p := at.dot(axis)
		at += axis * (roundf(p / _texel) * _texel - p)
	RenderingServer.global_shader_parameter_set("shadow_at", at)
	var middle := _box.get_center()
	stage.sun_eye.position = at + SUN * 34 + SUN_RIGHT * middle.x + SUN_UP * middle.y
	for i in _blobs.size():
		_blobs[i].visible = i < actors.size()
		if i >= actors.size(): continue
		_blobs[i].position = Vector3(actors[i].x, 0.02, actors[i].z)
		_blobs[i].material_override.set_shader_parameter("opacity", 0.6 * maxf(0.15, 1 - actors[i].y))
	for p in _puffs:
		if p.life <= 0: continue
		p.life -= dt
		if p.life <= 0:
			p.node.visible = false
			continue
		var k := 1 - p.life / p.most
		p.node.position += p.v * dt
		p.v *= 1 - 2 * dt
		p.node.scale = Vector3.ONE * p.size * (0.5 + k * 1.8)
		p.look.set_shader_parameter("opacity", 0.42 * (1 - k))

## level: 0 lowest, 4 highest.
func quality(level: int, p_rich := false) -> void:
	rich = p_rich
	for g: Node3D in _rows.values(): _finish(g)
	floor[0].material_override = mat.tiles if rich else mat.path
	var tiles := 3 if level == 0 else 5
	for m in _small: m.visible_instance_count = 180 * tiles # whole 20 m stretches, nearest first
	mat.drift.set_shader_parameter("reach", tiles * 20.0 - 32) # what is always covered, also just before the ground jumps ahead
	_texel = 26.0 / [1024, 1024, 1024, 1280, 2560][level]
	var size := Vector2i(ceili(_box.size.x / _texel), ceili(_box.size.y / _texel))
	if size.x == stage.shade.size.x: return
	_box.size = Vector2(size) * _texel
	stage.shade.size = size
	stage.sun_eye.size = _box.size.y
	RenderingServer.global_shader_parameter_set("shadow_box", Vector4(_box.position.x, _box.position.y, _box.size.x, _box.size.y))
	RenderingServer.global_shader_parameter_set("shadow_texel", Vector2.ONE / Vector2(size))

## One of everything in front of the camera, so that nothing has to be prepared in the middle of a run.
## Returns what goes on with it: "next" shows one more thing, true and false put on and take off the reflections, and null puts it all back.
const THINGS := 27 # that warm_up shows
func warm_up(at: Vector3) -> Callable:
	var all: Array[Node3D] = []
	var looks: Array[String] = ["log", "branch", "bench", "rock", "bin", "tree", "pile", "bone"]
	for i in looks.size():
		var row := Rules.Row.new()
		row.id = -1 - i; row.look = looks[i]; row.lanes = [1]; row.depth = 1
		all.append(_make_row(row))
	for one: Array in [["fall", "falling"], ["slip", "ice"], ["slip", "puddle"], ["cross", "duck"], ["cross", "fox"], ["cross", "frog"], ["roll", "barrel"], ["cross", "hen"], ["fall", "boulder"], ["cross", "goat"], ["drop", "lamppost"], ["cross", "raccoon"]]:
		var row := Rules.Row.new()
		row.id = -20 - all.size(); row.type = one[0]; row.look = one[1]; row.lanes = [1]; row.depth = 1
		all.append(_make_row(row))
	for o in all: # a part beside the path may be out of sight from here, and what is out of sight is not drawn: the falling lamp was not ready
		for part: GeometryInstance3D in o.find_children("", "GeometryInstance3D", true, false): part.custom_aabb = Shapes.EVERYWHERE
	for o: Node3D in all + ([squirrel, _flag, _puffs[0].node] as Array[Node3D]): o.position = at
	var shown: Array[Node3D] = [_flakes, _rays, _drift, squirrel, _flag, _puffs[0].node, _confetti]
	shown.append_array(all)
	for o in shown: o.visible = false
	for name: String in groves:
		for k: Node3D in groves[name]: k.visible = true
	return func(p_rich: Variant) -> void:
		if p_rich is String: # the next thing, so that the wait can be told
			if shown: shown.pop_front().visible = true
			return
		if p_rich != null: # with and without reflections
			rich = p_rich
			for o in all: _finish(o)
			return
		for o in all: o.queue_free()
		for o: Node3D in [squirrel, _flag, _puffs[0].node, _confetti]: o.visible = false
		scenery(0)
		mark(0)
