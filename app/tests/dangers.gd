extends SceneTree
## What falls, slips and crosses in each landscape of a mode: where, for whom and what it costs.
##   godot --headless --path app -s res://tests/dangers.gd -- --mode=competitive     (or easy, free or hard)

var _bad := 0
var _mode := "competitive"

func _init() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--mode="): _mode = a.trim_prefix("--mode=")
	var spec: Dictionary = Rules.ENDLESS[_mode]
	print(_mode)
	var seen := {}
	var early := 0
	var pulled := 0
	var tight := 0
	var idle := 0
	var shut := 0
	var dry := 0
	var different := 0
	for s in range(1, 31):
		var a := _walk(s, true, true) # one plays well, the other bumps into everything
		var b := _walk(s, true, false)
		for id: int in b:
			if a.has(id) and a[id] != b[id]: different += 1
		var rows := a.values()
		for i in rows.size():
			var r: Dictionary = rows[i]
			if r.type not in Rules.DANGER_TYPES: continue
			var land := Landscapes.at(r.z)
			seen[land + " " + r.look] = seen.get(land + " " + r.look, 0) + 1
			if r.z < Rules.DANGER_FROM: early += 1
			if r.lanes.size() > 2 and r.type == "fall": shut += 1
			if r.look == "puddle" and r.lanes != [0, 1, 2]: dry += 1
			for k in range(maxi(0, i - 3), i):
				if rows[k].type == "yank" and r.z - rows[k].z < spec.base * 0.7: pulled += 1
			if i + 1 < rows.size():
				var wait: float = (rows[i + 1].z - r.z) / r.speed
				if wait < (0.36 if r.type in ["fall", "roll", "drop"] else Rules.STUMBLE + 0.24): tight += 1
				if wait > maxf(1.15, spec.link[0] * 1.12 + Rules.SLICK): idle += 1
	_is("each landscape has its own danger and its own animal", seen.keys().size() == 12 and ["autumn falling", "autumn duck", "snow ice", "snow fox", "spring puddle", "spring frog", "village barrel", "village hen", "mountain boulder", "mountain goat", "night lamppost", "night raccoon"].all(func(k: String) -> bool: return seen.get(k, 0) > 20))
	print("       ", seen)
	_is("none before %d m" % Rules.DANGER_FROM, early == 0)
	_is("none right after a pull (%d)" % pulled, pulled == 0)
	_is("after a slip his feet are back in time (%d not)" % tight, tight == 0)
	_is("and there is always something to dodge right afterwards (%d without it)" % idle, idle == 0)
	_is("what cannot be jumped leaves a lane open", shut == 0)
	_is("puddles go from side to side", dry == 0)
	_is("the path is the same for whoever plays (%d different)" % different, different == 0)
	_is("there are none when they are off", _none(Rules.new(_mode, 3)))
	_is("nor in the lesson", not Lesson.new().dangers)

	for land: Array in [["fall", [1], "hit"], ["slip", [1], "slip"], ["cross", [1], "slip"], ["roll", [1], "hit"], ["drop", [0, 1, 2], "hit"]]:
		var g := _at(land[0], land[1])
		var life := g.hp
		var ev := _pass(g)
		_is("%s: running into it is a %s" % [land[0], land[2]], land[2] in ev and ev.count(land[2]) == 1)
		_is("%s: %s" % [land[0], "half a heart" if land[2] == "hit" else "no life is lost"], g.hp == life - (1 if land[2] == "hit" else 0))
		g = _at(land[0], land[1])
		ev = _pass(g, "left")
		if land[0] != "drop": _is("%s: from another lane nothing happens" % land[0], not "hit" in ev and not "slip" in ev)
		g = _at(land[0], land[1])
		ev = _pass(g, "jump")
		_is("%s: jumping %s" % [land[0], "is not enough" if land[0] == "fall" else "is enough"], ("hit" in ev) == (land[0] == "fall") and not "slip" in ev)
	var g := _at("slip", [0, 1, 2])
	var was := g.lane
	_until(g, "slip")
	_is("off balance he ends up in the lane next to his", g.stumble > 0 and absi(g.lane - was) == 1)
	var to := g.lane
	g.step(1 / 60.0, { "left": true, "jump": true })
	_is("and for a moment he neither moves nor jumps", g.lane == to and g.y == 0)
	for i in 40: g.step(1 / 60.0)
	_is("then he is in control again", g.stumble == 0)
	g = _at("fall", [1])
	_is("a tree creaks before it falls, and lies there before he arrives", _until(g, "creak") > 0 and _until(g, "thud") > 0 and (g.rows[0].z - g.dist) / g.speed > 0.55)
	g = _at("cross", [1])
	_is("an animal is heard first, and is still in its lane before he arrives", _until(g, "animal") > 0 and (g.rows[0].z - g.dist) / g.speed > 0.95 and is_equal_approx(g.rows[0].come(g.rows[0].z - 0.45 * g.speed), 1))

	for where in 3:
		g = _at("cross", [1])
		g.lane = where
		_until(g, "animal")
		_is("an animal crosses the lane he is in: %d" % where, g.rows[0].lanes == [where])
	# Somebody who never sees what slips nor the animals, but dodges the rest
	var hurt := 0
	var fell := 0
	for s in range(1, 21):
		g = Rules.new(_mode, s * 7, true)
		var slipped := -9.0
		while g.dist < 3600:
			g.hp = Rules.MAX_HP
			var gate := g.gate_ahead()
			var blind: bool = gate and g.rows.any(func(r: Rules.Row) -> bool: return r.id == gate.id and r.type in ["slip", "cross"])
			g.step(1 / 60.0, {} if blind and not g.yank else g.autopilot(true, false))
			if "slip" in g.events:
				slipped = g.t
				fell += 1
			if "hit" in g.events and g.t - slipped < 1.2: hurt += 1
	_is("after a slip, who reacts at once gets past what comes (%d hits in %d slips)" % [hurt, fell], fell > 100 and hurt <= fell * 0.03)

	var lost := 0
	for s in range(1, 21):
		g = Rules.new(_mode, s * 11, true)
		while g.dist < 3600 and g.phase != "lost": g.step(1 / 60.0, g.autopilot())
		if g.phase == "lost" or g.slips: lost += 1
	_is("a careful player gets past all of them (%d of 20 did not)" % lost, lost == 0)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

