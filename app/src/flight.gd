class_name Flight
## How the animal that is chased gets past what is on the path without showing the way: it leaps over what he has to go around, and slips close by the trunks instead of taking the open lane. tests/hint.gd measures how far he would get by copying it. It only looks at the rules and never changes them.

const EDGE := 2.05 # metres from the middle that it can go to
const WIDE := 1.05 # metres on each side of the middle of a closed lane that it stays out of
const TRUNK := 0.68 # and of a thin tree, whose branches are high
const OVER := { "rock": 1.4, "bin": 1.55, "barrel": 1.1 } # metres that it leaps over what closes a lane
const LONG := 1.15 # metres from its middle to its nose or its tail
const LOOK := 0.9 # seconds ahead that it looks
const LATE := 0.35 # seconds before something in which it no longer changes sides in front of it
const LEAP := 0.85 # metres, over what is low
const PULL := 20.0 # m/s2 with which it comes down. She has 19
const LONGEST := 0.5 # seconds up, in a leap over two things at once
const DART := 1.2 # seconds that it runs to a side when she pulls after it, though he holds her
const CROUCH := 1.2 # metres before a branch in which it has to be on the ground

var _leap := {} # the one it is in: row, off (metres from the row to the top of the leap), from and to (metres before and after the top), top, speed
var _left := {} # rows that it has decided not to leap over, by id: they close their lanes
var _gained := 0.0 # metres that it gets further ahead when she is stopped short while it is in the air
var _pitch := 0.0
var _tug: Rules.Yank = null # the last pull, and where and for how long it still runs because of it
var _darts := 0
var _darting := 0.0

## Where it wants to go, from side to side by itself. When she pulls it is because it darts to a side: to hold her does not stop it.
func aim(game: Rules, t: float, dt: float) -> float:
	_darting = maxf(0, _darting - dt)
	if game.yank and (game.yank != _tug or game.yank.dir != _darts):
		_darts = game.yank.dir
		_darting = DART
	_tug = game.yank
	return _darts * 2.0 if game.yank or _darting > 0 else sin(t * 0.7) * 1.5

## at: the metre where it would be, always as far from him. want: where it would go with nothing in the way.
## Returns at: the metre where it is; x: where to go; rate: how quickly, for Character.damp; lift: metres over the ground; air: from 0 to 1, how much it is in a leap; gone: from 0 to 1, how much of the leap is done; pitch: its nose up or down; low: from 0 to 1, how much it crouches.
func plan(game: Rules, at: float, x: float, want: float, dt: float) -> Dictionary:
	var speed := maxf(game.speed, 1)
	# A leap goes on at the speed it began with, whatever happens to her: otherwise it would hang in the air
	if _leap: _gained += maxf(0, _leap.speed - game.speed) * dt
	else: _gained = maxf(0, _gained - minf(_gained * 2, speed * 0.4) * dt)
	at += _gained
	var ahead := at - game.dist
	var near := [] # [metres left, half of its depth, what it closes, row]
	for row in game.rows:
		if row.gone or row.type in ["yank", "slip"]: continue
		var left := _to(game, row, at)
		if left > -row.depth - LONG and left < row.depth + LONG + speed * LOOK: near.append([left, row.depth, _closed(game, row, ahead) + (_lanes(row, WIDE) if _left.has(row.id) else []), row])
	near.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	# From the furthest to the nearest: each one is passed by the side that is best for the next
	var to := want
	var urgent := INF
	var i := 0
	while i < near.size():
		var closed := []
		var first: float = near[i][0]
		while i < near.size() and first - near[i][0] < 0.6: # what stands together
			closed.append_array(near[i][2])
			i += 1
		to = _open(closed, to)
		var left := maxf(0, near[i - 1][0] - near[i - 1][1] - LONG) / speed
		if left < LATE and closed.any(func(c: Array) -> bool: return minf(x, to) < c[1] and maxf(x, to) > c[0]): to = _open(closed, x)
		if not _free(closed, x): urgent = left
	if _leap and _to(game, _leap.row, at) + _leap.off <= -_leap.to: _leap = {}
	if not _leap: _jump(game, at, ahead, x, to)
	var low := 0.0
	var ramp := maxf(CROUCH, speed * 0.16)
	for row in game.rows: if row.type == "high" and not row.gone: low = maxf(low, smoothstep(ramp, 0, absf(row.z - at) - row.depth - LONG)) # and it gets up as slowly
	var out := { "at": at, "x": to, "rate": clampf(4 / maxf(urgent, 0.01), 3, 16) if urgent < INF else 3.0, "lift": 0.0, "air": 0.0, "gone": 0.0, "low": low }
	var climb := 0.0
	if _leap:
		var s: float = _to(game, _leap.row, at) + _leap.off
		var half: float = _leap.from if s > 0 else _leap.to
		var u := clampf(s / half, -1, 1)
		out.lift = _leap.top * (1 - u * u)
		out.air = smoothstep(1, 0.6, absf(u))
		out.gone = (1 - u) / 2
		climb = atan(2 * _leap.top * u / half) * 0.7
	_pitch = Character.damp(_pitch, climb, 18, dt)
	out.pitch = _pitch
	return out

