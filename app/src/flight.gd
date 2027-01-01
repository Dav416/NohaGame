class_name Flight
## How the animal that is chased gets past what is on the path without showing the way: it leaps over what he has to go around, and slips close by the trunks instead of taking the open lane. tests/hint.gd measures how far he would get by copying it. It only looks at the rules and never changes them.

const EDGE := 2.05 # metres from the middle that it can go to
const WIDE := 1.05 # metres on each side of the middle of a closed lane that it stays out of
const TRUNK := 0.68 # and of a thin tree, whose branches are high
const OVER := { "rock": 1.4, "bin": 1.55, "barrel": 1.1 } # metres that it leaps over what closes a lane
const LONG := 1.15 # metres from its middle to its nose or its tail
const LOOK := 0.9 # seconds ahead that it looks
const LATE := 0.35 # seconds before something in which it no longer changes sides in front of it
const LEAP :=0.85 # metres

## at: the metre where it is. want: where it would go with nothing in the way.
## Returns x: where to go; rate: how quickly, for Character.damp; lift: metres over the ground; low: from 0 to 1, how much it crouches.
static func plan(game: Rules, at: float, x: float, want: float) -> Dictionary:
	var ahead := at - game.dist
	var speed := maxf(game.speed, 1)
	var near := [] # [metres left, half of its depth, what it closes, row]
	for row in game.rows:
		if row.gone or row.type in ["yank", "slip"]: continue
		var left := row.z - at
		if row.type == "roll": left = (row.z - game.dist) * 1.35 - ahead # it comes this way: see World._move_danger
		if left > -row.depth - LONG and left < row.depth + LONG + speed * LOOK: near.append([left, row.depth, _closed(game, row, ahead), row])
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
	var lift := 0.0
	var low := 0.0
	var ramp := maxf(1.2, speed * 0.16)
	for n: Array in near:
		var row: Rules.Row = n[3]
		var over := smoothstep(ramp, 0, absf(n[0]) - n[1] - LONG)
		if row.type == "high": low = maxf(low, over)
		elif (row.type == "low" or OVER.has(row.look)) and (row.lanes.size() == 3 or row.lanes.any(func(l: int) -> bool: return absf(Rules.LANES[l] - x) < WIDE)): lift = maxf(lift, over * OVER.get(row.look, LEAP))
		elif row.type == "drop" and _come(row, ahead) > 0.96: lift = maxf(lift, over * LEAP) # it lies there already; before, it goes under
	return { "x": to, "rate": clampf(4 / maxf(urgent, 0.01), 3, 16) if urgent < INF else 3.0, "lift": lift, "low": low }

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
