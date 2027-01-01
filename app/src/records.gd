class_name Records
## The furthest the player has got in each endless mode, in whole metres.

var all := {}

## `saved`: what save() returned another day. Anything strange counts as no record.
func _init(saved := "") -> void:
	var old: Variant = JSON.parse_string(saved) if saved else null
	for mode in Rules.ENDLESS:
		var m: Variant = old.get(mode) if old is Dictionary else null
		all[mode] = maxi(0, floori(m)) if m is float and is_finite(m) else 0

func save() -> String: return JSON.stringify(all)
func best(mode: String) -> int: return all.get(mode, 0)
## The furthest among the modes that win the goals of that shelf. See Rewards.SHELF.
func furthest(shelf: String) -> int:
	var most := 0
	for mode: String in all: if Rewards.SHELF.get(mode, "") == shelf: most = maxi(most, all[mode])
	return most

## Keeps the metres if they are the most so far. True when they are.
func beat(mode: String, metres: float) -> bool:
	var m := floori(metres)
	if not all.has(mode) or m <= all[mode]: return false
	all[mode] = m
	return true