## Metres left until a row. A barrel comes this way: see World._move_danger.
static func _to(game: Rules, row: Rules.Row, at: float) -> float: return (row.z - game.dist) * 1.35 - (at - game.dist) if row.type == "roll" else row.z - at

## How high it has to be over a row, or 0 if it does not go over it.
static func _height(row: Rules.Row, ahead: float) -> float:
	if row.type == "low" or OVER.has(row.look): return OVER.get(row.look, LEAP)
	return LEAP if row.type == "drop" and _come(row, ahead) > 0.96 else 0.0 # it lies there already; before, it goes under

static func _lanes(row: Rules.Row, wide: float) -> Array: return row.lanes.map(func(l: int) -> Array: return [Rules.LANES[l] - wide, Rules.LANES[l] + wide])

## Metres from the top of an arc to each end, for it to be `high` at both ends of what it goes over.
static func _half(high: float, wide: float, speed: float) -> float: return speed * sqrt(2 * high / PULL + pow(wide / speed, 2))

## Metres that an arc can take on each side of its top, with what comes before and after.
func _room(game: Rules, at: float, ahead: float, middle: float, together: Array, high: float) -> float:
	var room := INF
	for row in game.rows:
		if row in together or row.gone or row.type in ["yank", "slip"]: continue
		var gap := absf(_to(game, row, at) - middle)
		if row.type == "high" or (row.type == "drop" and _height(row, ahead) == 0): room = minf(room, gap - row.depth - LONG * 0.5)
		elif _height(row, ahead) > 0 and not _left.has(row.id): room = minf(room, gap / (1 + sqrt(_height(row, ahead) / high))) # the higher one takes longer
	return room

