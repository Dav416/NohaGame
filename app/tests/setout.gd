extends SceneTree
## That setting out has nothing left to paint: the flag of the record and the pictures of its bar are ready before, for they stopped the first frame of the run (59 to 102 ms on the Redmi). It needs a window.
##   godot --path app --rendering-method gl_compatibility --resolution 540x960 -s res://tests/setout.gd -- --seed=7 --fixed --quality=medium --dpr=1

var _main: Node3D
var _bad := 0
var _painted := 0
const KEPT := Store.FILE + ".kept" # the memory of this computer's game, put back at the end

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	if FileAccess.file_exists(Store.FILE) and not FileAccess.file_exists(KEPT): DirAccess.rename_absolute(Store.FILE, KEPT)
	DirAccess.remove_absolute(Store.FILE)
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 900:
		await process_frame
		if _main.is_processing() and _main.mode == "menu": break
	_main.world._sign.painted.connect(func(_picture: Texture2D, _metres := 0) -> void: _painted += 1)
	_main.ui.mode_chosen.emit("competitive")
	await _go("the first run", false)
	await _fall()
	await _go("after a new record", true)
	await _fall()
	await _go("after the same record", true)
	_main._leave()
	await _wait(20)
	await _go("from the menu", true)
	_main._leave()
	_main.records.beat("free", 321)
	_main.ui.mode_chosen.emit("free")
	await _wait(20)
	await _go("in the other mode", true)
	_main._leave()
	_main.ui.mode_chosen.emit("competitive")
	_main.ui.mode_chosen.emit("free")
	await _go("in a hurry, before it is painted", true, false)
	_main.queue_free()
	DirAccess.remove_absolute(Store.FILE)
	if FileAccess.file_exists(KEPT): DirAccess.rename_absolute(KEPT, Store.FILE)
	print("FAIL" if _bad else "PASS")
	quit(_bad)

func _wait(frames: int) -> void:
	for i in frames: await process_frame

func _fall() -> void:
	for i in 9000:
		_main._tick(1 / 60.0)
		if _main.mode == "end": break
	await _wait(30)

func _go(what: String, flag: bool, ready := true) -> void:
	var before := _painted
	var pictures := Look._pictures.size()
	_main._start()
	var took := []
	for i in 14:
		var from := Time.get_ticks_usec()
		await process_frame
		took.append(roundi((Time.get_ticks_usec() - from) / 1000.0))
	print("         ", took, " ms, record ", _main._record)
	_is(what + ": no picture is loaded", Look._pictures.size() == pictures)
	if ready: _is(what + ": nothing is painted on setting out", _painted == before)
	_is(what + ": there is a flag" if flag else what + ": there is no flag", (_main.world.goalpost > 0) == flag)
	if flag:
		var sewn: Array = _main.world.get("_sewn") if _main.world.get("_sewn") else [0, null]
		_is(what + ": the flag has its metres", sewn[0] == _main._record and _main.world._cloth.get_shader_parameter("map") == sewn[1])

func _is(what: String, good: bool) -> void:
	print("  ok     " if good else "  FAIL   ", what)
	if not good: _bad += 1
