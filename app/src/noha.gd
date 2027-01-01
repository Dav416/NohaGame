class_name Noha extends Character
## The dog: how she walks, gallops, jumps, pants and lets her ears fly. See prototipo/src/noha.js. The other breeds move with the same bones.

## parts: how the names of its meshes start. ring: where the leash is tied, at rest. quick: strides for each of hers. size: how much its body rises with them, next to hers. tail_up: it is held high, and wags from side to side.
## seen: what the portraits frame, its head and chest. top: where its head ends from above. face: where its head is once it has turned back, from the place it had ahead of him. voice: how high it barks.
const BREEDS := {
	"noha": { "parts": "dog", "ring": Vector3(0, 1.045, -0.17), "quick": 1.0, "size": 1.0, "tail_up": false, "seen": AABB(Vector3(-0.16, 0.45, -1.02), Vector3(0.32, 0.91, 1.22)), "top": 1.28, "face": Vector3(0, 1.225, 1.242), "voice": 1.0 },
	"loki": { "parts": "loki", "ring": Vector3(0, 0.525, -0.17), "quick": 1.3, "size": 0.6, "tail_up": true, "seen": AABB(Vector3(-0.15, 0.22, -0.93), Vector3(0.30, 0.65, 1.10)), "top": 0.825, "face": Vector3(0, 0.740, 1.180), "voice": 1.22 },
}

const PANTS := 5.0 ## times a second that she breathes, out and in: as in the recording behind prototipo/src/pant.js

## Angle that swings under its own weight; `push` is an acceleration from outside.
class Swing:
	var stiff: float
	var drag: float
	var least: float
	var most: float
	var a := 0.0
	var v := 0.0
	func _init(p_stiff: float, p_drag: float, p_least: float, p_most: float) -> void:
		stiff = p_stiff; drag = p_drag; least = p_least; most = p_most
	func step(dt: float, push: float, target := 0.0) -> void:
		v += (-stiff * (a - target) - drag * v + push) * dt
		a += v * dt
		if a < least: a = least; v *= -0.25
		if a > most: a = most; v *= -0.25

class Ear:
	var side: String
	var way: int
	# The tip is softer and lags behind the root: that is what makes it bounce
	var lift: Array[Swing] = [Swing.new(210, 11, -0.12, 1.5), Swing.new(150, 8, -0.5, 1.0), Swing.new(110, 6.5, -0.7, 1.1)]
	var back: Array[Swing] = [Swing.new(120, 9, -1.0, 0.35), Swing.new(110, 8, -0.8, 0.5), Swing.new(90, 7, -0.8, 0.6)]
	func _init(p_side: String) -> void:
		side = p_side
		way = 1 if side == "R" else -1

const LEGS := [["hind", "L", 0.0, 0.0], ["hind", "R", 0.09, 0.5], ["fore", "L", 0.46, 0.25], ["fore", "R", 0.60, 0.75]] # its place in the gallop and in the walk
const REACH := { "hind": [-0.75, 0.35, -0.45, 0.2], "fore": [0.95, 0.35, -0.25, -0.2] } # stretched over an obstacle
const TUCK := { "hind": [0.75, -0.9, 0.7, -0.2], "fore": [0.35, 0.9, -1.5, -0.4] }

var breed := "noha"
var how: Dictionary ## its line in BREEDS
var phase := 0.0
var t := 0.0
var gallop := 0.0
var air := 0.0
var still := 0.0
var y := 0.0
var vy := 0.0
var lean := 0.0
var looks := 0.0
var ring := Vector3.ZERO ## where the leash is tied
var _head_y := 0.0
var _head_v := 0.0
var _warm := false
var _ears: Array[Ear] = [Ear.new("L"), Ear.new("R")]
var _tongue: Array[Swing] = [Swing.new(130, 9, -0.35, 0.9), Swing.new(95, 7, -0.5, 0.9)]
var _sway: Array[Swing] = [Swing.new(110, 8, -0.6, 0.6), Swing.new(80, 6, -0.7, 0.7)]

