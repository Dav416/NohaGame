class_name Framing
## Where to stand to see something whole in a part of the screen, and the glow of who cannot be hurt: only numbers.

## The closest place from which every point falls inside a window of the screen, without turning the camera.
## right, up, ahead: the directions of the camera. window: left, right, bottom, top, from -1 to 1 across the screen. fov: degrees from top to bottom.
static func stand_at(points: Array[Vector3], right: Vector3, up: Vector3, ahead: Vector3, window: Dictionary, fov: float, aspect: float) -> Vector3:
	var tall := tan(deg_to_rad(fov) / 2)
	var wide := tall * aspect
	var x := _side(points, ahead, right, window.left * wide, window.right * wide)
	var y := _side(points, ahead, up, window.bottom * tall, window.top * tall)
	var depth := minf(x[0], y[0])
	var at := func(s: Array) -> float: return (s[1] + s[3] * depth + s[2] + s[4] * depth) / 2
	return right * at.call(x) + up * at.call(y) + ahead * depth

static func _side(points: Array[Vector3], ahead: Vector3, axis: Vector3, from: float, to: float) -> Array:
	var low := INF
	var high := -INF
	for p in points:
		low = minf(low, p.dot(axis) - from * p.dot(ahead))
		high = maxf(high, p.dot(axis) - to * p.dot(ahead))
	return [(low - high) / (to - from), low, high, from, to]

## More than three flashes a second can harm people sensitive to light.
const BLINKS := 3
## How much the gnome glows, from 0 to 1, with `left` seconds in which nothing can hurt him. calm: a steady glow, for whoever asked for less motion.
static func blink(left: float, calm: bool) -> float:
	if left <= 0: return 0
	return 0.6 if calm else 0.5 - 0.5 * cos((1 - left / Rules.SAFE_TIME) * BLINKS * TAU)
