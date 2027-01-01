extends SceneTree
## That the load draws every change of landscape once: a picture drawn for the first time in the middle of a run stops a phone (728 ms on the Redmi, on the way to the night). And that nothing of what stands on the path is left to prepare or to read from the disk. It needs a window.
##   godot --path app --rendering-method gl_compatibility --resolution 540x960 -s res://tests/warm.gd -- --seed=7 --fixed --quality=medium --dpr=1

var _main: Node3D
var _seen := {}

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	RenderingServer.frame_post_draw.connect(_drawn)
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 900:
		await process_frame
		if _main.is_processing() and _main.mode == "menu": break
	RenderingServer.frame_post_draw.disconnect(_drawn)
	var bad := 0
	for k in Landscapes.ROUTE.size():
		var pair := "%s to %s" % [Landscapes.ROUTE[k], Landscapes.ROUTE[(k + 1) % Landscapes.ROUTE.size()]]
		var good := _seen.has(pair)
		print("  ok     " if good else "  FAIL   ", pair)
		if not good: bad += 1
	bad += await _obstacles()
	var words := [Look.Words.new("a"), Look.Words.new("b")]
	for w: Look.Words in words: w.gold = true
	var same: bool = words[0]._front.material.shader == words[1]._front.material.shader
	print("  ok     " if same else "  FAIL   ", "the golden letters of a record wear the shader that the load has drawn")
	for w: Look.Words in words: w.free()
	if not same: bad += 1
	print("FAIL" if bad else "PASS")
	quit(bad)

## That whatever stands on the path wears shaders that the load has drawn, and that its meshes stay once it is gone.
func _obstacles() -> int:
	var bad := 0
	var world: World = _main.world
	for one: Array in [["low", "log"], ["high", "branch"], ["low", "bench"], ["solid", "rock"], ["solid", "bin"], ["solid", "tree"], ["low", "pile"], ["bone", "bone"], ["fall", "falling"], ["slip", "ice"], ["slip", "puddle"], ["roll", "barrel"], ["fall", "boulder"], ["drop", "lamppost"], ["cross", "duck"], ["cross", "fox"], ["cross", "frog"], ["cross", "hen"], ["cross", "goat"], ["cross", "raccoon"]]:
		var row := Rules.Row.new()
		row.type = one[0]; row.look = one[1]; row.lanes = [1]; row.depth = 1
		var o := world._make_row(row)
		var ready := true
		var meshes := []
		for part: MeshInstance3D in o.find_children("", "MeshInstance3D", true, false):
			if not _shaders.has((part.material_override as ShaderMaterial).shader.get_rid()): ready = false
			if part.mesh.resource_path: meshes.append(part.mesh.resource_path)
		o.queue_free()
		await process_frame
		await process_frame
		var kept := meshes.all(func(path: String) -> bool: return ResourceLoader.has_cached(path))
		if not ready or not kept: bad += 1
		print("  ok     " if ready and kept else "  FAIL   ", one[1], "" if ready else ": a shader was not drawn by the load", "" if kept else ": its meshes are read again each time")
	return bad

var _shaders := {} # those of what was in sight in some frame of the load

func _drawn() -> void:
	if _main == null or _main.world == null: return
	for part: MeshInstance3D in _main.world.find_children("", "MeshInstance3D", true, false):
		if part.material_override is ShaderMaterial and part.is_visible_in_tree() and (part.custom_aabb == Shapes.EVERYWHERE or _main.camera.is_position_in_frustum(part.global_transform * part.get_aabb().get_center())): _shaders[part.material_override.shader.get_rid()] = true
	if not _main.world._light_now: return
	var b := Landscapes.border(_main.world._light_now[0])
	if b.light > 0 and b.light < 1: _seen["%s to %s" % [b.here, b.there]] = true