func _init(rig: Array, mat: Materials, p_breed := "noha") -> void:
	super(rig, self)
	breed = p_breed
	how = BREEDS[breed]
	var f := mat.furs(breed)
	_add(mat, "Body", f.coat); _add(mat, "Strap", mat.strap, false, false); _add(mat, "Vest", mat.vest, false, false); _add(mat, "Head", f.liver); _add(mat, "Jaw", f.liver)
	_add(mat, "Mouth", mat.mouth, false, false); _add(mat, "Tongue", f.tongue); _add(mat, "Nose", f.nose, true, false); _add(mat, "Eyes", f.eye, true, false); _add(mat, "Ears", f.ear, false, true, true)
	_add(mat, "Scarf", mat.scarf, false, false)
	if f.has("locks"): _add(mat, "Fringe", f.locks, false, false)

func _add(mat: Materials, part: String, material: ShaderMaterial, tiny := false, casts := true, double := false) -> void: put(mat, how.parts + part, material, tiny, casts, double)
func scarf(on: bool) -> void: show_part(how.parts + "Scarf", on)

func jump() -> void:
	if y <= 0:
		vy = 6.0
		y = 0.001
## Comes down early, to pass under a branch.
func drop() -> void:
	if y > 0: vy = minf(vy, -7)

## Joint angles of one leg. f: stride angle. Positive swings the limb forward.
static func _leg(kind: String, f: float, k: float) -> Array[float]:
	var s := sin(f)
	var v := maxf(0, cos(f))
	var back := maxf(0, -s)
	if kind == "hind": return [0.10 + 0.74 * s * k, (-0.75 * v + 0.42 * back) * k, (0.85 * v - 0.5 * back) * k, (-0.5 * v + 0.35 * back) * k]
	return [0.04 + 0.68 * s * k, (0.55 * v + 0.12 * maxf(0, s)) * k, -1.45 * v * k, (-0.6 * v + 0.3 * back) * k]

