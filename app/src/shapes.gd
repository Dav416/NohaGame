class_name Shapes
## Meshes, by name or made here. v grows upwards in all of them, as in the prototype.

const EVERYWHERE := AABB(Vector3(-1e5, -1e5, -1e5), Vector3(2e5, 2e5, 2e5)) ## for what is always drawn

static var _meshes := {} # kept: let go with the last obstacle that used it, each one would be read from the disk again in the middle of a run
static func get_mesh(name: String) -> Mesh:
	if not _meshes.has(name): _meshes[name] = load("res://assets/meshes/%s.res" % name)
	return _meshes[name]

static func _build(vertices: PackedVector3Array, normals: PackedVector3Array, uvs: PackedVector2Array, index: PackedInt32Array) -> ArrayMesh:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = vertices
	if normals: a[Mesh.ARRAY_NORMAL] = normals
	if uvs: a[Mesh.ARRAY_TEX_UV] = uvs
	a[Mesh.ARRAY_INDEX] = index
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return m

## A rectangle around the origin that looks at +z or, lying down, upwards. up: how much higher it stands.
static func plane(wide: float, high: float, lying := false, up := 0.0) -> ArrayMesh:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var uv := PackedVector2Array()
	for at: Vector2 in [Vector2(0, 1), Vector2(1, 1), Vector2(0, 0), Vector2(1, 0)]:
		var x := (at.x - 0.5) * wide
		var y := (at.y - 0.5) * high + up
		v.append(Vector3(x, 0, -y) if lying else Vector3(x, y, 0))
		n.append(Vector3.UP if lying else Vector3.BACK)
		uv.append(at)
	return _build(v, n, uv, PackedInt32Array([0, 1, 2, 2, 1, 3]))

## A triangle that covers the whole screen. Its shader puts it there.
static func screen() -> ArrayMesh:
	return _build(PackedVector3Array([Vector3(-1, -1, 0), Vector3(-1, 3, 0), Vector3(3, -1, 0)]), PackedVector3Array(), PackedVector2Array(), PackedInt32Array([0, 1, 2]))
