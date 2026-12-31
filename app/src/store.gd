class_name Store
## What the game remembers, under the same names as in the prototype.

const FILE := "user://noha.cfg"
var _file := ConfigFile.new()
var _unsaved := false # the last time failed: whatever comes next tries again

func _init() -> void: _file.load(FILE) # the first time there is none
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
	var failed := _file.save(FILE + ".new")
	if not failed: failed = DirAccess.rename_absolute(FILE + ".new", FILE)
	_unsaved = failed != OK
	if failed: push_error("Not saved: " + error_string(failed))
