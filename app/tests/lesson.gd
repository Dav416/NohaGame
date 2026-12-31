extends SceneTree
## The guided tutorial, without graphics: what it asks, that only doing it goes on, and that nobody gets stuck or loses.
##   godot --headless --path app -s res://tests/lesson.gd

const TICK := 1 / 60.0
var _bad := 0

func _init() -> void:
	# Whoever does what is asked
	var l := Lesson.new()
	var asked: Array[String] = []
	var slowest := 1.0
	var seconds := _play(l, asked, func(g: Lesson) -> Dictionary: return _right(g), 90)
	_is("it asks for everything, in order", asked == ["left", "right", "jump", "duck", "dodge", "hold", "bones"])
	_is("and ends (%.0f s)" % seconds, l.over and seconds < 60)
	_is("with every heart", l.hp == Rules.MAX_HP and l.bones == 1)

	# Whoever does nothing
	l = Lesson.new()
	asked = []
	_play(l, asked, func(_g: Lesson) -> Dictionary: return {}, 60)
	_is("doing nothing, it waits at the first thing", asked == ["left"] and not l.over)
	_is("without losing", l.phase == "chase" and l.hp == Rules.MAX_HP)

	# Whoever does something else
	l = Lesson.new()
	asked = []
	_play(l, asked, func(_g: Lesson) -> Dictionary: return { "right": true, "jump": true, "duck": true }, 30)
	_is("nothing else counts", asked == ["left"] and l.lane == 1 and l.y == 0)

	# Stuck at each obstacle for a long while, and then right
	for step in Lesson.STEPS:
		l = Lesson.new()
		asked = []
		var waited := { "s": 0.0, "slow": 1.0 }
		_play(l, asked, func(g: Lesson) -> Dictionary:
			if g.asks() != step or waited.s > 25: return _right(g)
			waited.s += TICK
			waited.slow = minf(waited.slow, g.slow())
			return {}, 150)
		_is("late with '%s', it still ends" % step, l.over and l.hp == Rules.MAX_HP)
		if step in ["jump", "duck", "dodge", "hold"]: _is("after asking again for what was missed (%d times)" % (asked.count(step) - 1), asked.count(step) > 1)
		if step not in ["left", "right"]:
			_is("time almost stops for '%s'" % step, waited.slow < 0.2)
			slowest = minf(slowest, waited.slow)
	_is("but never stops", slowest > 0)

	# The run that follows is the usual one
	var a := Rules.new("free", 5)
	_is("the walk that comes after starts from 0 m", a.dist == 0 and a.phase == "walk")
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

## Plays with the time of the lesson, slow parts included, and returns the seconds it took.
func _play(l: Lesson, asked: Array[String], hand: Callable, most: float) -> float:
	var t := 0.0
	while t < most and not l.over:
		l.step(TICK * l.slow(), hand.call(l))
		if "asked" in l.events: asked.append(l.asks())
		t += TICK
	return t

## What a player who reads does: he waits until the time slows down.
func _right(l: Lesson) -> Dictionary:
	match l.asks():
		"left": return { "left": true }
		"right": return { "right": true }
	if l.slow() == 1: return {}
	match l.asks():
		"jump": return { "jump": true }
		"duck": return { "duck": true }
		"dodge": return { "left" if l.lane else "right": true }
		"hold", "bones": return { "left" if l.way() < 0 else "right": true }
	return {}

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
