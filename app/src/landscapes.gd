class_name Landscapes
## Which landscape each metre of the run belongs to, and how each one looks. Nothing here touches the rules: the path is the same whatever it looks like.

const EVERY := 600.0 # metres of each landscape: a whole number of stretches of trees (see Strip)
static var ROUTE: Array[String] = ["autumn", "snow", "spring"] # and then again from the first one. Tests may ask for another one with --route
const WAY_IN := [60.0, 40.0] # metres before and after the border in which the light and the air change

## land, soil: pictures of what is far and of what covers the ground. worn: tone of the patches of the ground. trees: their grove, see World._plant().
## sun, bounce, ground, sky: the light that comes from each. fog: colour and thickness of the air. glow: around the sun. dust: what the feet raise.
## drop: how much more the ground falls on the left. snow: whether it lies there. shade: whose trees darken the ground, "autumn", "pines" or "none". fresh: whether leaves are green, and petals fall instead of leaves.
## dim: what is left of the lights that are painted or always on. lamps: how much those of the path light.
## heaven: see sky.gdshader. air: colours of a clear sky, for heaven 2.
const LOOKS := {
	"autumn": {
		"land": "valley", "soil": "fallen", "worn": Vector3(0.80, 0.60, 0.50), "trees": "autumn", "shade": "autumn", "snow": 0.0, "fresh": 0.0, "heaven": 0,
		"sun": Vector3(5.2, 3.744, 2.236), "bounce": Vector3(1.15, 0.989, 0.805), "ground": Vector3(0.36, 0.27, 0.15), "sky": Vector3(0.62, 0.74, 1),
		"fog": Vector4(0.80, 0.60, 0.46, 0.0085), "glow": Vector3(1, 0.72, 0.42), "dust": Vector3(0.85, 0.62, 0.42),
	},
	"snow": {
		"land": "winter", "soil": "fallen", "worn": Vector3(0.80, 0.60, 0.50), "trees": "pines", "shade": "pines", "snow": 1.0, "fresh": 0.0, "heaven": 1,
		"sun": Vector3(3.9, 3.24, 2.57), "bounce": Vector3(0.85, 0.94, 1.05), "ground": Vector3(0.55, 0.60, 0.72), "sky": Vector3(0.62, 0.74, 1),
		"fog": Vector4(0.77, 0.80, 0.86, 0.0145), "glow": Vector3(0.8, 0.66, 0.5), "dust": Vector3(0.90, 0.94, 1),
	},
	"spring": {
		"land": "lake", "soil": "meadow", "worn": Vector3(0.86, 0.80, 0.55), "drop": 0.42, "trees": "spring", "shade": "autumn", "snow": 0.0, "fresh": 1.0, "heaven": 2,
		"sun": Vector3(5.0, 4.35, 3.35), "bounce": Vector3(1.05, 1.06, 1.02), "ground": Vector3(0.34, 0.42, 0.22), "sky": Vector3(0.62, 0.76, 1),
		"fog": Vector4(0.52, 0.68, 0.88, 0.0042), "glow": Vector3(0.34, 0.28, 0.19), "dust": Vector3(0.80, 0.72, 0.58),
		"air": [Color(0.74, 0.87, 0.97, 0), Color(0.16, 0.44, 0.82, 0), Color(0.25, 0.20, 0.10, 14), Color(0.98, 0.98, 1, 0.92)],
	},
	# Ready, but out of the route until the user sees them
	"village": {
		"land": "hills", "soil": "meadow", "worn": Vector3(0.80, 0.76, 0.62), "trees": "village", "shade": "none", "snow": 0.0, "fresh": 0.0, "heaven": 2,
		"sun": Vector3(1.25, 1.35, 1.75), "bounce": Vector3(0.72, 0.78, 1.0), "ground": Vector3(0.16, 0.16, 0.20), "sky": Vector3(0.36, 0.46, 0.80), "dim": Vector3(0.62, 0.69, 0.92), "lamps": 0.9,
		"fog": Vector4(0.14, 0.18, 0.35, 0.0070), "glow": Vector3(0.30, 0.20, 0.20), "dust": Vector3(0.34, 0.33, 0.40),
		"air": [Color(0.36, 0.41, 0.62, 0.07), Color(0.04, 0.11, 0.35, 0), Color(0.24, 0.14, 0.10, 10), Color(0.31, 0.34, 0.52, 0.65)],
	},
	"mountain": {
		"land": "clouds", "soil": "scree", "worn": Vector3(0.82, 0.78, 0.74), "drop": 0.62, "trees": "rocks", "shade": "none", "snow": 0.0, "fresh": 0.0, "heaven": 2,
		"sun": Vector3(4.7, 4.15, 3.45), "bounce": Vector3(1.0, 1.05, 1.12), "ground": Vector3(0.40, 0.38, 0.36), "sky": Vector3(0.62, 0.77, 1),
		"fog": Vector4(0.62, 0.72, 0.88, 0.0060), "glow": Vector3(0.36, 0.32, 0.26), "dust": Vector3(0.78, 0.74, 0.68),
		"air": [Color(0.70, 0.82, 0.95, 0), Color(0.13, 0.34, 0.70, 0), Color(0.24, 0.20, 0.13, 16), Color(0.95, 0.97, 1, 0.75)],
	},
	"night": {
		"land": "city", "soil": "fallen", "worn": Vector3(0.80, 0.60, 0.50), "trees": "autumn", "shade": "autumn", "snow": 0.0, "fresh": 0.0, "heaven": 2,
		"sun": Vector3(0.95, 1.22, 1.75), "bounce": Vector3(0.48, 0.58, 0.82), "ground": Vector3(0.10, 0.12, 0.19), "sky": Vector3(0.22, 0.31, 0.58), "dim": Vector3(0.36, 0.46, 0.70), "lamps": 1.0,
		"fog": Vector4(0.030, 0.045, 0.100, 0.0075), "glow": Vector3(0.10, 0.14, 0.24), "dust": Vector3(0.20, 0.20, 0.26),
		"air": [Color(0.17, 0.21, 0.36, 0.16), Color(0.025, 0.045, 0.13, 0), Color(0.20, 0.24, 0.34, 60), Color(0.20, 0.23, 0.34, 0.55)],
	},
}

## The start of the run always belongs to the first one, also behind the walker.
static func at(metres: float) -> String: return ROUTE[posmod(floori(maxf(0, metres) / EVERY), ROUTE.size())]

## The nearest border: its metre, the landscapes before and after it, and how much of the light belongs to the one after, from 0 to 1.
## In the middle of a landscape the next border takes over, and nobody can tell: from there only that landscape is in sight.
static func border(metres: float) -> Dictionary:
	var k := maxi(1, roundi(metres / EVERY))
	return { "at": k * EVERY, "here": ROUTE[posmod(k - 1, ROUTE.size())], "there": ROUTE[posmod(k, ROUTE.size())], "light": smoothstep(k * EVERY - WAY_IN[0], k * EVERY + WAY_IN[1], metres) }

## The nearest piece of a landscape: where it starts and ends, and how much of its light there is at that metre, from 0 to 1. route: another one, for tests.
static func piece(name: String, metres: float, route := ROUTE) -> Dictionary:
	var turn := EVERY * route.size()
	var start := route.find(name) * EVERY
	var middle := start + EVERY / 2
	var from := start + maxf(0, floorf((metres - middle) / turn + 0.5)) * turn
	var to := from + EVERY
	return { "from": from, "to": to, "light": smoothstep(from - WAY_IN[0], from + WAY_IN[1], metres) * (1 - smoothstep(to - WAY_IN[0], to + WAY_IN[1], metres)) }
