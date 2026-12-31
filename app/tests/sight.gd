extends SceneTree
## How much each obstacle stands out from what is behind it, in each landscape: 0 is the same colour, 100 is black on white.
## Compare the new landscapes with autumn and snow, which were approved after playing them.
##   godot --path app --resolution 540x1100 -s res://tests/sight.gd -- --seed=7 --fixed --quality=medium --dpr=1 --route=autumn,snow,spring [--ahead=20] [--shots=folder]

const LOOKS: Array[String] = ["log", "branch", "bench", "rock", "bin", "tree"]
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
	_main.ui.visible = false
	for i in 200: _main._tick(1 / 60.0, true)
	var ahead := float(_main.args.get("ahead", 20))
	for i in Landscapes.ROUTE.size():
		var line := "%-9s" % Landscapes.ROUTE[i]
		for look in LOOKS:
			var sum := 0.0
			for spot: float in [290.0, 297.0, 304.0]: # in the sun, in the shade, and nearer to a lamp or further
				sum += await _seen(i * Landscapes.EVERY + spot, look, ahead)
			line += "  %s %4.1f" % [look, sum / 3]
		print(line)
	quit()

func _seen(metres: float, look: String, ahead: float) -> float:
	_main.game.dist = metres
	_main.game.rows.clear()
	_main._tick(1 / 120.0, true)
	_main.stage.frame()
	var before := await _photo()
	var row := Rules.Row.new()
	row.id = 1; row.look = look; row.lanes = [1]; row.z = _main.game.dist + ahead
	var thing: Node3D = _main.world._make_row(row)
	var after := await _photo()
	thing.free()
	if _main.args.has("shots"): after.save_png("%s/%s_%d_%s.png" % [_main.args.shots, Landscapes.at(metres), metres, look])
	var sum := 0.0
	var n := 0
	for y in range(0, after.get_height(), 2):
		for x in range(0, after.get_width(), 2):
			var far := _lab(before.get_pixel(x, y)).distance_to(_lab(after.get_pixel(x, y)))
			if far < 1: continue # not covered by it
			sum += far
			n += 1
	return sum / maxi(n, 1)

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
