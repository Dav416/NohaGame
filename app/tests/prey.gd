extends SceneTree
## That the animal that is chased goes around, over or under what is on the path, and never through it: points of the real meshes against its body, in every landscape.
## And that its leaps are whole arcs: it never changes height at once, nor hangs in the air, though she is stopped short all the time.
##   godot --headless --path app -s res://tests/prey.gd -- --seed=7 --fixed --quality=medium --mode=free --wear=fox     and with easy, hard and competitive, and with --wear=squirrel

const METRES := 420.0 # of each landscape
const SNAP := 0.30 # metres up or down in a frame: that of the shortest arc, at full speed with three things in a row
const HANG := 1.0 # seconds off the ground
const APART := 0.13 # metres between the points of a mesh

var _main: Node3D
var _points := {}
var _body: Array[AABB] = []

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 900:
		await process_frame
		if _main.is_processing() and _main.mode == "menu": break
	_main.set_process(false)
	_main.store._path = "user://prey-test.cfg" # the memory of this computer's game is not touched
	var mode: String = _main.args.get("mode", "free")
	_main.kind = mode
	_main._start()
	var prey: Node3D = _main.world.prey
	if prey is Creature: _body = [AABB(Vector3(-0.11, 0.36, -0.68), Vector3(0.22, 0.44, 1.03)), AABB(Vector3(-0.08, 0.08, -0.28), Vector3(0.16, 0.3, 0.56))] # and its legs
	else: _body = [AABB(Vector3(-0.05, 0.03, -0.14), Vector3(0.10, 0.2, 0.42))]
	var met := {}
	var through := {}
	var snap := 0.0
	var worst := ""
	var hang := 0.0
	var air := 0.0
	var g: Rules = _main.game
	while g.phase == "walk": _main._tick(1 / 60.0, true)
	var bolts := _bolts()
	for k in Landscapes.ROUTE.size():
		var from := k * Landscapes.EVERY + 90.0
		g.dist = from
		g.rows.clear()
		g.next_row_at = from + 30
		g.next_place = from + 120
		g._next_danger = from + 40
		g.surge_end = 0
		g.gear = int(from / g.spec.gear)
		_main._flight = Flight.new()
		_main._tick(1 / 60.0, true)
		var y := prey.position.y
		while g.dist < from + METRES:
			g.hp = 5 # never lost, and there are bones
			_main._tick(1 / 60.0, true)
			if absf(prey.position.y - y) > snap:
				snap = absf(prey.position.y - y)
				worst = "%d m, at %.1f m/s, from %.2f to %.2f: %s" % [g.dist, g.speed, y, prey.position.y, _main._flight._leap]
			y = prey.position.y
			air = air + 1 / 60.0 if y > 0.25 else 0.0
			hang = maxf(hang, air)
			for row in g.rows:
				if row.type in ["yank", "slip"] or not _main.world._rows.has(row.id): continue
				if absf(row.z + prey.position.z) > row.depth + 4: continue
				met[row.id] = row.look
				if not through.has(row.id) and _crossed(prey, _main.world._rows[row.id]): through[row.id] = "%s at %d m, %s" % [row.look, row.z, prey.position]
	var all := {}
	for id: int in met:
		var n: Array = all.get_or_add(met[id], [0, 0])
		n[0] += 1
		if through.has(id): n[1] += 1
	for look: String in all: print("  %s   %s: %d, through %d" % ["FAIL" if all[look][1] else "ok  ", look, all[look][0], all[look][1]])
	if _main.args.has("log"): print("\n".join(through.values() + ["the quickest: " + worst]))
	print("%s %s: %d of %d" % [mode, "PASS" if through.is_empty() and met.size() > 50 else "FAIL", through.size(), met.size()])
	var smooth := snap < SNAP and hang < HANG
	print("%s %s: at most %.2f m up or down in a frame, and %.2f s in the air" % [mode, "PASS" if smooth else "FAIL", snap, hang])
	print("%s %s: when he holds her, it still runs to the side where it was going" % [mode, "PASS" if bolts else "FAIL"])
	quit(0 if bolts and smooth and through.is_empty() and met.size() > 50 else 1)

## She pulls because it darts to a side. To hold her stops her, not it.
func _bolts() -> bool:
	var g: Rules = _main.game
	var good := true
	for dir: int in [-1, 1]:
		g.rows.clear()
		g.next_row_at = 1e9
		g.lane = 1
		for i in 90: _main._tick(1 / 60.0)
		g.yank = Rules.Yank.new()
		g.yank.dir = dir
		g.yank.limit = 0.8
		g.yank.row = Rules.Row.new()
		for i in 8: _main._tick(1 / 60.0)
		_main._press = { "left" if dir > 0 else "right": true }
		_main._tick(1 / 60.0)
		if g.yank or g.lane != 1: good = false
		for i in 50: _main._tick(1 / 60.0)
		if _main._prey_x * dir < 1.5: good = false
		if _main.args.has("log"): print("  it darts to %d: it gets to %.2f" % [dir, _main._prey_x])
	return good

func _crossed(prey: Node3D, thing: Node3D) -> bool:
	var to := prey.global_transform.affine_inverse()
	for o: MeshInstance3D in thing.find_children("", "MeshInstance3D", true, false):
		if not o.layers & Stage.ACTORS or not o.is_visible_in_tree() or not o.mesh.resource_path.contains("/meshes/"): continue
		var t := to * o.global_transform
		var box := t * o.mesh.get_aabb()
		if not _body.any(func(b: AABB) -> bool: return b.intersects(box)): continue
		for p: Vector3 in _spread(o.mesh):
			for b in _body: if b.has_point(t * p): return true
	return false

## Points all over the surface of a mesh.
func _spread(mesh: Mesh) -> PackedVector3Array:
	if _points.has(mesh): return _points[mesh]
	var out := PackedVector3Array()
	var f := mesh.get_faces()
	for i in range(0, f.size(), 3):
		var n := clampi(ceili(maxf(f[i].distance_to(f[i + 1]), maxf(f[i].distance_to(f[i + 2]), f[i + 1].distance_to(f[i + 2]))) / APART), 1, 30)
		for a in n + 1:
			for b in n + 1 - a: out.append(f[i] + (f[i + 1] - f[i]) * a / n + (f[i + 2] - f[i]) * b / n)
	_points[mesh] = out
	return out
