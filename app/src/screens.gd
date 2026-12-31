class_name Screens extends Control
signal gone
signal left
signal paused
signal mode_chosen(k: String)
signal quality_chosen(k: String)
signal defaults_asked
var kind := "free"
var humming := true
func _init(_s: GameSound, _st: Store) -> void: pass
func arrange(s: Vector2, _dpr: float) -> void: size = s
func loading(_k: float) -> void: pass
func say(_t: String, _b: String) -> void: pass
func panel(_a: String, _b: String, _c: String, _m: String, _r := false) -> void: pass
func ready_to_play(_q: bool) -> void: pass
func open_guide() -> void: pass
func hide_panel() -> void: pass
func busy(_on: bool) -> void: pass
func show_quality(_p: String) -> void: pass
func triumph(_t: String) -> void: pass
func call_out(_t: String) -> void: pass
func play(_r: bool) -> void: pass
func hearts(_hp: int) -> void: pass
func menu() -> void: pass
func settings_open() -> bool: return false
func guide_open() -> bool: return false
func close_sheet() -> bool: return false
func set_sound(_on: bool) -> void: pass
func hurt() -> void: pass
func bone(_s: String, _n: int) -> void: pass
func swell(_n: String) -> void: pass
func lose_piece(_n: int) -> void: pass
func tug(_d: int) -> void: pass
func quiet() -> void: pass
func progress(_k: float) -> void: pass
func metres(_m: int) -> void: pass
func room() -> Dictionary: return { "left": -0.9, "right": 0.9, "bottom": 1 - (2 * (572.0 - 8)) / 800, "top": 0.9 }
