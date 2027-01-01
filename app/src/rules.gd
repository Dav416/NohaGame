class_name Rules
## Game rules only: no graphics, no clock. Everything advances through step(). The same rules as prototipo/src/rules.js, which has no dangers, and the same numbers except those of the free mode.

const LANES: Array[float] = [-1.55, 0.0, 1.55]
const MAX_HP := 6 # three hearts, two halves each

## The ways to play, all without an end. The free mode has three difficulties, LEVELS: "free" is the normal one, and keeps the name it had when it was the only one. See prototipo/src/rules.js for what each number means.
## Speed alone does not make it harder, for obstacles are apart in seconds: a faster run just gets further. So the breaks between them change too. tests/fair.gd measures it.
## haste: with dangers, obstacles of a chain come this much closer. Lower is harder.
const LEVELS: Array[String] = ["easy", "free", "hard"]
const ENDLESS := {
	"easy": { "pace": 2400.0, "gear": 900.0, "base": 9.0, "top": 16.0, "react": [1.8, 0.72], "link": [1.2, 0.62], "chain": [0.12, 0.72], "longest": 3, "warn": [1.15, 0.74], "escape": [1.2, 0.84], "hard": 0.36, "bones": 1000.0, "guard": 3, "haste": 1.0 },
	"free": { "pace": 1400.0, "gear": 600.0, "base": 9.5, "top": 21.0, "react": [1.5, 0.52], "link": [1.05, 0.57], "chain": [0.2, 0.88], "longest": 4, "warn": [1.0, 0.58], "escape": [1.05, 0.7], "hard": 0.5, "bones": 1000.0, "guard": 4, "haste": 0.95 },
	"hard": { "pace": 1000.0, "gear": 400.0, "base": 11.0, "top": 26.0, "react": [1.0, 0.46], "link": [0.84, 0.55], "chain": [0.5, 0.92], "longest": 5, "warn": [0.76, 0.48], "escape": [0.82, 0.62], "hard": 0.66, "bones": 1000.0, "guard": 5, "haste": 0.85 },
	"competitive": { "pace": 800.0, "gear": 300.0, "base": 12.5, "top": 29.5, "react": [0.74, 0.36], "link": [0.76, 0.5], "chain": [0.6, 0.97], "longest": 5, "warn": [0.68, 0.42], "escape": [0.74, 0.56], "hard": 0.75, "bones": 1000.0, "guard": 6, "haste": 0.8 },
}

const WALK_SPEED := 1.4
const WALK_TIME := 3.4
const SPOT_TIME := 2.5 # the animal shows up this long into the walk
const LANE_TIME := 0.2 # seconds to slide one lane
const JUMP_SPEED := 6.3
const GRAVITY := 19.0
const DUCK_TIME := 0.62
const CLEAR_HEIGHT := 0.5 # feet above this pass over a low obstacle
const HALF_DEPTH := 0.35
const HALF_WIDTH := 0.9
const SAFE_TIME := 1.0
const JUMP_MEMORY := 0.16 # a jump pressed this long before landing still counts
const JUMP_LINK := 0.72 # two jumps in a row need at least this many seconds
const THROW_TIME := 0.1 # seconds to be thrown one lane by a pull you did not hold
const STUMBLE := 0.36 # and then this long without control
const SURGE := 1.4
const SURGE_TIME := 1.7
const BUSY := [0.4, 0.75] # chance that an obstacle arrives during a simple pull; the long ones always bring one
const HIT_SLOW := 0.5
const PILE := 0.24 # seconds she takes to cross a pile of logs
const BONE_PIECES := 3
const BONE_EVERY := 200.0 # metres from one place for a piece to the next
const BONE_WAIT := 800.0 # metres without pieces after the first bone
const BONE_LONGER := 200.0 # and how many more after each one that follows
const BONE_EARLY := 60.0 # a place this close to the end of the wait already counts
const BONE_REACH := [0.65, 0.8] # seconds from the obstacle before a piece to the piece: the first ones, and the last
const BONE_TRAP := 0.6 # seconds from one of the first pieces to the obstacle that closes its lane
const YANK_EVERY := [2.0, 1.0] # least groups between pulls, at the start and at the end
const YANK_CHANCE := [0.55, 0.7]
## The dangers of each landscape, one of its own and an animal, as [type, look]. "fall": closes lanes and takes life. "roll", towards him, and "drop", across the path, take life too, but can be jumped. "slip" and "cross" take his balance; they can be jumped.
const DANGERS := {
	"autumn": [["fall", "falling"], ["cross", "duck"]],
	"snow": [["slip", "ice"], ["cross", "fox"]],
	"spring": [["slip", "puddle"], ["cross", "frog"]],
	"village": [["roll", "barrel"], ["cross", "hen"]],
	"mountain": [["fall", "boulder"], ["cross", "goat"]],
	"night": [["drop", "lamppost"], ["cross", "raccoon"]],
}
const DANGER_TYPES := ["fall", "slip", "cross", "roll", "drop"]
const DANGER_FROM := 150.0 # metres before the first one
const DANGER_BEFORE := 3 # obstacles that come before it in its chain, at most
const DANGER_EVERY := [45.0, 40.0] # least metres from one to the next, and how many more there can be
const DANGER_WARN := 1.9 # seconds before he arrives in which it creaks
const DANGER_SET := 0.75 # and in which the tree lies there
const DART := 1.2 # seconds before he arrives in which an animal darts out, into the lane where he is then
const DART_SET := 0.5 # and in which it is there
const FOOTING := 0.28 # seconds with his feet back before the next obstacle, at least: enough to jump or duck, not to think
const SLICK := 0.14 # seconds from the middle of what slips to its end

