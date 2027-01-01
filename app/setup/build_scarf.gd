extends SceneTree
## The scarf of each dog: a band around the neck, a triangle over the chest and a knot behind, laid over the body and the harness. Each point moves with the piece of the dog it rests on.
##   godot --headless --path app -s res://setup/build_scarf.gd

const OUT := "res://assets/meshes/"
const DOGS := { "dog": Vector3(0, 1.105, -0.580), "loki": Vector3(0, 0.556, -0.458) } # the middle of the neck, where the band goes. All necks lean the same
const LONG := { "dog": 0.190, "loki": 0.122 } # how far the triangle hangs: the strap of the chest must stay below it
var MIDDLE: Vector3
var _along := Vector3(0, 0.690, -0.724).normalized() # towards the head
var _down := Vector3(0, -0.724, -0.690).normalized() # towards the throat
var _v := PackedVector3Array()
var _bones := PackedInt32Array()
var _weights := PackedFloat32Array()
var _faces := PackedInt32Array() # three corners for each one

var _at := PackedVector3Array()
var _b := PackedInt32Array()
var _w := PackedFloat32Array()
var _index := PackedInt32Array()

func _init() -> void:
	for dog: String in DOGS:
		MIDDLE = DOGS[dog]
		_v = []; _bones = []; _weights = []; _faces = []
		for name: String in ["BodyLow", "VestLow", "StrapLow"]: _take(dog + name)
		_make(dog + "Scarf", LONG[dog], 72, 8, 12)
		_make(dog + "ScarfLow", LONG[dog], 28, 4, 5)
	print("BUILT")
	quit()

func _take(name: String) -> void:
	var a := (load(OUT + name + ".res") as ArrayMesh).surface_get_arrays(0)
	var base := _v.size()
	_v.append_array(a[Mesh.ARRAY_VERTEX])
	_bones.append_array(a[Mesh.ARRAY_BONES])
	_weights.append_array(a[Mesh.ARRAY_WEIGHTS])
	var index: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	for i in range(0, index.size(), 3):
		var near := false
		for k in 3: near = near or a[Mesh.ARRAY_VERTEX][index[i + k]].distance_to(MIDDLE) < 0.42
		if near: for k in 3: _faces.append(base + index[i + k])

## The furthest skin or harness from `from` in that direction: [how far, the nearest corner].
func _skin(from: Vector3, way: Vector3) -> Array:
	var far := 0.0
	var corner := -1
	for i in range(0, _faces.size(), 3):
		var hit: Variant = Geometry3D.ray_intersects_triangle(from, way, _v[_faces[i]], _v[_faces[i + 1]], _v[_faces[i + 2]])
		if hit == null or from.distance_to(hit) <= far or from.distance_to(hit) > 0.26: continue
		far = from.distance_to(hit)
		corner = _faces[i]
		for k in 3: if _v[_faces[i + k]].distance_to(hit) < _v[corner].distance_to(hit): corner = _faces[i + k]
	return [far, corner]

func _way(angle: float) -> Vector3: return Vector3.RIGHT * sin(angle) + _down * cos(angle) # 0 is the throat
func _point(p: Vector3, corner: int) -> void:
	_at.append(p)
	for k in 4:
		_b.append(_bones[corner * 4 + k])
		_w.append(_weights[corner * 4 + k])
func _sheet(from: int, rows: int, columns: int) -> void:
	for r in rows - 1:
		for c in columns - 1:
			var i := from + r * columns + c
			_index.append_array([i, i + 1, i + columns, i + 1, i + columns + 1, i + columns])

