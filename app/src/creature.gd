class_name Creature extends Node3D
## An animal that crosses the path, or that Noha chases, in a few pieces that swing. The models are made by tools/dangers.mjs and look at -z.

## body: how big. limbs: [mesh, place, how much it swings, when in the stride], once for each side. tail: [mesh, place]. pace: strides for each metre. hops: whether it goes in leaps.
const KINDS := {
	"fox": { "size": 1.12, "limbs": [["foxFore", Vector3(0.068, 0.42, -0.205), 0.75, 0.0], ["foxHind", Vector3(0.066, 0.435, 0.235), 0.75, 0.5]], "tail": ["foxTail", Vector3(0, 0.49, 0.345)], "pace": 0.95, "hops": 0.05 },
	"duck": { "size": 1.75, "limbs": [["duckFoot", Vector3(0.052, 0.143, 0.03), 0.8, 0.0]], "wing": ["duckWing", Vector3(0.112, 0.285, -0.06)], "pace": 2.2, "hops": 0.0 },
	"frog": { "size": 1.95, "limbs": [["frogHind", Vector3(0.105, 0.115, 0.145), 0.0, 0.0], ["frogFore", Vector3(0.100, 0.135, -0.125), 0.0, 0.0]], "pace": 0.62, "hops": 0.42 },
	"hen": { "size": 1.6, "limbs": [["henFoot", Vector3(0.050, 0.143, 0.02), 0.85, 0.0]], "wing": ["henWing", Vector3(0.108, 0.295, -0.06)], "pace": 2.2, "hops": 0.03 },
	"goat": { "size": 1.05, "limbs": [["goatFore", Vector3(0.082, 0.545, -0.225), 0.7, 0.0], ["goatHind", Vector3(0.080, 0.545, 0.250), 0.7, 0.5]], "pace": 0.8, "hops": 0.10 },
	"raccoon": { "size": 1.4, "limbs": [["raccoonFore", Vector3(0.072, 0.210, -0.165), 0.8, 0.0], ["raccoonHind", Vector3(0.080, 0.210, 0.165), 0.8, 0.5]], "tail": ["raccoonTail", Vector3(0, 0.300, 0.265)], "pace": 1.3, "hops": 0.05 },
}

var kind: String
var _how: Dictionary
var _limbs: Array = [] # [node, side, what it is]
var _wings: Array = []
var _tail: Node3D
var _last := INF
var _phase := 0.0
var _going := 0.0
var _fled := 0.0

## solid: World._solid, which knows how to cast shadows.
func _init(p_kind: String, solid: Callable, material: ShaderMaterial) -> void:
	kind = p_kind
	_how = KINDS[kind]
	scale = Vector3.ONE * _how.size
	solid.call(self, kind + "Body", material)
	for side: int in [-1, 1]:
		for l: Array in _how.limbs: _limbs.append([_piece(l[0], l[1], side, solid, material), side, l])
		if _how.has("wing"): _wings.append([_piece(_how.wing[0], _how.wing[1], side, solid, material), side])
	if _how.has("tail"): _tail = _piece(_how.tail[0], _how.tail[1], 1, solid, material)

func _piece(mesh: String, at: Vector3, side: int, solid: Callable, material: ShaderMaterial) -> Node3D:
	var g := Node3D.new()
	g.position = Vector3(at.x * side, at.y, at.z)
	g.scale.x = side
	solid.call(g, mesh, material)
	add_child(g)
	return g

## Runs ahead of her, one leap at a time. hop: how high it is now. way: what Flight.plan says of its leap, and of how much it crouches to pass under a branch.
func flee(t: float, at: Vector3, hop: float, way: Dictionary) -> void:
	var low: float = way.low
	var air: float = way.air
	position = at + Vector3(0, hop, 0)
	scale.y = _how.size * (1 - 0.22 * low)
	var f := t * 22 # a whole stride for each leap of Main._prey
	rotation = Vector3(0.10 * cos(f) * (1 - low) * (1 - air) + way.pitch, 0, 0)
	for l: Array in _limbs:
		var leaps: float = 0.9 if l[2][3] == 0.0 else lerpf(-1.0, 0.5, way.gone) # the fore legs reach ahead; the hind ones push, and come under it to land
		l[0].rotation.x = lerpf(sin(f + TAU * l[2][3] + (0.5 if l[1] > 0 else 0.0)) * minf(1.0, l[2][2] * 1.15), leaps, air)
	if _tail: _tail.rotation = Vector3(-0.30 + 0.12 * sin(f + 1), 0.16 * sin(t * 5), 0)
## Still, to be looked at.
func pose(t: float, at: Vector3) -> void:
	position = at
	scale.y = _how.size
	rotation = Vector3.ZERO
	for l: Array in _limbs: l[0].rotation.x = 0
	if _tail: _tail.rotation = Vector3(-0.15 + 0.05 * sin(t * 1.3), 0.25 * sin(t * 2.1), 0)

## Where it is across the path: from the plants beside it to the lane at `x`. At an even pace: once in the lane, he hides it from who plays.
static func across(from: int, x: float, come: float) -> float: return lerpf(from * 5.6, x, 1 - pow(1 - come, 1.1))

## come: from 0, out of the path on the side `from`, to 1, still in the lane at `x`. hit: he ran into it, and it leaps away, unharmed.
func update(dt: float, t: float, from: int, x: float, come: float, hit: bool) -> void:
	if hit: _fled += dt
	var at := across(from, x, come) - from * 7.0 * _fled
	visible = come > 0
	var step: float = absf(at - _last) if _last < INF else 0.0
	_last = at
	_phase += step * _how.pace
	_going = Character.damp(_going, 1.0 if step > 0.003 else 0.0, 12, dt)
	var f := _phase * TAU
	var leap: float = absf(sin(f / 2)) * _how.hops * _going
	position.x = at
	position.y = leap + (sin(minf(1, _fled * 2.2) * PI) * 0.75 if hit else 0.0)
	var alert := (1 - _going) * smoothstep(0.9, 1.0, come)
	rotation.y = from * (PI / 2 + 0.75 * alert) # it stops and turns to look at who comes
	rotation.z = 0.0
	for l: Array in _limbs:
		var o: Node3D = l[0]
		if kind == "frog": # legs stretch behind in the air and fold on the ground
			var out: float = leap / _how.hops
			o.rotation.x = (1.15 if l[2][0] == "frogHind" else -0.7) * out
			continue
		o.rotation.x = sin(f + TAU * l[2][3] + (PI if l[1] > 0 else 0.0)) * l[2][2] * _going
	var body := sin(f) * _going
	match kind:
		"duck", "hen":
			rotation.z = 0.14 * body # it waddles
			var flap := 0.25 * _going * absf(body) + (0.9 + 0.7 * sin(t * 45) if hit else 0.0)
			for w: Array in _wings: w[0].rotation.z = w[1] * flap
		"fox", "raccoon": _tail.rotation = Vector3(-0.25 * _going + 0.12 * alert, 0.22 * sin(t * 3.1) + 0.18 * body, 0)
		"frog": rotation.x = 0.35 * cos(f / 2) * signf(sin(f / 2)) * _going
