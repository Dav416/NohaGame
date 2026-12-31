extends SceneTree
## Nothing of the scenery comes out of nowhere, and the quality finds its way up again.
##   godot --headless --path app -s res://tests/steps.gd

var _bad := 0

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	var stage := Stage.new()
	root.add_child(stage)
	var mat := Materials.new(stage.shade.get_texture())
	var world := World.new(stage, mat)
	root.add_child(world)
	for level in 5:
		world.quality(level)
		# The ground jumps 20 m at a time: just before that, this is what is left ahead of the walker
		var leaves: float = world._small[0].visible_instance_count / 180.0 * 20 - 12 - 20
		var grown: Variant = mat.drift.get_shader_parameter("reach")
		_is("level %d: leaves are there before they are seen (%d m)" % [level, leaves], grown != null and leaves >= grown and grown >= 25)
		var out: Variant = mat.broad.get_shader_parameter("reach")
		var holes := 0
		for dist in range(20, 1300):
			world.scenery(dist)
			for i in range(ceili((dist - 9) / 20.0), floori((dist + float(out if out else 130)) / 20) + 1):
				var name := Landscapes.at(i * 20)
				var one: Node3D = (world.trees if name == "autumn" else world.pines)[posmod(i, 8)]
				if not one.visible or absf(one.position.z + (i - posmod(i, 8)) * 20) > 0.01: holes += 1
		_is("level %d: trees too (%d missing)" % [level, holes], out != null and holes == 0)
	for name: String in Quality.PRESETS:
		var last := INF
		for s: Dictionary in Quality.PRESETS[name]:
			var pixels: float = s.scale * s.scale * s.sharp * s.sharp
			_is("%s: every step saves (%.2f)" % [name, pixels], pixels < last * 0.9)
			last = pixels
	for much: float in [1.0, 0.0]: # when she turns back and in the next run
		mat.light_her(much)
		for m: ShaderMaterial in [mat.liver, mat.matte(mat.liver), mat.light(mat.liver), mat.coat]:
			_is("her light goes %s" % ("on" if much else "off"), (m.get_shader_parameter("color").x > 1.0) == (much > 0))
	_is("low can be as sharp as the others", Quality.PRESETS.low[0].scale == 1.0)
	var q := Quality.new(3, 4) # as a bad measure would leave it
	for run in 3:
		_play(q, 20, 16.7)
		_is("a smooth run goes up", q.rest() and q.step == 2 - run)
	_play(q, 20, 16.7)
	_is("and stays at the best one", not q.rest() and q.step == 0)
	q = Quality.new(2, 4)
	_play(q, 19, 16.7); _play(q, 1, 30)
	_is("one bad second does not spoil it", q.rest() and q.step == 1)
	_play(q, 20, 22)
	_is("what was too much is undone", q.rest() and q.step == 2)
	_play(q, 20, 16.7)
	_is("and not tried again", not q.rest() and q.step == 2)
	q = Quality.new(1, 4)
	_play(q, 20, 16.7)
	q.rest() # goes up to 0
	_play(q, 4, 40); _play(q, 16, 16.7) # too much for this phone, and it comes down in the run
	q.rest()
	_play(q, 20, 16.7)
	_is("a step that failed in a run is not tried again", not q.rest() and q.step == 1)
	var draws := [0]
	Quality.drawing_time(func() -> void: draws[0] += 1; OS.delay_msec(100), func() -> void: pass, 0)
	_is("a very slow phone is not measured for long (%d drawings)" % draws[0], draws[0] <= 16)
	var missing := ""
	for m in RegEx.create_from_string("\"(¡[^\"%]+!)\"").search_all(FileAccess.get_file_as_string("res://src/main.gd")):
		if not Screens.SAID.contains(m.get_string(1)) and not m.get_string(1) in ["¡Nuevo récord!", "¡Al suelo!"]: missing += m.get_string(1)
	_is("every call of the game is ready beforehand" + missing, missing == "")
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _play(q: Quality, seconds: int, ms: float) -> void:
	for i in seconds:
		for k in ceili(1000 / ms): q.frame(ms)
func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
