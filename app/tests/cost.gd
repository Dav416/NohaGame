extends SceneTree
## What each landscape costs to draw, and whether anything stops the run where one gives way to the next. It needs a window and the computer at rest.
## Inside WSL, GALLIUM_DRIVER=d3d12 before it, or everything is drawn by the processor.
##   godot --path app --resolution 540x1100 -s res://tests/cost.gd -- --seed=7 --fixed --quality=medium --dpr=1 [--places=300,900,1500,600,1200,1800] [--rounds=9]
## The places take turns in many short rounds and the quietest one counts: single readings say more about the computer than about the game.

var _main: Node3D

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 600:
		await process_frame
		if _main.is_processing() and _main.mode == "menu": break
	_main.set_process(false)
	_main._start()
	for i in 200: _main._tick(1 / 60.0, true)
	var places := [300, 900, 1500, 600, 1200, 1800]
	if _main.args.has("places"): places = Array(String(_main.args.places).split(",")).map(func(v: String) -> int: return int(v))
	print("CARD ", RenderingServer.get_video_adapter_name(), "  ", _main.preset)
	var least := {}
	for round in int(_main.args.get("rounds", 9)):
		for at: int in places:
			_go(at)
			least[at] = minf(least.get(at, INF), await _main._cost(60))
	for at: int in places:
		_go(at)
		await RenderingServer.frame_post_draw
		print("%5d m  %-8s %.2f ms  %d triangles  %d draws" % [at, Landscapes.at(at), least[at], RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)])
	# Through each border, metre by metre. Each stretch is done three times: only what is slow just the first time was being prepared
	for at: int in places.filter(func(m: int) -> bool: return m % 600 == 0):
		var took: Array = [[], [], []]
		for turn in 3:
			for m in range(at - 324, at + 90, 6):
				_go(m)
				var from := Time.get_ticks_usec()
				RenderingServer.force_draw(false)
				root.get_texture().get_image()
				took[turn].append((Time.get_ticks_usec() - from) / 1000.0)
		var worst := 0.0
		var where := 0
		for i in took[0].size():
			var more: float = took[0][i] - maxf(took[1][i], took[2][i])
			if more > worst:
				worst = more
				where = at - 324 + i * 6
		took[1].sort()
		print("border %d m: usual %.2f ms, the most that a first time adds %.2f ms, at %d m" % [at, took[1][took[1].size() / 2], worst, where])
	print("MEMORY of pictures %.0f MB" % (RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED) / 1048576.0))
	quit()

## Puts the walker there, with nothing on the path.
func _go(metres: float) -> void:
	_main.game.dist = metres
	_main.game.rows.clear()
	_main._tick(1 / 120.0, true)
	_main.stage.frame()
