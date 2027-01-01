class_name Gnome extends Character
## The walker at the other end of the leash. See prototipo/src/gnome.js.

var body: Node3D ## pivots at the feet
var hand := Vector3.ZERO ## where he holds the leash
var phase := 0.0
var air := 0.0
var _rise := 0.0 # in a jump, from 1, as he takes off, to -1, as he lands
var _feet := 0.0
var low := 0.0
var fallen := 0.0
var _torn := 0.0
var _torn_dir := 1
var _strain := 0.0
var _t := 0.0
var _trip := 0.0
var _side := 0.0
var _aim := 0.0
var _hat := 0.0
var _hat_v := 0.0
var _last_y := 0.0
var _last_v := 0.0
var _warm := false

func _init(rig: Array, mat: Materials) -> void:
	body = Node3D.new()
	super(rig, body)
	put(mat, "gnCoat", mat.coat_cloth); put(mat, "gnLeather", mat.leather, false, false); put(mat, "gnPants", mat.pants); put(mat, "gnBoots", mat.boots)
	put(mat, "gnSkin", mat.skin); put(mat, "gnHat", mat.hat); put(mat, "gnHair", mat.hair, false, false)

func hit() -> void: _trip = 1
## Ripped off his feet towards dir (-1 or 1).
func tear(dir: int) -> void:
	_torn = 1
	_torn_dir = dir

## at: x, y and z of his feet. pull: towards where she pulls, or 0.
func update(dt: float, speed: float, at: Vector3, dx: float, ducking: bool, pull: int, dog_x: float, lost: bool) -> void:
	_t += dt
	var run := smoothstep(1.8, 6.0, speed)
	var move := smoothstep(0.05, 0.6, speed)
	phase = fmod(phase + dt * lerpf(0.5 + speed * 0.75, 2.7 + speed * 0.07, run) * move, 1)
	air = damp(air, 1.0 if at.y > 0.04 else 0.0, 18, dt)
	if dt > 0: _rise = damp(_rise, clampf((at.y - _feet) / dt / Rules.JUMP_SPEED, -1, 1), 30, dt)
	_feet = at.y
	var tuck := 1 - _rise * _rise # he pushes, gathers his legs, and reaches for the ground: still, he would look stuck in the air
	low = damp(low, 1.0 if ducking else 0.0, 20, dt)
	_trip = maxf(0, _trip - dt * 1.25)
	_torn = maxf(0, _torn - dt * 1.7)
	_strain = damp(_strain, pull, 14, dt) # leaning against her while she pulls
	# Snaps over at once, then staggers back upright
	var fling := sin(minf(1, (1 - _torn) * 5) * PI / 2) * pow(_torn, 0.8) if _torn > 0 else 0.0
	var thrown := fling * _torn_dir
	_side = damp(_side, clampf(dx * 0.07, -0.55, 0.55), 12, dt)
	fallen = damp(fallen, 1.0 if lost else 0.0, 6, dt)
	_aim = damp(_aim, clampf((dog_x - at.x) * 0.22, -0.6, 0.6), 8, dt)
	var f := phase * TAU
	var stride := lerpf(0.42, 1.0, run) * move
	var wob := sin(_t * 24) * maxf(_trip, _torn * 0.55)
	var down := maxf(fallen, 0)

	for side: String in ["L", "R"]:
		var k := 1 if side == "R" else -1
		var g := f + (PI if side == "R" else 0.0)
		var hip := 0.18 * run + 0.85 * sin(g) * stride
		var knee := -1.25 * maxf(0, cos(g)) * stride - 0.1
		hip = lerpf(hip, lerpf(0.4, 1.0, tuck) + k * lerpf(0.55, 0.2, tuck), air); knee = lerpf(knee, lerpf(-0.5, -1.4, tuck), air) # knees up
		hip = lerpf(hip, 1.75 + 0.25 * sin(g), low); knee = lerpf(knee, -2.25, low) # squatting, with quick little steps
		hip = lerpf(hip, -0.15 + sin(_t * 9 + k) * 0.12, down); knee = lerpf(knee, -0.5 - 0.3 * k, down)
		hip = lerpf(hip, 0.5 + 0.9 * sin(_t * 26 + k * 1.6), fling); knee = lerpf(knee, -0.9 + 0.6 * cos(_t * 26 + k), fling) # feet scrambling for the ground
		turn("leg1" + side, hip, 0, k * (0.06 + 0.22 * air + 0.35 * _trip + 0.42 * low))
		turn("leg2" + side, knee)
		# Arms are locked on the leash and get yanked by it
		var jerk := sin(f * 2 + 0.6) * 0.10 * run
		var arm := lerpf(0.22 * run + jerk + (0.25 + 0.3 * _rise) * air + 0.35 * low, 0.75, fling)
		turn("arm1" + side, lerpf(arm, 1.35, down) + wob * 0.3, 0, k * (0.10 * run + 0.5 * _trip * absf(wob)))
		turn("arm2" + side, lerpf(0.10 * run - jerk * 0.5, 0.5, down))
	# Leaning back against the pull; bent forward while ducking
	var brace := 0.20 * run * (1 - low)
	shift("pelvis", 0.030 * absf(sin(f)) * stride - 0.27 * low)
	turn("pelvis", -0.12 * low, 0.12 * sin(f) * stride, 0.06 * sin(f) * stride)
	turn("spine", -1.15 * low + wob * 0.12, -_aim, wob * 0.25)
	turn("ghead", 0.75 * low - 0.10 * run + 0.15 * air + 0.7 * down, -_aim * 0.5, wob * 0.35)
	var drag := down * minf(1, speed / 6) if lost else 0.0 # dragged along the path, he bounces on every tile
	body.rotation = Vector3(lerpf(brace, -1.48, down) + 0.25 * _trip * (1 - down), 0, -_side + wob * 0.10 - thrown * 0.85 + _strain * 0.22 + 0.16 * sin(_t * 11) * drag)
	position = Vector3(at.x, at.y + 0.13 * down + 0.2 * fling * (1 - down) + 0.10 * absf(sin(_t * 13)) * drag, at.z)
	rotation.y = _side * -0.35 - thrown * 0.7

	# Floppy hat
	var y := bone_at("ghead").origin.y
	var v := (y - _last_y) / dt if dt > 0 else 0.0
	var acc := clampf((v - _last_v) / dt, -40, 40) if _warm and dt > 0 else 0.0
	_warm = true
	_last_y = y
	_last_v = v
	for i in 4:
		_hat_v += (-120 * (_hat - 0.16 * run) - 9 * _hat_v - acc * 3.2) * (dt / 4)
		_hat = clampf(_hat + _hat_v * (dt / 4), -0.5, 0.9)
	turn("hat1", _hat * -0.45 + 0.55 * low, 0, _side * 0.4)
	turn("hat2", _hat * -0.9 + 0.75 * low, 0, _side * 0.8 + 0.08 * sin(_t * 13) * run)
	hand = place("arm2R", Vector3(-0.02, 0.735, -0.345))