class Row:
	var id := 0
	var z := 0.0
	var hit := false
	var passed := false
	var type := ""
	var look := ""
	var lanes: Array = []
	var depth := HALF_DEPTH
	var kind := ""
	var warn := -1.0 # none
	var dir := 1
	var from := 0.0
	var trial := false
	var told := false
	var gone := false
	var down := false
	var set_at := 0.0 # metre of the run in which a danger is where it is going to be

	## How far a danger has come at that metre of the run, from 0 to 1.
	func come(dist: float) -> float: return clampf((dist - from) / maxf(0.01, set_at - from), 0, 1)

class Yank:
	var dir := 1
	var t := 0.0
	var limit := 0.0
	var again := false
	var fake := false
	var row: Row

var mode: String
var spec: Dictionary
var rng: int
var phase := "walk"
var t := 0.0
var dist := 0.0
var speed := WALK_SPEED
var hp := MAX_HP
var lane := 1
var x: float = LANES[1]
var y := 0.0
var vy := 0.0
var duck := 0.0
var safe := 0.0
var rows: Array[Row] = []
var next_row_at := WALK_SPEED * WALK_TIME + 22
var since_yank := 0
var free := 1
var want_jump := 0.0
var stumble := 0.0
var want_side := 0
var surge := 0.0
var surge_end := 0.0
var gear := 0
var yank: Yank = null
var next_place: float
var places := 0
var bone_from: float
var pieces := 0
var bones := 0
var events: Array[String] = []
var next_id := 1
var spotted := false
var last_move := ""
var dangers := false
var slips := 0
var hits := 0 ## times he has lost life: see Feats
var _luck: int # chance of the dangers, apart from that of the path
var _next_danger := DANGER_FROM
var _last_danger := 1

func _init(p_mode := "free", p_seed := 1, p_dangers := false) -> void:
	mode = p_mode
	dangers = p_dangers
	_luck = 1 + (p_seed * 6271 + 15485863) % 2147483646
	spec = ENDLESS[mode]
	rng = (p_seed * 7919 + 104729) % 2147483647
	if rng == 0: rng = 1
	next_place = spec.bones
	bone_from = spec.bones

## Chance for the path, and only for it: nothing that depends on the player may use it, so everyone with the same seed meets the same path.
func _random() -> float:
	rng = (rng * 48271) % 2147483647
	return rng / 2147483647.0

func _chance() -> float:
	_luck = (_luck * 48271) % 2147483647
	return _luck / 2147483647.0