func _make(name: String, hangs: float, around: int, across: int, rows: int) -> void:
	_at = []; _b = []; _w = []; _index = []
	# The band: a roll of cloth, thicker in the middle and with a few folds
	const WIDE := 0.036
	var far := []
	var corner := []
	for i in around:
		var most := [0.0, -1]
		for h: float in [-WIDE, 0.0, WIDE]: # as wide as the widest part below it, so that nothing shows through
			var s := _skin(MIDDLE + _along * h, _way(TAU * i / around))
			if s[0] > most[0]: most = s
		far.append(most[0])
		corner.append(most[1])
	for turn in 3: # without the bumps of her fur
		var was := far.duplicate()
		for i in around: far[i] = maxf(was[i], (was[i - 1] + was[i] * 2 + was[(i + 1) % around]) / 4)
	for k in across + 1:
		var t := PI * k / across # the outer half of the roll
		for i in around + 1:
			var angle := TAU * i / around
			var fold := 0.0022 * sin(angle * 7 + k * 1.3) + 0.0016 * sin(angle * 13 - k)
			var out: float = far[i % around] + 0.002 + sin(t) * 0.016 + fold * sin(t)
			_point(MIDDLE + _along * cos(t) * WIDE + _way(angle) * out, corner[i % around])
	_sheet(0, across + 1, around + 1)
	# The triangle, from under the band down to a point
	var from := _at.size()
	var columns := rows + 1
	var before := []
	for r in rows + 1:
		var k := float(r) / rows
		var centre := MIDDLE - _along * (WIDE * 0.3 + hangs * k)
		for c in columns:
			var angle := lerpf(-1.25, 1.25, float(c) / rows) * (1 - 0.97 * k)
			var s := _skin(centre, _way(angle))
			var out: float = s[0] + 0.007 + 0.004 * sin(angle * 6) * (1 - k)
			if r and out < before[c] - 0.012: out = before[c] - 0.012 # cloth hangs, it does not follow every hollow
			if r == 0: before.append(out)
			else: before[c] = out
			_point(centre + _way(angle) * out, s[1] if s[1] >= 0 else corner[0])
	_sheet(from, rows + 1, columns)
	# The knot and its two ends, behind
	var nape: float = far[around / 2]
	var tied: int = corner[around / 2]
	var knot := MIDDLE - _down * (nape + 0.020)
	from = _at.size()
	var round := maxi(6, across + 2)
	for r in round + 1:
		for c in round + 1:
			var a := PI * r / round
			var b := TAU * c / round
			_point(knot + Vector3.RIGHT * sin(a) * cos(b) * 0.021 - _down * sin(a) * sin(b) * 0.017 + _along * cos(a) * 0.024, tied)
	_sheet(from, round + 1, round + 1)
	for side: int in [-1, 1]:
		from = _at.size()
		var long := maxi(3, across)
		for r in long + 1:
			var k := float(r) / long
			var middle := knot + Vector3.RIGHT * side * (0.010 + 0.085 * k) - _along * 0.055 * k - _down * (0.012 * sin(k * PI) - 0.020 * k * k)
			for c in 3: _point(middle + (_along * 0.8 + Vector3.RIGHT * side * 0.5) * (c - 1) * lerpf(0.010, 0.030, sin(minf(1, k * 1.25) * PI * 0.5)) * (1.0 if k < 0.99 else 0.35) - _down * (0.004 if c == 1 else 0.0), tied)
		_sheet(from, long + 1, 3)

	var n := PackedVector3Array()
	n.resize(_at.size())
	for i in range(0, _index.size(), 3):
		var p := _at[_index[i]]
		var face := (_at[_index[i + 1]] - p).cross(_at[_index[i + 2]] - p)
		for k in 3: n[_index[i + k]] += face
	for i in n.size(): # outwards, whichever way the sheet was made
		var centre := MIDDLE + _along * (_at[i] - MIDDLE).dot(_along)
		n[i] = n[i].normalized() if n[i].dot(_at[i] - centre) > 0 else -n[i].normalized()
	for k in across + 1: # both ends of the band are the same place
		var i := k * (around + 1)
		n[i] = (n[i] + n[i + around]).normalized()
		n[i + around] = n[i]
	for i in range(0, _index.size(), 3): # Godot counts the corners of the visible side clockwise
		var p := _at[_index[i]]
		if (_at[_index[i + 1]] - p).cross(_at[_index[i + 2]] - p).dot(n[_index[i]]) > 0:
			var was := _index[i + 1]
			_index[i + 1] = _index[i + 2]
			_index[i + 2] = was
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = _at
	a[Mesh.ARRAY_NORMAL] = n
	a[Mesh.ARRAY_BONES] = _b
	a[Mesh.ARRAY_WEIGHTS] = _w
	a[Mesh.ARRAY_INDEX] = _index
	var at_hers := _at.duplicate() # the pattern sticks to the cloth, and is drawn around the neck of Noha: see Materials.SPOTS
	for i in at_hers.size(): at_hers[i] += DOGS.dog - MIDDLE
	a[Mesh.ARRAY_CUSTOM0] = at_hers.to_byte_array().to_float32_array()
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	m.resource_name = name
	ResourceSaver.save(m, OUT + name + ".res", ResourceSaver.FLAG_COMPRESS)
	print(name, " ", _index.size() / 3, " triangles")
