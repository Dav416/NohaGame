class_name Rewards
## Kibble, medals and trophies: what the metres of each run give, and what has been won so far. Without graphics.
## To change what a run is worth, change the numbers of this first part.

const METRES := 10.0 # for each piece of kibble
const TIMES := { "easy": 0.1, "free": 1.0, "hard": 1.5, "competitive": 2.0 } # the harder, the more: both the metres and the goals
## Whose goals each mode wins. The easy one gives kibble only, and the hard one shares those of the normal one: whoever had a goal from there gets what is missing up to its prize.
const SHELF := { "easy": "", "free": "free", "hard": "free", "competitive": "competitive" }
const MEDAL := 20.0 # the prize of a goal is its metres divided by this, times that of its mode
const TROPHY := 5.0
const GOALS := {
	"free": [
		{ "at": 250, "kind": "medal" }, { "at": 500, "kind": "medal" }, { "at": 1000, "kind": "medal" }, { "at": 1500, "kind": "medal" }, { "at": 2000, "kind": "medal" }, { "at": 3000, "kind": "medal" }, { "at": 4000, "kind": "medal" },
		{ "at": 5000, "kind": "medal" }, { "at": 7500, "kind": "trophy" }, { "at": 10000, "kind": "trophy" }, { "at": 15000, "kind": "trophy" },
	],
	"competitive": [
		{ "at": 250, "kind": "medal" }, { "at": 500, "kind": "medal" }, { "at": 750, "kind": "medal" },
		{ "at": 1000, "kind": "trophy" }, { "at": 1500, "kind": "trophy" }, { "at": 2000, "kind": "trophy" }, { "at": 3000, "kind": "trophy" }, { "at": 4000, "kind": "trophy" }, { "at": 5000, "kind": "trophy" }, { "at": 7500, "kind": "trophy" }, { "at": 10000, "kind": "trophy" },
	],
}
const NAMES := { "medal": "Medalla", "trophy": "Trofeo" }

var treats := 0
var _won := {} # "mode metres": true
var _paid := {} # "mode metres": the kibble it has given. Those won before there were levels are not here: see paid()
var _rest := {} # what a newer version may have kept: it goes back as it came

## `saved`: what save() returned another day. Anything strange counts as nothing.
func _init(saved := "") -> void:
	var old: Variant = JSON.parse_string(saved) if saved else null
	if not old is Dictionary: return
	_rest = old
	var t: Variant = old.get("treats")
	if t is float and is_finite(t): treats = maxi(0, int(t))
	var w: Variant = old.get("won")
	if w is Array:
		for id: Variant in w:
			if id is String: _won[id] = true
	var p: Variant = old.get("paid")
	if p is Dictionary:
		for id: Variant in p:
			if p[id] is float and is_finite(p[id]) and p[id] > 0: _paid[id] = int(p[id])

func save() -> String: return JSON.stringify(_rest.merged({ "treats": treats, "won": _won.keys(), "paid": _paid }, true))
func has(mode: String, at: int) -> bool: return _won.has(_id(mode, at))
static func _id(mode: String, at: int) -> String: return "%s %d" % [mode, at]
## Kibble that a goal gives in that mode, only the first time, in fives.
static func prize(goal: Dictionary, played := "free") -> int: return ceili(goal.at / (TROPHY if goal.kind == "trophy" else MEDAL) * TIMES[played] / 5) * 5
## What a goal has given so far. Before there were levels, every mode gave what the normal one does now.
func paid(shelf: String, goal: Dictionary) -> int:
	if not has(shelf, goal.at): return 0
	return _paid.get(_id(shelf, goal.at), prize(goal))
static func title(goal: Dictionary) -> String: return "%s de %s m" % [NAMES[goal.kind], number(goal.at)]
## With a space between thousands from five figures on, as Spanish does, and one that never breaks the line.
static func number(n: int) -> String:
	var s := str(n)
	if s.length() < 5: return s
	var i := s.length() - 3
	while i > 0:
		s = s.insert(i, "\u00a0")
		i -= 3
	return s

## The metal of the goal in the place `i` of its mode: the further, the better.
static func metal(mode: String, i: int) -> String:
	var kind: String = GOALS[mode][i].kind
	var same: Array = GOALS[mode].filter(func(g: Dictionary) -> bool: return g.kind == kind)
	return ["bronze", "silver", "gold"][mini(2, same.find(GOALS[mode][i]) * 3 / same.size())]

## The first goal still missing, or an empty one.
func next(mode: String) -> Dictionary:
	for g: Dictionary in GOALS[mode]:
		if not has(mode, g.at): return g
	return {}

## Wins what those metres are enough for. Returns the goals that gave something: the new ones, and those that give more in this mode.
func _win(played: String, metres: float) -> Array:
	var new := []
	var mode: String = SHELF.get(played, "")
	for g: Dictionary in GOALS.get(mode, []):
		var more := prize(g, played) - paid(mode, g)
		if metres < g.at or more <= 0: continue
		_won[_id(mode, g.at)] = true
		_paid[_id(mode, g.at)] = prize(g, played)
		treats += more
		new.append(g)
	return new

## For records made before there were medals, or before they gave more. True when it gave something.
func catch_up(mode: String, record: int) -> bool: return not _win(mode, record).is_empty()

func run(mode: String) -> Run: return Run.new(self, mode)

## What one run has given so far. It can be told the metres as many times as needed: each one counts once.
class Run:
	var mode: String
	var metres_pay := 0
	var prizes := 0
	var won := []
	var _all: Rewards
	func _init(all: Rewards, p_mode: String) -> void:
		_all = all
		mode = p_mode
	## Whose goals it wins.
	func shelf() -> String: return SHELF.get(mode, "")
	func earned() -> int: return metres_pay + prizes
	## True when there is something new to remember.
	func reach(metres: float) -> bool:
		var pay := maxi(metres_pay, floori(floori(metres / METRES) * TIMES.get(mode, 1.0)))
		var more := pay - metres_pay
		metres_pay = pay
		_all.treats += more
		var before := _all.treats
		var new := _all._win(mode, metres)
		won.append_array(new)
		prizes += _all.treats - before
		return more > 0 or not new.is_empty()