## How far the difficulty has come at that metre, from 0 to 1.
func progress(z: float) -> float: return 1 - exp(-maxf(0, z) / spec.pace)

## Her speed at that metre, bursts aside.
func cruise(z: float) -> float:
	var n := floorf(z / spec.gear)
	var from := progress((n - 1) * spec.gear)
	var to := progress(n * spec.gear)
	# Part of the climb is saved up and arrives at once with each gear
	return spec.base + (spec.top - spec.base) * (0.65 * progress(z) + 0.35 * (from + (to - from) * minf(1, (z - n * spec.gear) / 20)))

func _along(pair: Array, z: float) -> float: return pair[0] + (pair[1] - pair[0]) * progress(z)
func _pick(list: Array) -> Variant: return list[int(floorf(_random() * list.size()))]

func _put(z: float, type: String, look: String, lanes: Array) -> Row:
	var r := Row.new()
	r.id = next_id
	next_id += 1
	r.z = z
	r.type = type
	r.look = look
	r.lanes = lanes
	rows.append(r)
	return r

## Metres she covers in some seconds at that point, bursts included.
func _metres(z: float, seconds: float) -> float: return cruise(z) * (SURGE if z < surge_end else 1.0) * seconds

## One obstacle to jump, duck, sidestep, or sidestep and jump at once. `near`: the open lane must be one step away.
func _add_gate(z: float, move: String, near := false, trap := false) -> void:
	if move == "jump":
		_put(z, "low", "log", [0, 1, 2])
		return
	if move == "duck":
		_put(z, "high", "branch", [0, 1, 2])
		return
	# With only a side lane open, wherever she pulls from, she pulls into trouble.
	var choices: Array = [0, 2] if trap else [0, 1, 2].filter(func(l): return l != free)
	if near: choices = choices.filter(func(l): return absi(l - free) < 2)
	var open: int = _pick(choices if choices.size() else [1])
	var look: String = _pick(["tree", "bin", "rock"])
	var two: bool = move == "both" or trap or _random() < spec.hard
	_put(z, "solid", look, [0, 1, 2].filter(func(l): return l != open) if two else [free])
	if move == "both": _put(z, "low", "bench", [open])
	if two: free = open
	elif free == 1: free = _pick([0, 2])
	else: free = 1

func _jumps(move: String) -> bool: return move == "jump" or move == "both"

func _pick_move(last: String) -> String:
	var bag := { "jump": 0.29, "duck": 0.27, "both": 0.18, "side": 0.26 }
	if last: bag[last] *= 0.8 if last == "jump" else 0.45 # the same thing twice is allowed, but not the rule
	var sum := 0.0
	for move in bag: sum += bag[move]
	var roll := _random() * sum
	for move in bag:
		roll -= bag[move]
		if roll <= 0: return move
	return "jump"

## Leaves a breath after a group that ends at z.
func _rest(z: float) -> void: next_row_at = z + _metres(z, maxf(_along(spec.react, z) * (1 + 0.3 * _random()), JUMP_LINK))

## A place for a piece, in a lane next to the open one. The path always has it; only the piece depends on the player.
func _add_place(z: float, from: float, last: bool) -> void:
	free = _pick([0, 1, 2].filter(func(l): return absi(l - free) == 1))
	if hp < MAX_HP and z >= bone_from - BONE_EARLY and last == (pieces == BONE_PIECES - 1):
		_put(z, "bone", "bone", [free]).from = from
	else: next_id += 1 # the rows that follow keep their numbers
	next_place = maxf(next_place, z - 60) + BONE_EVERY

## Where the first pieces go: past an obstacle, in a lane that closes right behind it.
func _add_bait() -> void:
	var from := next_row_at
	var z := from
	_add_gate(z, _pick_move(last_move))
	z += _metres(z, BONE_REACH[0])
	_add_place(z, from, false)
	z += _metres(z, BONE_TRAP)
	_add_gate(z, "side", true)
	last_move = "side"
	_rest(z)

## Seconds between two obstacles of a group.
func _link(z: float, last: String, move: String) -> float:
	return maxf(_along(spec.link, z) * (spec.haste if dangers else 1.0), JUMP_LINK if _jumps(last) and _jumps(move) else 0.0) * (1 + 0.12 * _random())

