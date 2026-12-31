extends SceneTree
## What has to last: the song through a pause, and what the game remembers if it is closed while saving.
##   godot --headless --path app -s res://tests/keeps.gd

const FILE := Store.FILE
const KEPT := FILE + ".keeps"
var _bad := 0

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	var sound := GameSound.new()
	root.add_child(sound)
	sound.pause(false)
	await create_timer(2).timeout
	var song: AudioStreamPlayer = sound._loops.song
	var at := song.get_playback_position()
	sound.pause(true)
	await create_timer(0.3).timeout
	sound.pause(false)
	await create_timer(0.2).timeout
	_is("the song goes on after a pause (%.1f s, then %.1f s)" % [at, song.get_playback_position()], at > 1 and song.get_playback_position() >= at)
	sound.toggle(false)
	await create_timer(0.2).timeout
	sound.toggle(true)
	await create_timer(0.2).timeout
	_is("and after the silence", song.get_playback_position() >= at)

	if FileAccess.file_exists(FILE) and not FileAccess.file_exists(KEPT): DirAccess.rename_absolute(FILE, KEPT)
	Store.new().write("noha-records", "first")
	var old := FileAccess.open(FILE, FileAccess.READ) # whoever writes over this file would change what is read here
	Store.new().write("noha-records", "second")
	_is("a save never writes over the only copy", "first" in old.get_as_text())
	old.close()
	_is("and leaves the new one", Store.new().read("noha-records") == "second" and not FileAccess.file_exists(FILE + ".new"))
	var same := Store.new()
	DirAccess.remove_absolute(FILE)
	same.write("noha-records", "second")
	_is("what is already kept is not written again", not FileAccess.file_exists(FILE))
	same.write("noha-records", "third")
	_is("and what changes is", Store.new().read("noha-records") == "third")
	# As the trial versions left it
	var trial := Store.new()
	trial.write("noha-trial", "0.3.0")
	trial.write("noha-rewards", "won")
	trial.write("noha-records", '{"free":900,"competitive":300}')
	trial.write("noha-records-before", '{"free":2500,"competitive":100}')
	trial.give_back()
	var after := Store.new()
	var both := Records.new(after.read("noha-records"))
	_is("the records from before the trial come back, and the best of each mode stays", both.best("free") == 2500 and both.best("competitive") == 300)
	_is("with what was won meanwhile, and the old ones still copied", after.read("noha-rewards") == "won" and "2500" in after.read("noha-records-before") and after.read("noha-trial") == "")
	after.write("noha-records", '{"free":1,"competitive":1}')
	after.give_back()
	_is("only once", Records.new(Store.new().read("noha-records")).best("free") == 1)
	after.forget("noha-records")
	after.forget("noha-records-before")
	after.write("noha-trial", "0.3.0")
	after.give_back()
	_is("and nothing is made up for whoever had no records", Store.new().read("noha-records") == "" and Store.new().read("noha-trial") == "")
	# A version to be tried
	DirAccess.remove_absolute(Store.TRIAL)
	var real := Store.new()
	real.write("noha-records", '{"free":2500,"competitive":4920}')
	real.write("noha-guide", "1")
	var untouched := FileAccess.get_file_as_string(FILE)
	var tried := Store.new(true)
	_is("a trial starts without a record, and with the rest", tried.read("noha-records") == "" and tried.read("noha-guide") == "1")
	tried.write("noha-records", '{"competitive":40}')
	tried.write("noha-step", "medium 3")
	var again := Store.new(true)
	_is("each time it opens, and remembers what it measured", again.read("noha-records") == "" and again.read("noha-step") == "medium 3")
	_is("and never touches the real data", FileAccess.get_file_as_string(FILE) == untouched and Records.new(Store.new().read("noha-records")).best("competitive") == 4920)
	DirAccess.remove_absolute(Store.TRIAL)
	DirAccess.remove_absolute(FILE)
	if FileAccess.file_exists(KEPT): DirAccess.rename_absolute(KEPT, FILE)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
