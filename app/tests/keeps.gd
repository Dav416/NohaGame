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
	var trial := Store.new()
	trial.write("noha-guide", "1")
	trial.write("noha-muted", "1")
	trial.write("noha-rewards", "won")
	trial.start_over("a")
	var after := Store.new()
	_is("a trial version starts from nothing", after.read("noha-records") == "" and after.read("noha-rewards") == "" and after.read("noha-guide") == "")
	_is("with the old records kept apart, and the settings as they were", after.read("noha-records-before") == "second" and after.read("noha-muted") == "1")
	after.write("noha-records", "third")
	after.start_over("a")
	_is("only the first time it opens", after.read("noha-records") == "third" and after.read("noha-records-before") == "second")
	DirAccess.remove_absolute(FILE)
	if FileAccess.file_exists(KEPT): DirAccess.rename_absolute(KEPT, FILE)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