## Where the last piece goes: behind a super obstacle, or many in a row.
func _add_trial() -> void:
	var from := next_row_at
	var first := rows.size()
	var z := from
	var last := ""
	if _random() < 0.5:
		var depth := _metres(z, PILE) / 2
		z += depth
		_put(z, "low", "pile", [0, 1, 2]).depth = depth
		z += depth
		last = "jump"
	else:
		for i in int(spec.guard):
			var move := _pick_move(last if last else last_move)
			if i: z += _metres(z, _link(z, last, move))
			_add_gate(z, move, i > 0)
			last = move
	for i in range(first, rows.size()): rows[i].trial = true
	last_move = last
	z += _metres(z, BONE_REACH[1])
	_add_place(z, from, true)
	_rest(z)

## What to show of the bone: nothing, 'open' while pieces can come, or 'rest' while they cannot. It opens a little before the first piece.
func bone_state() -> String:
	var open := dist >= bone_from - BONE_EARLY
	if hp >= MAX_HP or (not open and not bones): return ""
	return "open" if open else "rest"

## Puts a danger there. dir: the side it comes from, -1 left or 1 right.
func put_danger(z: float, type: String, look: String, lanes: Array, dir: int) -> Row:
	var r := _put(z, type, look, lanes)
	r.dir = dir
	r.from = z - _metres(z, DART if type == "cross" else DANGER_WARN)
	r.set_at = z - _metres(z, DART_SET if type == "cross" else DANGER_SET)
	if type == "slip": r.depth = _metres(z, SLICK)
	return r

## A group that ends in the next danger of that landscape: its own one and its animal take turns. Only for the lanes he is expected in, never by who plays.
func _add_danger(z: float, kinds: Array) -> void:
	_last_danger = 1 - _last_danger
	since_yank += 2 # pulls come as often as without dangers
	var type: String = kinds[_last_danger][0]
	# It comes in the middle of a chain of obstacles: to lose the balance costs nothing if there is nothing to dodge afterwards
	var move := "side" if type == "fall" else "jump"
	var last := ""
	var count := 2
	while count <= DANGER_BEFORE and _chance() < _along(spec.chain, z) / pow(count, 0.4): count += 1
	for i in count:
		var next := _pick_move(last if last else last_move) if i < count - 1 else move
		if type == "cross" and i == count - 2 and next in ["side", "both"]: next = "duck" # he is in his lane by then, and it comes for him
		if i: z += _metres(z, _link(z, last, next) + (SLICK if next == move and type == "slip" and i == count - 1 else 0.0))
		if i < count - 1: _add_gate(z, next, i > 0)
		last = next
	var lanes: Array = [free]
	var dir := -1 if _chance() < 0.5 else 1
	if type == "fall":
		# It covers from its side of the path up to him, and never the three lanes
		if free != 1: dir = signi(free - 1)
		lanes = [1 + dir] if free != 1 else [1 + dir, 1]
	elif type == "slip" and (_chance() < 0.5 or kinds[_last_danger][1] == "puddle"): lanes = [0, 1, 2]
	elif type == "drop": lanes = [0, 1, 2]
	elif type == "roll": lanes = [1, free] if free != 1 else [1, 1 + dir]
	put_danger(z, type, kinds[_last_danger][1], lanes, dir)
	if type == "fall": free = 1 - dir if lanes.size() == 2 else 1
	_next_danger = z + DANGER_EVERY[0] + DANGER_EVERY[1] * _chance()
	for i in 1 if _chance() < 0.5 else 2:
		var next := _pick_move(last)
		var gap := 0.0
		if i == 0 and type in ["slip", "cross"]:
			gap = STUMBLE + FOOTING
			if type == "slip": z += _metres(z, SLICK)
		z += _metres(z, maxf(gap, _link(z, last, next)))
		_add_gate(z, next, true)
		last = next
	last_move = last
	_rest(z)

