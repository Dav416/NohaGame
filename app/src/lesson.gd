class_name Lesson extends Rules
## The guided tutorial: a walk that asks for one thing at a time and goes on when the player does it. The rules are those of the game, but nobody can lose, and its metres do not count.
## Besides the usual ones, `events` may hold "asked" (something new to do), "good" (done), "again" (missed) and "taught" (all of it).

const STEPS: Array[String] = ["left", "right", "jump", "duck", "dodge", "hold", "bones"]
const PACE := 8.5 # m/s
const BREATH := 1.3 # seconds between one thing and the next
const AHEAD := 2.2 # seconds from the words to the obstacle
const SLOW := 0.05 # how fast the time goes while it waits for the player at the last moment

var over := false
var step_now := -1
var _breath := 0.6
var _row: Row = null # what has to be passed
var _bits: Array[Row] = [] # pieces of bone

func _init() -> void:
	super("free", 5)
	next_row_at = INF # the path stays empty: every obstacle comes from here
	next_place = INF
	bone_from = INF
	gear = 1 << 30 # she never speeds up

func cruise(_z: float) -> float: return PACE

## What it is asking for now, or nothing.
func asks() -> String: return STEPS[step_now] if step_now >= 0 and _breath <= 0 and not over else ""

## The side to go to, -1 or 1, when it matters.
func way() -> int:
	match asks():
		"left": return -1
		"right": return 1
		"dodge": return -1 if lane else 1
		"hold": return -yank.dir if yank else 0
		"bones":
			var bit := _next_bit()
			return signi(bit.lanes[0] - lane) if bit else 0
	return 0

func _next_bit() -> Row:
	for r in _bits:
		if not r.passed: return r
	return null

## How fast the time has to go: almost nothing when it is the last moment to act.
func slow() -> float:
	var late := false
	match asks():
		"jump": late = _left(_row) < 0.3 and _left(_row) > 0 and y == 0 and vy == 0
		"duck": late = _left(_row) < 0.22 and duck < _left(_row) + 0.2 and not _row.passed
		"dodge": late = _left(_row) < 0.55 and _row.lanes.has(lane)
		"hold": late = yank != null and yank.t > yank.limit * 0.4
		"bones":
			var bit := _next_bit()
			late = bit != null and _left(bit) < 0.55 and bit.lanes[0] != lane
	return SLOW if late else 1.0

## Seconds until she reaches it.
func _left(row: Row) -> float: return (row.z - row.depth - dist) / maxf(speed, 1)

func step(dt: float, input := {}) -> void:
	if over:
		events.clear()
		return
	super.step(dt, _allowed(input))
	if phase != "chase": return
	if _breath > 0:
		_breath -= dt
		if _breath <= 0:
			if _row == null and _bits.is_empty(): step_now += 1
			if step_now >= STEPS.size():
				over = true
				events.append("taught")
			else:
				_set_up()
				events.append("asked")
		return
	match asks():
		"left", "right": if "lane" in events: _done()
		"jump", "duck", "dodge":
			if _row.hit: _again()
			elif _row.passed: _done()
		"hold":
			if "held" in events: _done()
			elif "yank" in events: _again()
		"bones":
			if "bone" in events: _done()
			elif _next_bit() == null: _put_bits() # the ones he missed

## Only what is being asked: nothing else can get in the way.
func _allowed(input: Dictionary) -> Dictionary:
	var out := {}
	match asks():
		"left", "right", "jump", "duck": if input.get(asks()): out[asks()] = true
		"hold":
			var side := "left" if way() < 0 else "right"
			if yank and input.get(side): out[side] = true
		"dodge", "bones": for k: String in ["left", "right"]: if input.get(k): out[k] = true
	return out

## Does what is asked, at the last moment. For the pictures and the demo.
func autopilot(_resist := true, _want_bones := true) -> Dictionary:
	var what := asks()
	if what == "" or (slow() == 1 and what not in ["left", "right"]): return {}
	return { what: true } if what in ["left", "right", "jump", "duck"] else { "left" if way() < 0 else "right": true }

func _set_up() -> void:
	var z := dist + speed * AHEAD
	match STEPS[step_now]:
		"jump": _row = _put(z, "low", "log", [0, 1, 2])
		"duck": _row = _put(z, "high", "branch", [0, 1, 2])
		"dodge": _row = _put(z, "solid", "tree", [lane])
		"hold":
			_row = _put(dist, "yank", "", [])
			_row.passed = true
			_row.warn = 1.1
			_start_pull(_row, 1, "pull")
		"bones":
			hp = MAX_HP - 1 # a bone is only for whoever needs it
			bone_from = dist
			_put_bits()

func _put_bits() -> void:
	_bits.clear()
	var at := lane
	for i in BONE_PIECES - pieces:
		at = 1 if at != 1 else 0 if i % 2 == 0 else 2
		var r := _put(dist + speed * (AHEAD + i * 1.4), "bone", "bone", [at])
		r.told = true # the words of the tutorial already tell it
		_bits.append(r)

func _done() -> void:
	_row = null
	_bits.clear()
	_breath = BREATH
	events.append("good")

func _again() -> void:
	_breath = BREATH
	events.append("again")

## It hurts, but takes nothing.
func _take_hit() -> void:
	safe = SAFE_TIME
	speed *= HIT_SLOW
	events.append("hit")
