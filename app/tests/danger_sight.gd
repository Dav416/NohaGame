extends SceneTree
## Whether what falls, slips or crosses can be told from the path in time: how much it stands out, as in sight.gd, and how much of the screen it takes.
## Each one has to stand out about as much as the obstacles that were approved after playing them.
##   godot --path app --rendering-method gl_compatibility --resolution 540x960 -s res://tests/danger_sight.gd -- --seed=7 --fixed --quality=medium --dpr=1 [--only=autumn] [--shots=folder]

const APPROVED: Array[String] = ["log", "bench", "rock", "bin"]
const LEAST := 0.6 # of the size of the smallest approved one: these also move or make a sound
const AHEAD: Array[float] = [1.5, 1.2] # seconds before he gets there, when there is still time to act
const DART: Array[float] = [0.95, 0.75] # animals come out later, to surprise, and there is still time to jump
var _main: Node3D
var _bad := 0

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
	_main.ui.visible = false
	for i in 200: _main._tick(1 / 60.0, true)
	for i in Landscapes.ROUTE.size():
		var place: String = Landscapes.ROUTE[i]
		if not Rules.DANGERS.has(place) or _main.args.get("only", place) != place: continue
		var bar := INF
		var small := INF
		for look in APPROVED:
			var seen := (await _seen(i * Landscapes.EVERY + 297.0, "", look, AHEAD[0]) + await _seen(i * Landscapes.EVERY + 297.0, "", look, AHEAD[1])) / 2
			print("           %-6s stands out %.1f and takes %.3f %%" % [look, seen.x, seen.y])
			bar = minf(bar, seen.x)
			small = minf(small, seen.y)
		print("%-8s the approved obstacle that stands out the least: %.1f" % [place, bar], ", at %.1f m/s" % _main.game.speed)
		for kind: Array in Rules.DANGERS[place]:
			var sum := Vector2.ZERO
			for ahead in DART if kind[0] == "cross" else AHEAD:
				for spot: float in [290.0, 304.0]: sum += await _seen(i * Landscapes.EVERY + spot, kind[0], kind[1], ahead) / 4
			_is("%s: %s stands out %.1f and takes %.3f %% of the screen" % [place, kind[1], sum.x, sum.y], sum.x >= bar * 0.9 and sum.y >= small * LEAST)
	print("FAIL" if _bad else "PASS")
	quit(1 if _bad else 0)

func _is(what: String, good: bool) -> void:
	print("  %s   %s" % ["ok  " if good else "FAIL", what])
	if not good: _bad += 1

## How much it stands out, and the per cent of the screen it covers.
func _seen(metres: float, type: String, look: String, ahead: float) -> Vector2:
	var game: Rules = _main.game
	game.next_row_at = 1e9
	game.next_place = 1e9
	game.rows.clear()
	game.dist = metres
	for i in 90: # until he goes as fast as there
		_main._tick(1 / 60.0, true)
		game.dist = metres
	_main._tick(1 / 120.0, true)
	_main.stage.frame()
	var before := await _photo()
	var row: Rules.Row
	var z := game.dist + game.speed * ahead
	if type: row = game.put_danger(z, type, look, [0, 1, 2] if look in ["puddle", "lamppost"] else [1], 1)
	else:
		row = Rules.Row.new()
		row.look = look
		row.lanes = [1]
		row.z = z
	row.id = 1
	var thing: Node3D = _main.world._make_row(row)
	if type: _main.world._move_danger(thing, row, game.dist, 1 / 60.0)
	var after := await _photo()
	thing.free()
	game.rows.clear()
	if _main.args.has("shots"): after.save_png("%s/%d_%s_%d.png" % [_main.args.shots, metres, look, ahead * 10])
	var sum := 0.0
	var n := 0
	for y in range(0, after.get_height(), 2):
		for x in range(0, after.get_width(), 2):
			var a := before.get_pixel(x, y)
			var b := after.get_pixel(x, y)
			if a == b: continue
			var far := _lab(a).distance_to(_lab(b))
			if far < 3: continue
			sum += far
			n += 1
	return Vector2(sum / maxi(n, 1), 400.0 * n / (after.get_width() * after.get_height()))

func _photo() -> Image:
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	return root.get_texture().get_image()

## CIE Lab, where equal distances look equally different.
func _lab(c: Color) -> Vector3:
	var l := c.srgb_to_linear()
	var x := _root((0.4124 * l.r + 0.3576 * l.g + 0.1805 * l.b) / 0.9505)
	var y := _root(0.2126 * l.r + 0.7152 * l.g + 0.0722 * l.b)
	var z := _root((0.0193 * l.r + 0.1192 * l.g + 0.9505 * l.b) / 1.089)
	return Vector3(116 * y - 16, 500 * (x - y), 200 * (y - z))

func _root(v: float) -> float: return pow(v, 1 / 3.0) if v > 0.008856 else 7.787 * v + 16 / 116.0
