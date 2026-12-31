class_name Landscapes
## Which landscape each metre of the run belongs to. Nothing here touches the rules: the path is the same whatever it looks like.

const EVERY := 600.0 # metres of each landscape: a whole number of stretches of trees (see Strip)
const ROUTE: Array[String] = ["autumn", "snow"] # and then again from the first one
const WAY_IN := [60.0, 40.0] # metres before and after the border in which the light and the air change

## The start of the run always belongs to the first one, also behind the walker.
static func at(metres: float) -> String: return ROUTE[posmod(floori(maxf(0, metres) / EVERY), ROUTE.size())]

## The nearest piece of a landscape: where it starts and ends, and how much of its light there is at that metre, from 0 to 1.
static func piece(name: String, metres: float) -> Dictionary:
	var turn := EVERY * ROUTE.size()
	var start := ROUTE.find(name) * EVERY
	var middle := start + EVERY / 2
	var from := start + maxf(0, floorf((metres - middle) / turn + 0.5)) * turn
	var to := from + EVERY
	return { "from": from, "to": to, "light": smoothstep(from - WAY_IN[0], from + WAY_IN[1], metres) * (1 - smoothstep(to - WAY_IN[0], to + WAY_IN[1], metres)) }
