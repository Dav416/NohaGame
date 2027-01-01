extends SceneTree
## The golden statuettes: the breed itself, still, on a base of dark stone. Run it after its models change.
##   godot --headless --path app -s res://setup/build_statue.gd

const OUT := "res://assets/meshes/"
const BREEDS := { "loki": [0.215, 0.62, 0.05] } # half of its base, how wide and how long, and how far back it stands on it
const HIGH := 0.115

func _init() -> void:
	for breed: String in BREEDS:
		var v := PackedVector3Array()
		var n := PackedVector3Array()
		var index := PackedInt32Array()
		for part: String in ["Body", "Head", "Jaw", "Ears", "Nose", "Eyes", "Fringe"]:
			if not ResourceLoader.exists(OUT + breed + part + ".res"): continue
			var a := (load(OUT + breed + part + ".res") as ArrayMesh).surface_get_arrays(0)
			var base := v.size()
			for p: Vector3 in a[Mesh.ARRAY_VERTEX]: v.append(p + Vector3(0, HIGH, BREEDS[breed][2]))
			n.append_array(a[Mesh.ARRAY_NORMAL])
			for i: int in a[Mesh.ARRAY_INDEX]: index.append(base + i)
			if part != "Fringe": continue
			base = v.size() # its locks are seen from both sides
			for p: Vector3 in a[Mesh.ARRAY_VERTEX]: v.append(p + Vector3(0, HIGH, BREEDS[breed][2]))
			for d: Vector3 in a[Mesh.ARRAY_NORMAL]: n.append(-d)
			for i in range(0, a[Mesh.ARRAY_INDEX].size(), 3): for k: int in [0, 2, 1]: index.append(base + a[Mesh.ARRAY_INDEX][i + k])
		_save("gold_%sDog" % breed, v, n, index)
		_base(breed, BREEDS[breed][0], BREEDS[breed][1])
	print("BUILT")
	quit()

## Long and round, with a step and a soft edge.
func _base(breed: String, wide: float, long: float) -> void:
	const ROUND := 64
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var index := PackedInt32Array()
	# How far in and how high, and where it looks: out and up
	var rings := [[0.0, 0.0, 1.0, 0.0], [0.0, 0.040, 1.0, 0.0], [0.004, 0.049, 0.7, 0.7], [0.013, 0.053, 0.0, 1.0], [0.030, 0.053, 0.0, 1.0], [0.030, 0.053, 1.0, 0.0], [0.030, HIGH - 0.014, 1.0, 0.0], [0.034, HIGH - 0.004, 0.7, 0.7], [0.044, HIGH, 0.0, 1.0], [wide, HIGH, 0.0, 1.0]]
	for r: Array in rings:
		for i in ROUND + 1:
			var a := TAU * i / ROUND
			var way := Vector3(cos(a), 0, sin(a))
			var straight := long - wide # a stadium: two halves of a circle and what joins them
			v.append(way * (wide - r[0]) + Vector3(0, r[1], signf(sin(a)) * straight if absf(sin(a)) > 1e-4 else 0.0))
			n.append((way * r[2] + Vector3.UP * r[3]).normalized())
	for r in rings.size() - 1:
		for i in ROUND:
			var p := r * (ROUND + 1) + i
			var q := p + ROUND + 1
			index.append_array([p, p + 1, q, p + 1, q + 1, q])
	for i in range(0, index.size(), 3): # clockwise from outside
		if (v[index[i + 1]] - v[index[i]]).cross(v[index[i + 2]] - v[index[i]]).dot(n[index[i]] + n[index[i + 2]]) > 0:
			var was := index[i + 1]
			index[i + 1] = index[i + 2]
			index[i + 2] = was
	_save("gold_%sBase" % breed, v, n, index)

func _save(name: String, v: PackedVector3Array, n: PackedVector3Array, index: PackedInt32Array) -> void:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = v
	a[Mesh.ARRAY_NORMAL] = n
	a[Mesh.ARRAY_INDEX] = index
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	m.resource_name = name
	ResourceSaver.save(m, OUT + name + ".res", ResourceSaver.FLAG_COMPRESS)
	print(name, " ", index.size() / 3, " triangles")
