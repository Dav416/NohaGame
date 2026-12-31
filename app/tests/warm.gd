extends SceneTree
## That the load draws every change of landscape once: a picture drawn for the first time in the middle of a run stops a phone (728 ms on the Redmi, on the way to the night). It needs a window.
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
	print("FAIL" if bad else "PASS")
	quit(bad)

func _drawn() -> void:
	if _main == null or _main.world == null or not _main.world._light_now: return
	var b := Landscapes.border(_main.world._light_now[0])
	if b.light > 0 and b.light < 1: _seen["%s to %s" % [b.here, b.there]] = true
