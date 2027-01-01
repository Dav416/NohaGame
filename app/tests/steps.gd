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
		var out: Variant = mat.trees.autumn.get_shader_parameter("reach")
		var holes := 0
		for dist in range(20, 2500):
			world.scenery(dist)
			for i in range(ceili((dist - 9) / 20.0), floori((dist + float(out if out else 130)) / 20) + 1):
				var name := Landscapes.at(i * 20)
				var one: Node3D = world.groves[Landscapes.LOOKS[name].trees][posmod(i, 8)]
				if not one.visible or absf(one.position.z + (i - posmod(i, 8)) * 20) > 0.01: holes += 1
		_is("level %d: trees too (%d missing)" % [level, holes], out != null and holes == 0)
	_is("the six landscapes in their order, and again", [0, 599, 600, 1199, 1200, 1800, 2400, 3000, 3599, 3600, 4200].map(func(m: int) -> String: return Landscapes.at(m)) == ["autumn", "autumn", "snow", "snow", "spring", "village", "mountain", "night", "night", "autumn", "snow"])
	var wrong := 0
	var jumps := 0
	var grounds := 0
	var before := {}
	for m in 6000:
		var b := Landscapes.border(m)
		for ahead in range(-9, 171, 5): # what is in sight has to be before or after the border that is set
			if Landscapes.at(m + ahead) != (b.here if maxi(0, m + ahead) < b.at else b.there): wrong += 1
		var light := { b.here: 1.0 - b.light }
		light[b.there] = b.light
		for name: String in Landscapes.LOOKS:
			if m and absf(light.get(name, 0.0) - before.get(name, 0.0)) > 0.02: jumps += 1
		before = light
		world.scenery(m)
		var needs := {} # the grounds in sight
		for ahead in range(-12, 171, 5): needs[Landscapes.LOOKS[Landscapes.at(m + ahead)].soil] = true
		if needs.size() > 1 and mat.ground.get_shader_parameter("seen") != 2: grounds += 1
		if needs.size() == 1:
			var one: String = needs.keys()[0]
			var side: String = ["here", "there", ""][mat.ground.get_shader_parameter("seen")]
			if side and mat.ground.get_shader_parameter(side) != mat.soils[one]: grounds += 1
	_is("only the two landscapes of the nearest border are ever in sight (%d wrong)" % wrong, wrong == 0)
	_is("and the light never jumps (%d)" % jumps, jumps == 0)
	_is("the ground of each one is drawn where it is seen (%d missing)" % grounds, grounds == 0)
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
		if not (Screens.SAID + Screens.TRIUMPHS).contains(m.get_string(1)) and not m.get_string(1) in ["¡Nuevo récord!", "¡Al suelo!"]: missing += m.get_string(1)
	_is("every call of the game is ready beforehand" + missing, missing == "")
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _play(q: Quality, seconds: int, ms: float) -> void:
	for i in seconds:
		for k in ceili(1000 / ms): q.frame(ms)
func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