## Every row met up to 3600 m, by its number.
func _walk(s: int, dangers: bool, well: bool) -> Dictionary:
	var g := Rules.new(_mode, s, dangers)
	var out := {}
	while g.dist < 3600:
		g.hp = Rules.MAX_HP if well else 5
		g.step(1 / 30.0, g.autopilot() if well else {})
		for r in g.rows:
			if r.type != "bone" and not out.has(r.id): out[r.id] = { "z": r.z, "type": r.type, "look": r.look, "lanes": r.lanes, "speed": g.cruise(r.z) }
	return out

func _none(g: Rules) -> bool:
	while g.dist < 1500:
		g.hp = Rules.MAX_HP
		g.step(1 / 30.0, g.autopilot())
		if g.rows.any(func(r: Rules.Row) -> bool: return r.type in Rules.DANGER_TYPES): return false
	return true

## One danger alone, 3 seconds ahead, at 200 m.
func _at(type: String, lanes: Array) -> Rules:
	var g := Rules.new(_mode, 1, true)
	g.phase = "chase"
	g.dist = 200
	g.speed = g.cruise(200)
	g.gear = 0
	g.next_row_at = 1e9
	g.put_danger(200 + g.speed * 3, type, "", lanes, 1)
	return g

func _pass(g: Rules, how := "") -> Array[String]:
	var ev: Array[String] = []
	var row := g.rows[0]
	var done := false
	while g.dist < row.z + row.depth + 2:
		var now := {}
		if how and not done and (row.z - g.dist) / g.speed < (0.3 if how == "jump" else 0.7):
			now = { how: true }
			done = true
		g.step(1 / 60.0, now)
		ev.append_array(g.events)
	return ev

## Steps until that happens. Returns how many, or 0 if it never did.
func _until(g: Rules, what: String) -> int:
	for i in 400:
		g.step(1 / 60.0)
		if what in g.events: return i + 1
	return 0

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
