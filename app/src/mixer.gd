class_name Mixer
## How loud the player wants each sound. 100 is the volume it was mixed at.

const MAX := 150
## The sections of the settings, with the sounds of each one.
const GROUPS := [
	{ "title": "Noha", "sounds": [["barks", "Ladridos"], ["panting", "Jadeo"], ["paws", "Pasos"], ["pulls", "Jalones"]] },
	{ "title": "Ambiente", "sounds": [["music", "Música"], ["wind", "Viento"], ["boots", "Pasos del enano"], ["crashes", "Choques"]] },
]
const NAMES: Array[String] = ["barks", "panting", "paws", "pulls", "music", "wind", "boots", "crashes"]

var all := {}

## `saved`: what save() returned another day. Anything it does not understand stays at its default.
func _init(saved := "") -> void:
	reset()
	var old: Variant = JSON.parse_string(saved) if saved else null
	if not old is Dictionary: return
	for name in NAMES:
		var one: Variant = old.get(name)
		if one is Dictionary and one.get("volume") is float and is_finite(one.volume):
			set_volume(name, one.volume)
			mute(name, one.get("muted") is bool and one.muted)

func reset() -> void:
	for name in NAMES: all[name] = { "volume": 100.0, "muted": false }
func save() -> String: return JSON.stringify(all)
func volume(name: String) -> float: return all[name].volume
func muted(name: String) -> bool: return all[name].muted
func set_volume(name: String, value: float) -> void: all[name] = { "volume": clampf(value, 0, MAX), "muted": false }
func mute(name: String, on: bool) -> void: all[name].muted = on
## What the sound is multiplied by. Curved, because the ear notices proportions and not differences.
func gain(name: String) -> float: return 0.0 if all[name].muted else pow(all[name].volume / 100, 1.6)
