class_name Store
## What the game remembers, under the same names as in the prototype.

const FILE := "user://noha.cfg"
var _file := ConfigFile.new()

func _init() -> void: _file.load(FILE) # the first time there is none
func read(key: String) -> String: return _file.get_value("noha", key, "")
func write(key: String, value: String) -> void:
	_file.set_value("noha", key, value)
	_save()
func forget(key: String) -> void:
	if _file.has_section_key("noha", key): _file.erase_section_key("noha", key)
	_save()
## Apart, and then in its place: if the phone closes the game halfway, the records are still in the old one.
func _save() -> void:
	var failed := _file.save(FILE + ".new")
	if not failed: failed = DirAccess.rename_absolute(FILE + ".new", FILE)
	if failed: push_error("Not saved: " + error_string(failed))
