extends SceneTree
## The pictures of what the store sells, taken of the models themselves. Needs a window, because the graphics chip draws them.
##   godot --path app --rendering-method gl_compatibility -s res://setup/build_goods.gd [-- only these...]

const SIDE := 176
const FINER := 4
## The parts of each one with their place, and how much of it is seen: from where, and what is in the middle.
const ANIMAL := Vector3(-1.5, 0.55, -1.9)
const HARNESS := Vector3(-1.5, 0.9, -1.2)

func _init() -> void: _run()
func _run() -> void:
	await process_frame
	RenderingServer.global_shader_parameter_set("moving", 0.0)
	var white := Image.create(4, 4, false, Image.FORMAT_RGB8)
	var mat := Materials.new(ImageTexture.create_from_image(white))
	for id: String in Goods.LIST:
		if OS.get_cmdline_user_args() and not id in OS.get_cmdline_user_args(): continue
		var g: Dictionary = Goods.LIST[id]
		var o := Node3D.new()
		var from := ANIMAL
		if g.shelf == "breed":
			var f := mat.furs(id)
			mat.light_her(0.9, id) # as in the portraits: their coats are dark
			for part: Array in [["Body", f.coat], ["Head", f.liver], ["Jaw", f.liver], ["Ears", f.ear], ["Nose", f.nose], ["Eyes", f.eye], ["Fringe", f.get("locks")]]:
				if part[1]: _piece(o, Noha.BREEDS[id].parts + part[0], part[1])
		elif g.shelf == "statue":
			_piece(o, id + "Dog", mat.gold)
			_piece(o, id + "Base", mat.plinth)
		elif g.shelf == "harness":
			mat.dye(mat.vest, g.color)
			mat.dye(mat.strap, Goods.trim(id))
			_piece(o, "dogStrap", mat.strap)
			_piece(o, "dogVest", mat.vest)
			from = HARNESS
		elif id == "scarf":
			_piece(o, "dogScarf", mat.scarf)
			from = Vector3(-0.7, 0.45, -1.9)
		elif id == "squirrel": _piece(o, "squirrel", mat.fur)
		else:
			o.add_child(Creature.new(id, _piece, mat.animal))
			o.get_child(0).pose(0.0, Vector3.ZERO)
		await _take(id, o, from.normalized())
	print("BUILT")
	quit()

func _piece(parent: Node3D, mesh: String, material: ShaderMaterial, _casts := true) -> MeshInstance3D:
	var o := MeshInstance3D.new()
	o.mesh = Shapes.get_mesh(mesh)
	o.material_override = material
	parent.add_child(o)
	return o

func _take(id: String, o: Node3D, from: Vector3) -> void:
	var v := SubViewport.new()
	v.own_world_3d = true
	v.transparent_bg = true
	v.size = Vector2i.ONE * SIDE * FINER
	v.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var c := Camera3D.new()
	c.projection = Camera3D.PROJECTION_ORTHOGONAL
	v.add_child(o)
	v.add_child(c)
	root.add_child(v)
	# As big as it fits
	var basis := Basis.looking_at(-from)
	var low := Vector2.INF
	var high := -Vector2.INF
	for m: MeshInstance3D in o.find_children("*", "MeshInstance3D", true, false):
		for p: Vector3 in m.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]:
			var at := m.global_transform * p
			var seen := Vector2(at.dot(basis.x), at.dot(basis.y))
			low = low.min(seen)
			high = high.max(seen)
	var middle := (low + high) / 2
	c.size = maxf(high.x - low.x, high.y - low.y) * 1.04
	c.global_transform = Transform3D(basis, basis.x * middle.x + basis.y * middle.y + from * 5)
	c.current = true
	for i in 4: await process_frame
	await RenderingServer.frame_post_draw
	var i := v.get_texture().get_image()
	i.convert(Image.FORMAT_RGBA8)
	i.premultiply_alpha()
	i.resize(SIDE, SIDE, Image.INTERPOLATE_LANCZOS)
	for y in SIDE: # and back
		for x in SIDE:
			var p := i.get_pixel(x, y)
			if p.a > 0: i.set_pixel(x, y, Color(minf(1, p.r / p.a), minf(1, p.g / p.a), minf(1, p.b / p.a), p.a))
	i.save_png("res://assets/ui/good_%s.png" % id)
	v.queue_free()