## dx: sideways speed. looks_to: what she looks at. turned: 0 to 1, facing back. tired: 0 to 1.
func update(dt: float, speed: float, at: Vector2, dx: float, turned: float, tired: float, looks_to: float) -> void:
	t += dt
	gallop = damp(gallop, smoothstep(2.2, 6.5, speed), 7, dt)
	still = damp(still, 1.0 if speed < 0.15 else 0.0, 6, dt)
	var g := gallop
	var move := 1 - still
	phase = fmod(phase + dt * lerpf(0.35 + speed * 0.62, 2.0 + speed * 0.065, g) * how.quick * move, 1)
	var f := phase * TAU

	if y > 0 or vy > 0:
		y += vy * dt
		vy -= 17 * dt
		if y <= 0:
			y = 0
			vy = 0
	air = damp(air, 1.0 if y > 0.05 else 0.0, 16, dt)
	var rising := clampf(0.5 + vy / 9, 0, 1)

	# Gallop: hind pair, then fore pair, each with a lead leg. Walk: four even beats
	var reach_out := 1 + 0.16 * smoothstep(11.0, 22.0, speed) # longer strides, not just quicker ones
	for l: Array in LEGS:
		var a := _leg(l[0], f + l[2] * TAU, reach_out)
		var b := _leg(l[0], f - l[3] * TAU, 0.42 * move)
		var from: Array = (TUCK if l[0] == "hind" else REACH)[l[0]]
		var to: Array = (REACH if l[0] == "hind" else TUCK)[l[0]]
		for i in 4:
			var splay: float = (1 if l[1] == "R" else -1) * 0.05 * tired if i == 0 else 0.0
			turn(l[0] + str(i + 1) + l[1], lerpf(lerpf(b[i], a[i], g), lerpf(from[i], to[i], rising), air), 0, splay)

	# The spine bends and stretches with every stride; that is where the power reads
	var flex := sin(f) * g * (1 - air)
	var bob := sin(f + 2.1)
	var pant := sin(t * TAU * PANTS) * tired
	var pitch := air * (vy * 0.075)
	lean = damp(lean, clampf(dx * 0.055, -0.4, 0.4), 9, dt)
	shift("hips", (-0.035 * g + 0.055 * bob * g + 0.012 * sin(f * 2) * (1 - g) * move + pant * 0.004) * how.size)
	turn("hips", 0.15 * flex + pitch + 0.03 * bob * g, -lean * 0.3, -lean * 0.45)
	turn("chest", -0.27 * flex + pant * 0.012, -lean * 0.5, 0)
	stretch("chest", Vector3.ONE * (1 + pant * 0.016))
	looks = damp(looks, clampf(looks_to, -0.7, 0.7), 6, dt)
	var reach := -0.30 * g # neck stretched towards the prey
	turn("neck", 0.20 * flex + reach - 0.08 * tired + 0.05 * sin(f * 2) * (1 - g) * move, -looks * 0.5 - lean * 0.3, 0)
	turn("head", 0.10 * flex - reach * 0.75 - pitch * 0.6 + pant * 0.035 - 0.02 - 0.10 * tired, -looks * 0.6, looks * 0.12 + 0.07 * sin(t * 0.9) * tired)
	turn("jaw", -(0.10 + 0.16 * g + (0.26 + 0.07 * sin(t * TAU * PANTS)) * tired))
	var wag := sin(t * (11 if tired else 15))
	if how.tail_up: # the faster, the lower behind
		turn("tail1", 0.45 * g + 0.12 * flex, 0, wag * lerpf(0.22, 0.10, g) * (1 + tired))
		turn("tail2", 0.25 * g + 0.15 * flex, 0, wag * 0.26)
	else:
		turn("tail1", 0.25 * g + 0.12 * flex, wag * lerpf(0.28, 0.12, g) * (1 + tired), 0)
		turn("tail2", 0.15 * flex, wag * 0.3, 0)

	position = Vector3(at.x, y, at.y)
	rotation.y = PI * turned - lean * 0.9 * (1 - turned)
	_bounce(dt, speed, dx, tired)
	ring = place("chest", how.ring)

func _bounce(dt: float, speed: float, dx: float, tired: float) -> void:
	var up := bone_at("head").origin.y
	var v := (up - _head_y) / dt if dt > 0 else 0.0
	var acc := (v - _head_v) / dt if dt > 0 and _warm else 0.0
	_warm = true
	_head_y = up
	_head_v = v
	acc = clampf(acc, -45, 45)
	var n := maxi(1, ceili(dt / 0.006))
	var h := dt / n
	var wind := minf(1, speed / 12)
	# The tongue flaps with the head, trails to the side in turns, and pumps in and out while she pants
	var pump := sin(t * TAU * PANTS) * tired
	for i in n:
		for j in 2:
			_tongue[j].step(h, -acc * [2.2, 2.8][j], -0.22 * wind + 0.10 * pump)
			_sway[j].step(h, -dx * [7, 9][j] + sin(t * 13 + j) * 5 * wind, 0.10 * sin(t * 2.3) * tired)
	for j in 2: turn("tongue%d" % (j + 1), _tongue[j].a, 0, _sway[j].a)
	stretch("tongue1", Vector3(1, 1 + 0.10 * pump, 1))
	for e in _ears:
		var side := 1 + e.way * 0.16 # both ears never move exactly alike
		for i in n:
			for j in 3:
				# Head goes down: ears are left behind in the air, and flap back down with the next push
				var fall := cos(e.lift[0].a * 0.6)
				e.lift[j].step(h, -acc * [6.5, 5.0, 4.5][j] * side * fall - e.way * dx * 6, 0.10 * wind)
				e.back[j].step(h, acc * [1.6, 1.4, 1.2][j] * side + sin(t * 31 + j + e.way) * 9 * wind, -[0.34, 0.16, 0.12][j] * wind)
		for j in 3: turn("ear%d%s" % [j + 1, e.side], e.back[j].a, 0, e.way * e.lift[j].a)
