extends SceneTree
## What each thing that falls, slips or crosses adds to the drawing, next to the obstacles that were already there. It needs a window and the computer at rest.
##   godot --path app --rendering-method gl_compatibility --resolution 540x960 -s res://tests/danger_cost.gd -- --seed=7 --fixed --quality=medium --dpr=1 [--only=autumn] [--rounds=5] [--near=0.5, seconds to it: with 0.1 it is under his feet] [--scale=0.6, of the scenery]

var _main: Node3D

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	print("CARD ", RenderingServer.get_video_adapter_name())
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 600:
		await process_frame
		if _main.is_processing() and _main.mode == "menu": break
	_main.set_process(false)
	_main._start()
	_main.ui.visible = false
	_main.stage.set_scale(float(_main.args.get("scale", _main.stage.scale)))
	for i in 200: _main._tick(1 / 60.0, true)
	for i in Landscapes.ROUTE.size():
		var place: String = Landscapes.ROUTE[i]
		if not Rules.DANGERS.has(place) or _main.args.get("only", place) != place: continue
		var all: Array = [["", ""], ["", "log"], ["", "branch"]] + Rules.DANGERS[place]
		var least := {}
		var about := {}
		for round in int(_main.args.get("rounds", 5)):
			for one: Array in all: # they take turns, and the quietest round counts
				var thing := _put(i * Landscapes.EVERY + 297.0, one[0], one[1])
				least[one[1]] = minf(least.get(one[1], INF), await _main._cost(60))
				await RenderingServer.frame_post_draw
				about[one[1]] = [RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)]
				if thing: thing.free()
		for one: Array in all:
			var a: Array = about[one[1]]
			print("%-7s %-8s %7.2f ms (%+.1f %%)  %+d triangles  %+d draws" % [place, one[1] if one[1] else "nothing", least[one[1]], 100 * (least[one[1]] / least[""] - 1), a[0] - about[""][0], a[1] - about[""][1]])
	quit()

func _put(metres: float, type: String, look: String) -> Node3D:
	var game: Rules = _main.game
	game.dist = metres
	game.rows.clear()
	game.next_row_at = 1e9
	_main._tick(1 / 120.0, true)
	if not look: return null
	var row: Rules.Row
	var z := game.dist + game.speed * float(_main.args.get("near", 0.5)) # near, where it covers the most
	if type: row = game.put_danger(z, type, look, [0, 1, 2] if type in ["slip", "drop"] else [1], 1)
	else:
		row = Rules.Row.new()
		row.look = look
		row.lanes = [0, 1, 2]
		row.z = z
	row.id = 1
	var thing: Node3D = _main.world._make_row(row)
	if type: _main.world._move_danger(thing, row, game.dist, 1 / 60.0)
	game.rows.clear()
	return thing