## Adds the next group: sometimes a pull first, then one obstacle or a chain of them.
func _add_group() -> void:
	var z := next_row_at
	var trap := false
	if dangers and z >= _next_danger and z >= surge_end:
		var kinds: Array = DANGERS.get(Landscapes.at(z), [])
		if kinds and Landscapes.at(z + _metres(z, maxf(_along(spec.link, z), JUMP_LINK) * DANGER_BEFORE * 1.12)) == Landscapes.at(z): # its chain has to fit in the landscape
			_add_danger(z, kinds)
			return
	if z >= next_place and z >= surge_end: # two baits and a trial, over and over
		places += 1
		if places % BONE_PIECES: _add_bait()
		else: _add_trial()
		return
	if since_yank >= floorf(_along(YANK_EVERY, z) + 0.5) and _random() < _along(YANK_CHANCE, z):
		since_yank = 0
		var roll := _random()
		var kind := "pull" if roll < 0.36 else "feint" if roll < 0.6 else "double" if roll < 0.8 else "surge"
		# Never the same warning twice, so it cannot be learnt by heart
		var warn := _along(spec.warn, z) * (0.85 + 0.45 * _random())
		var dir := -1 if _random() < 0.5 else 1
		var r := _put(z, "yank", "", [])
		r.kind = kind
		r.warn = warn
		r.dir = dir
		if kind == "surge":
			surge_end = z + cruise(z) * SURGE * (SURGE_TIME + 0.4)
			z += _metres(z, 0.7)
		else:
			var escape := _along(spec.escape, z)
			var wait: float = { "pull": warn, "feint": warn * 1.55, "double": warn * 2 + 0.15 }[kind]
			# Now and then the obstacle arrives while she is still pulling: two things at once
			if kind != "pull" or _random() < _along(BUSY, z):
				var early := maxf(0.42, warn * 0.6)
				z += _metres(z, early)
				_add_gate(z, _pick(["jump", "duck"]))
				z += _metres(z, maxf(wait - early, warn * 0.4) + escape + 0.15)
			else: z += _metres(z, wait + escape + (0.2 if kind == "double" else 0.0))
			trap = true
	else: since_yank += 1

	var count := 1
	while count < spec.longest and _random() < _along(spec.chain, z) / pow(count, 0.4): count += 1
	var last := ""
	for i in count:
		var move: String
		if trap and i == 0: move = "both" if _random() < 0.35 else "side"
		else: move = _pick_move(last if last else last_move)
		if i: z += _metres(z, _link(z, last, move))
		_add_gate(z, move, i > 0, trap and i == 0)
		last = move
	last_move = last
	_rest(z)

## The last piece completes the bone: half a heart, and a wait before the next.
func _take_piece() -> void:
	pieces += 1
	if pieces < BONE_PIECES:
		events.append("piece")
		return
	pieces = 0
	hp = mini(MAX_HP, hp + 1)
	bone_from = dist + BONE_WAIT + BONE_LONGER * bones
	bones += 1
	events.append("bone")

func _take_hit() -> void:
	if pieces > 0:
		pieces -= 1
		events.append("boneLost")
	hp -= 1
	hits += 1
	safe = SAFE_TIME
	speed *= HIT_SLOW
	events.append("hit")
	if hp <= 0:
		hp = 0
		phase = "lost"
		events.append("lost")

## His feet go from under him: no life lost, but he ends up in another lane and has to find his balance.
func _slip(row: Row) -> void:
	slips += 1
	var side := row.dir if row.type == "slip" else -row.dir
	var next := gate_ahead(row.z + row.depth + 0.01) # towards the way out of what comes next, so that it can be got past
	if next and next.lanes and open_lane(next.lanes, lane) != lane: side = signi(open_lane(next.lanes, lane) - lane)
	if lane + side < 0 or lane + side > 2: side = -side
	lane += side
	stumble = STUMBLE
	want_side = 0
	want_jump = 0
	duck = 0
	events.append("slip")

func _leap() -> void:
	if want_jump <= 0 or stumble > 0 or y > 0 or vy > 0: return
	want_jump = 0
	vy = JUMP_SPEED
	duck = 0
	events.append("jump")

