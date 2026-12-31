class_name Meter extends Label
## Only in trial builds (the feature "trial" of the export) or with --meter: how smoothly the last run went on that phone, apart for the moments with something of the new dangers in sight.
## It is shown when the game pauses or ends, to be photographed, and is not part of the game.

const SLOW := 25.0 # ms: a frame that is seen to stick
const FAR := 45.0 # metres at which a danger is already drawn
const TYPES := ["fall", "slip", "cross"]

var _all := {} # "plain" or the danger: [frames, ms, slow ones, the worst]
var _minutes: Array = [] # [frames, ms] of each minute: it tells whether the phone gets slower as it warms up

static func wanted(args: Dictionary) -> bool: return OS.has_feature("trial") or args.has("meter")

func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	position = Vector2(12, 40)
	z_index = 100
	add_theme_font_size_override("font_size", 22)
	add_theme_color_override("font_outline_color", Color.BLACK)
	add_theme_constant_override("outline_size", 8)
	visible = false

func clear() -> void:
	_all.clear()
	_minutes.clear()

func frame(ms: float, game: Rules, seconds: float) -> void:
	var seen := "plain"
	for r in game.rows:
		if r.type in TYPES and r.z - game.dist < FAR and r.z > game.dist - 4:
			seen = r.look
			break
	var a: Array = _all.get_or_add(seen, [0, 0.0, 0, 0.0])
	a[0] += 1
	a[1] += ms
	if ms > SLOW: a[2] += 1
	a[3] = maxf(a[3], ms)
	while _minutes.size() <= int(seconds / 60): _minutes.append([0, 0.0])
	var m: Array = _minutes[int(seconds / 60)]
	m[0] += 1
	m[1] += ms

func report(about: String) -> String:
	var lines := PackedStringArray(["PRUEBA " + about])
	for k: String in _all:
		var a: Array = _all[k]
		lines.append("%s: %d fps, %.1f %% lentos, peor %d ms" % ["sin peligros" if k == "plain" else k, roundi(1000 * a[0] / a[1]), 100.0 * a[2] / a[0], roundi(a[3])])
	lines.append("por minuto: " + " ".join(_minutes.filter(func(m: Array) -> bool: return m[0] > 0).map(func(m: Array) -> String: return str(roundi(1000 * m[0] / m[1])))))
	return "\n".join(lines)