## Takes off when it is time to: one whole arc over what stands together, which nothing cuts short.
func _jump(game: Rules, at: float, ahead: float, x: float, to: float) -> void:
	var next: Rules.Row = null
	for row in game.rows:
		if row.gone or _left.has(row.id) or row.type in ["yank", "slip"] or _to(game, row, at) <= 0 or _height(row, ahead) == 0: continue
		if not next or _to(game, row, at) < _to(game, next, at): next = row
	if not next: return
	var left := _to(game, next, at)
	var first := left - next.depth
	var last := left + next.depth
	var high := 0.0
	var together := []
	var over := false
	for row in game.rows:
		if row.gone or _left.has(row.id) or _height(row, ahead) == 0: continue
		var s := _to(game, row, at)
		if s < left or s > left + 2.5: continue
		together.append(row)
		first = minf(first, s - row.depth)
		last = maxf(last, s + row.depth)
		high = maxf(high, _height(row, ahead))
		if row.type == "drop" or row.lanes.size() == 3 or _lanes(row, WIDE).any(func(c: Array) -> bool: return minf(x, to) < c[1] and maxf(x, to) > c[0]): over = true
	var speed := maxf(game.speed, 1) * (1.35 if next.type == "roll" else 1.0)
	# What comes so soon after that there is no time for another leap goes in the same one, if nothing hangs in between
	var second: Rules.Row = null
	for row in game.rows:
		if row.gone or row in together or row.type in ["yank", "slip"] or _to(game, row, at) < left: continue
		if not second or _to(game, row, at) < _to(game, second, at): second = row
	if second and next.type != "roll" and second.type != "roll" and _height(second, ahead) > 0:
		var end := _to(game, second, at) + second.depth
		var both := maxf(high, _height(second, ahead))
		var long := _half(both, (end - first) / 2 + LONG * 0.75, speed)
		if end - last < speed * LONGEST and long < speed * LONGEST and long <= _room(game, at, ahead, (first + end) / 2, together + [second], both):
			together.append(second)
			last = end
			high = both
			if second.lanes.size() == 3 or _lanes(second, WIDE).any(func(c: Array) -> bool: return minf(x, to) < c[1] and maxf(x, to) > c[0]): over = true
	var middle := (first + last) / 2
	var wide := (last - first) / 2 + LONG * 0.75
	var half := minf(_half(high, wide, speed), _room(game, at, ahead, middle, together, high))
	half = maxf(half, wide * 1.3)
	if middle > half: return
	if not over:
		for row: Rules.Row in together: _left[row.id] = true
		return
	_leap = { "row": next, "off": middle - left, "from": maxf(middle, 0.5), "to": half, "top": high / (1 - pow(wide / half, 2)), "speed": game.speed }

## How far a danger will have come when the animal gets to it.
static func _come(row: Rules.Row, ahead: float) -> float: return row.come(row.z - ahead)

## What it closes at the moment they meet, as [from, to] across the path.
static func _closed(game: Rules, row: Rules.Row, ahead: float) -> Array:
	if OVER.has(row.look): return []
	match row.type:
		"solid", "bone":
			var wide: float = TRUNK if row.type == "solid" else WIDE
			return row.lanes.map(func(l: int) -> Array: return [Rules.LANES[l] - wide, Rules.LANES[l] + wide])
		"fall": # all of its side up to where it ends
			var end := -row.dir * (0.15 if row.lanes.size() == 1 else 1.75)
			return [[end, 9.0] if row.dir > 0 else [-9.0, end]]
		"drop": return [[-1.8, 9.0] if row.dir > 0 else [-9.0, 1.8]] if _come(row, ahead) <= 0.96 else []
		"cross":
			var come := _come(row, ahead - LONG) # when its tail leaves. It goes on walking from the moment the nose arrives, and closes all of that
			if come <= 0: return []
			var meets := func(lane: int) -> Array:
				var from := Creature.across(row.dir, Rules.LANES[lane], _come(row, ahead + LONG))
				var to := Creature.across(row.dir, Rules.LANES[lane], come)
				return [minf(from, to) - 1.3, maxf(from, to) + 1.3]
			if row.told: return [meets.call(row.lanes[0])]
			var any := [0, 1, 2].map(meets) # it has not chosen its lane yet: out of the way of the three, if there is room
			return any if [-EDGE, EDGE].any(func(x: float) -> bool: return _free(any, x)) else [meets.call(game.lane)]
	return []

static func _free(closed: Array, x: float) -> bool: return closed.all(func(c: Array) -> bool: return x <= c[0] or x >= c[1])

## The open place nearest to `want` or, when there is none, the side of the path with the most room.
static func _open(closed: Array, want: float) -> float:
	var best := INF
	for x: float in [clampf(want, -EDGE, EDGE)] + closed.map(func(c: Array) -> float: return c[0]) + closed.map(func(c: Array) -> float: return c[1]):
		if absf(x) <= EDGE and absf(x - want) < absf(best - want) and _free(closed, x): best = x
	if best < INF: return best
	var inside := func(x: float) -> float: return closed.reduce(func(most: float, c: Array) -> float: return maxf(most, minf(x - c[0], c[1] - x)), 0.0)
	return -EDGE if inside.call(-EDGE) < inside.call(EDGE) else EDGE