func _start_pull(row: Row, wanted: int, kind: String, at := 0.0) -> void:
	yank = Yank.new()
	yank.dir = _pull_side(wanted)
	yank.t = at
	yank.limit = row.warn if row.warn >= 0 else _along(spec.warn, dist)
	yank.again = kind == "double"
	yank.fake = kind == "feint" and lane == 1 # a feint needs room on both sides
	yank.row = row
	events.append("pull")

func _switch_sides() -> void:
	yank.dir = -yank.dir
	yank.t = 0
	yank.fake = false
	events.append("feint")
	if lane + yank.dir < 0 or lane + yank.dir > 2: yank = null

func _end_pull() -> void:
	var was := yank
	yank = null
	if was.again: _start_pull(was.row, -was.row.dir, "pull", -0.15)

func _apply_input(input: Dictionary) -> void:
	var side := (1 if input.get("right") else 0) - (1 if input.get("left") else 0)
	if stumble > 0 and not yank: # off balance: the last side asked for waits until the feet are back
		if side: want_side = side
		side = 0
	elif not side: side = want_side
	if stumble <= 0: want_side = 0
	if side:
		if yank and side == -yank.dir:
			if yank.fake: _switch_sides()
			else:
				events.append("held")
				_end_pull()
		else:
			var to := clampi(lane + side, 0, 2)
			if to != lane: events.append("lane")
			lane = to
	if input.get("jump"): want_jump = JUMP_MEMORY
	_leap()
	if input.get("duck"):
		want_jump = 0
		duck = DUCK_TIME
		if y > 0: vy = minf(vy, -9) # drop fast, then stay low
		events.append("duck")

static func _blocks(row: Row) -> bool: return row.type != "yank" and row.type != "bone"

## She runs straight at the next obstacle: that is where the smells are. At the edge of the path she can only pull inwards.
func _pull_side(fallback: int) -> int:
	var next: Row = null
	for r in rows:
		if not r.passed and _blocks(r):
			next = r
			break
	var sides := [fallback, -fallback].filter(func(d): return lane + d >= 0 and lane + d <= 2)
	if next and next.lanes.size() < 3:
		for d in sides:
			if next.lanes.has(lane + d): return d
	return sides[0]

func _advance(dt: float) -> void:
	t += dt
	if phase == "walk":
		if not spotted and t >= SPOT_TIME:
			spotted = true
			events.append("spotted")
		if t >= WALK_TIME:
			phase = "chase"
			events.append("chase")
	else:
		surge = maxf(0, surge - dt)
		if dist >= (gear + 1) * spec.gear:
			gear += 1
			events.append("gear")
		var want := cruise(dist) * (SURGE if surge > 0 else 1.0)
		speed += signf(want - speed) * minf(absf(want - speed), 14 * dt)

	dist += speed * dt
	var tx := LANES[lane]
	var stride := ((LANES[2] - LANES[1]) / (THROW_TIME if stumble > 0 else LANE_TIME)) * dt
	x += signf(tx - x) * minf(absf(tx - x), stride)

	if y > 0 or vy > 0:
		y += vy * dt
		vy -= GRAVITY * dt
		if y <= 0:
			y = 0
			vy = 0
			events.append("land")
			_leap()
	want_jump = maxf(0, want_jump - dt)
	duck = maxf(0, duck - dt)
	safe = maxf(0, safe - dt)
	stumble = maxf(0, stumble - dt)

	if yank:
		yank.t += dt
		if yank.fake and yank.t >= yank.limit * 0.5: _switch_sides()
		elif yank.t >= yank.limit:
			lane = clampi(lane + yank.dir, 0, 2)
			stumble = STUMBLE
			want_side = 0
			events.append("yank")
			_end_pull()

	if phase != "chase": return
	while next_row_at < dist + 95: _add_group()

	for row in rows:
		if row.passed: continue
		if row.type == "yank":
			if dist >= row.z:
				row.passed = true
				if row.kind == "surge":
					surge = SURGE_TIME
					events.append("surge")
				else: _start_pull(row, row.dir, row.kind)
			continue
		var touching := false
		for l in row.lanes:
			if absf(x - LANES[l]) < HALF_WIDTH: touching = true
		if row.type == "bone" and not row.told and dist > row.from - speed * 1.4:
			row.told = true
			events.append("smell")
		if row.type in DANGER_TYPES:
			if not row.told and dist > row.from:
				row.told = true
				if row.type == "cross": row.lanes = [lane]
				if row.type != "slip": events.append("animal" if row.type == "cross" else "creak")
			if row.type in ["fall", "drop"] and not row.down and dist > row.set_at:
				row.down = true
				events.append("thud")
		if dist > row.z + row.depth:
			row.passed = true
			continue
		if row.type == "bone":
			if not touching or dist < row.z - row.depth: continue
			row.passed = true
			row.gone = true
			_take_piece()
			continue
		if row.hit or safe > 0 or dist < row.z - row.depth: continue
		if not touching: continue
		if row.type in ["low", "roll", "drop"] and y > CLEAR_HEIGHT: continue
		if row.type == "high" and duck > 0: continue
		if row.type == "slip" or row.type == "cross":
			if yank or stumble > 0 or y > (0.0 if row.type == "slip" else CLEAR_HEIGHT): continue
			row.hit = true
			_slip(row)
			continue
		row.hit = true
		_take_hit()
		if phase == "lost": return
	if rows.size() and rows[0].z < dist - 15: rows.pop_front()

