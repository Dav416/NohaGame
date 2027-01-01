extends SceneTree
## The meter of the trial builds: it counts what it should, shows only when the run stops, and does not exist in the builds that are published.
##   godot --headless --path app -s res://tests/meter.gd -- --meter     and once more without --meter

var _bad := 0

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	var main: Node3D = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(main)
	for i in 600:
		await process_frame
		if main.is_processing() and main.mode == "menu": break
	main.set_process(false)
	if not main.args.has("meter"): _is("there is none without asking for it", main._meter == null)
	else:
		main._start()
		_is("it is hidden during the run", not main._meter.visible)
		var m := Meter.new()
		var game := Rules.new("competitive", 1, true)
		for ms: float in [31.0, 32.0, 33.0, 34.0]: m.rest(ms)
		m.frame(90.0, game, 0.0)
		for i in 120: m.frame(10.0, game, 1.0)
		game.put_danger(game.dist + 20, "slip", "ice", [1], 1)
		for i in 98: m.frame(20.0, game, 61.0)
		for i in 2: m.frame(70.0, game, 61.0)
		var said := m.report("x")
		print(said)
		_is("without dangers: 100 a second, none slow", "sin peligros: 100 fps, 0 % lentos, peor 10 ms (0 m)" in said)
		_is("with ice: slower, two of a hundred, the worst one", "ice: 48 fps, 2 % lentos, peor 70 ms (" in said)
		_is("each minute apart", "por minuto: 100 48" in said)
		_is("setting out: the panel, the touch, which does not count, and the run", "arranque: 32 33 34 (90) 10 10 10 10 10 10 10 10 10" in said)
		m.free()
		for i in 60: main._measured(16.0)
		main._pause()
		main._measured(16.0)
		_is("it shows in the pause", main._meter.visible and "fps" in main._meter.text)
		_is("it says which dog it was", Goods.LIST[main.noha.breed].name in main._meter.text)
		_is("every dog can be measured", Goods.on("breed").all(func(id: String) -> bool: return main.rewards.owns(id)))
		main._go()
		main._measured(16.0)
		_is("and goes away with it", not main._meter.visible)
	print("FAIL" if _bad else "PASS")
	quit(1 if _bad else 0)

func _is(what: String, good: bool) -> void:
	print("  %s   %s" % ["ok  " if good else "FAIL", what])
	if not good: _bad += 1
