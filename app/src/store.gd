class_name Store
## What the game remembers, under the same names as in the prototype.

const FILE := "user://noha.cfg"
const TRIAL := "user://noha-prueba.cfg"
var _path := FILE
var _file := ConfigFile.new()
var _unsaved := false # the last time failed: whatever comes next tries again

## A version made to be tried keeps its own copy, so the real records are never touched, and has no record each time it opens: it is easy to beat again.
func _init(trial := OS.has_feature("trial")) -> void:
	if not trial:
		_file.load(FILE) # the first time there is none
		return
	_path = TRIAL
	if _file.load(TRIAL) != OK: _file.load(FILE)
	for key: String in ["noha-records", "noha-records-before", "noha-trial"]:
		if _file.has_section_key("noha", key): _file.erase_section_key("noha", key)
func read(key: String) -> String: return _file.get_value("noha", key, "")
func write(key: String, value: String) -> void:
	if not _unsaved and _file.has_section_key("noha", key) and read(key) == value: return # the disk of a phone is slow, and this is called on setting out
	_file.set_value("noha", key, value)
	_save()
func forget(key: String) -> void:
	if _file.has_section_key("noha", key): _file.erase_section_key("noha", key)
	_save()
## The versions 0.3.0 to 0.3.3, made to be tried, put the old records apart to start from nothing. They come back, and the best of each mode stays. The copy is not erased: nothing can be lost here.
func give_back() -> void:
	if not read("noha-trial"): return
	if read("noha-records-before"):
		var now := Records.new(read("noha-records"))
		var before := Records.new(read("noha-records-before"))
		for mode: String in before.all: now.beat(mode, before.best(mode))
		write("noha-records", now.save())
	forget("noha-trial")
## Apart, and then in its place: if the phone closes the game halfway, the records are still in the old one.
func _save() -> void:
	var failed := _file.save(_path + ".new")
	if not failed: failed = DirAccess.rename_absolute(_path + ".new", _path)
	_unsaved = failed != OK
	if failed: push_error("Not saved: " + error_string(failed))