## Advances the game. `events` holds what happened during this call only.
func step(dt: float, input := {}) -> void:
	events.clear()
	if phase != "walk" and phase != "chase": return
	if phase == "chase": _apply_input(input)
	# Small slices, so a slow frame cannot jump over an obstacle.
	var slices := maxi(1, ceili(dt / (1 / 60.0) - 1e-6))
	for i in slices:
		if phase != "walk" and phase != "chase": break
		_advance(dt / slices)

## Lane nearest to `from` that is open, given the closed ones.
static func open_lane(lanes: Array, from: int) -> int:
	var best := -1
	for l in 3:
		if not lanes.has(l) and (best < 0 or absi(l - from) < absi(best - from)): best = l
	return from if best < 0 else best

## Everything waiting at the next obstacle's distance: closed lanes, lanes with something to jump, and whether to duck. Empty when there is none.
func gate_ahead(from := INF) -> Dictionary:
	if from == INF: from = dist - HALF_DEPTH
	var first: Row = null
	for r in rows:
		if _blocks(r) and r.z + (r.depth if r.type == "slip" else 0.0) > from: # what slips is long, and counts to its end
			first = r
			break
	if not first: return {}
	var gate := { "id": first.id, "z": first.z, "lanes": [], "low": [], "high": false }
	for r in rows:
		if r.z != first.z or not _blocks(r): continue
		if r.type == "solid" or r.type == "fall": gate.lanes.append_array(r.lanes)
		elif r.type != "high": gate.low.append_array(r.lanes)
		else: gate.high = true
	return gate

## The piece of bone to go for, once nothing stands before it.
func bone_ahead() -> Row:
	var bone: Row = null
	for r in rows:
		if r.type == "bone" and not r.passed:
			bone = r
			break
	if bone:
		for r in rows:
			if not r.passed and _blocks(r) and r.z < bone.z: return null
	return bone

## A careful player. Used by the tests and by the demo mode.
func autopilot(resist := true, want_bones := true) -> Dictionary:
	if phase != "chase": return {}
	var gate := gate_ahead()
	var bone := bone_ahead() if want_bones else null
	var input := {}
	var eta: float = (gate.z - dist) / speed if gate else 9.0
	if yank:
		if resist: input["left" if yank.dir > 0 else "right"] = true
	elif bone:
		if lane != bone.lanes[0]: input["left" if bone.lanes[0] < lane else "right"] = true
	elif gate and gate.lanes.has(lane) and eta < 1.1: input["left" if open_lane(gate.lanes, lane) < lane else "right"] = true
	if gate and gate.high:
		if eta < 0.22 and duck < 0.2: input.duck = true
	elif gate and gate.low.has(lane) and eta < 0.32 and y == 0: input.jump = true
	return input
