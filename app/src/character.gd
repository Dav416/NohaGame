class_name Character extends Node3D
## A body with bones, and simpler versions of each of its parts. All rest rotations are zero, so animation angles are absolute.

const VERSIONS: Array[String] = ["full", "run", "matte", "light"]

var bones := Skeleton3D.new()
var rest := {} ## where each bone is at rest, seen from the feet
var _at_rest := {} # and seen from the bone before it
var _id := {}
var _parts: Array[Array] = [] # what is seen, whole mesh, simple mesh, and the material of each version

func _init(rig: Array, holder: Node3D) -> void:
	for b: Array in rig:
		var name: String = b[0]
		_id[name] = bones.add_bone(name)
		rest[name] = Vector3(b[2][0], b[2][1], b[2][2])
		_at_rest[name] = rest[name]
		if b[1] != null:
			bones.set_bone_parent(_id[name], _id[b[1]])
			_at_rest[name] -= rest[b[1]]
		bones.set_bone_rest(_id[name], Transform3D(Basis.IDENTITY, _at_rest[name]))
	bones.reset_bone_poses()
	if holder != self: add_child(holder)
	holder.add_child(bones)

## tiny: eyes and nose keep their shine. casts: small or covered parts add nothing to the shadow, which always comes from the simple parts.
func put(mat: Materials, name: String, material: ShaderMaterial, tiny := false, casts := true, double := false) -> void:
	var simple := Shapes.get_mesh(name + "Low")
	var o := _part(Shapes.get_mesh(name), material, Stage.ACTORS)
	_parts.append([o, o.mesh, simple, { "full": material, "run": material, "matte": material if tiny else mat.matte(material), "light": material if tiny else mat.light(material) }])
	if casts: _part(simple, mat.depth_both if double else mat.depth, Stage.CASTERS)

## Shows or hides one of its parts, by the name of its mesh.
func show_part(name: String, on: bool) -> void:
	for p in _parts: if p[1] == Shapes.get_mesh(name): p[0].visible = on

func _part(mesh: Mesh, material: ShaderMaterial, layer: int) -> MeshInstance3D:
	var o := MeshInstance3D.new()
	o.mesh = mesh
	o.material_override = material
	o.layers = layer
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	o.custom_aabb = Shapes.EVERYWHERE
	bones.add_child(o)
	o.skeleton = NodePath("..")
	return o

## full: to be seen up close; run: fewer triangles and the same materials; matte: materials without reflections; light: plain ones.
func wear(version: String) -> void:
	for p in _parts:
		p[0].mesh = p[1] if version == "full" else p[2]
		p[0].material_override = p[3][version]

func turn(bone: String, x: float, y := 0.0, z := 0.0) -> void:
	bones.set_bone_pose_rotation(_id[bone], Quaternion(Basis.from_euler(Vector3(x, y, z), EULER_ORDER_XYZ)))
func shift(bone: String, up: float) -> void: bones.set_bone_pose_position(_id[bone], _at_rest[bone] + Vector3(0, up, 0))
func stretch(bone: String, size: Vector3) -> void: bones.set_bone_pose_scale(_id[bone], size)
func bone_at(bone: String) -> Transform3D: return bones.global_transform * bones.get_bone_global_pose(_id[bone])
## Where a place of the body at rest is now, for one that moves with that bone.
func place(bone: String, at: Vector3) -> Vector3: return bone_at(bone) * (at - rest[bone])

static func damp(a: float, b: float, rate: float, dt: float) -> float: return lerpf(a, b, 1 - exp(-rate * dt))
