class_name Quality
## What the player can choose. Each level has a few steps, best first, and the game only moves between them.
## scale: resolution of the scenery. detail: 0 to 4, see World.quality. sharp: resolution of the whole screen.
## look: 'normal' draws characters and obstacles without reflections; 'light' has simpler characters and no moving shadows during the run, for phones with a modest graphics chip;
## 'rich' adds smooth edges, sunbeams and shiny tiles, for real graphics cards.

const PRESETS := {
	"low": [
		{ "scale": 1.0, "detail": 1, "sharp": 1.0, "look": "light" },
		{ "scale": 0.85, "detail": 1, "sharp": 1.0, "look": "light" },
		{ "scale": 0.72, "detail": 1, "sharp": 1.0, "look": "light" },
		{ "scale": 0.6, "detail": 1, "sharp": 1.0, "look": "light" },
		{ "scale": 0.55, "detail": 0, "sharp": 0.9, "look": "light" },
		{ "scale": 0.5, "detail": 0, "sharp": 0.8, "look": "light" },
		{ "scale": 0.4, "detail": 0, "sharp": 0.7, "look": "light" },
	],
	"medium": [
		{ "scale": 1.0, "detail": 3, "sharp": 1.0, "look": "normal" },
		{ "scale": 0.85, "detail": 2, "sharp": 1.0, "look": "normal" },
		{ "scale": 0.72, "detail": 1, "sharp": 1.0, "look": "normal" },
		{ "scale": 0.6, "detail": 1, "sharp": 1.0, "look": "normal" },
	],
	"high": [
		{ "scale": 1.0, "detail": 4, "sharp": 1.0, "look": "rich" },
		{ "scale": 0.9, "detail": 4, "sharp": 1.0, "look": "rich" },
		{ "scale": 0.85, "detail": 3, "sharp": 1.0, "look": "rich" },
	],
}
const SMOOTH := 18.5 # ms a frame
const STRUGGLING := 25.0
const HELPED := 0.95 # a step down has to save at least this much, or the wait is not in the drawing
const FEW := 2 # drawings
const MANY := 6

var step: int
var steps: int
var best := 0 # the measure of the load may be wrong, so any step can be reached again
var average := 0.0
var seconds := 0
var _stuck := false
var _trial := {}
var _climbed := false
var _sum := 0.0
var _frames := 0
var _slow := 0
var _hard := 0
var _total := 0.0
var _changed := false

func _init(p_step: int, p_steps: int) -> void:
	step = p_step
	steps = p_steps

func _fresh() -> void:
	_sum = 0
	_frames = 0
	seconds = 0
	_slow = 0
	_hard = 0
	_total = 0
	_changed = false

## The first step whose frame fits in `budget` ms, or the last one. Each step costs less than the one before, so half of the rest is ruled out each time.
static func choose(list: Array, cost: Callable, budget: float) -> int:
	var from := 0
	var to := list.size() - 1
	while from < to:
		var middle := (from + to) >> 1
		if await cost.call(list[middle]) <= budget: to = middle
		else: from = middle + 1
	return to

## The best level with some step that fits in `budget` ms. Medium may take up to `medium`: low is only for very old phones.
static func recommend(cost: Callable, budget: float, medium: float) -> String:
	if await cost.call(PRESETS.high[-1]) <= budget: return "high"
	if await cost.call(PRESETS.medium[-1]) <= medium: return "medium"
	return "low"

## What a drawing takes, measured for about `ms`. `wait` returns when the graphics chip has finished, and on a phone that alone may take longer
## than drawing. So a few drawings and many are timed, waiting once each: the difference between both has no waiting in it.
static func drawing_time(draw: Callable, wait: Callable, ms: float) -> float:
	var batch := func(n: int) -> float:
		var from := Time.get_ticks_usec()
		for i in n: draw.call()
		wait.call()
		return (Time.get_ticks_usec() - from) / 1000.0
	var start := Time.get_ticks_msec()
	var few := INF # the best of each: other programs only add time
	var many := INF
	var i := 0
	while i == 0 or Time.get_ticks_msec() - start < (maxf(ms, 1000) if i < 3 else ms): # three times, unless it is so slow that once is enough
		few = minf(few, batch.call(FEW))
		many = minf(many, batch.call(MANY))
		i += 1
	return (many - few) / (MANY - FEW)

## Call it once a frame while playing. True when the step has just changed.
func frame(ms: float) -> bool:
	_sum += ms
	_frames += 1
	if _sum < 1000: return false
	var avg := _sum / _frames
	_sum = 0
	_frames = 0
	average = avg
	seconds += 1
	_total += avg
	if avg > SMOOTH: _slow += 1
	_hard = _hard + 1 if avg > STRUGGLING else 0
	if _trial.get("now", false):
		_trial.seconds += 1
		if _trial.seconds < 2: return false
		var helped: bool = avg < _trial.before * HELPED
		_trial = {}
		_hard = 0
		return false if helped else _undo()
	if _hard < 3 or _stuck or step == steps - 1: return false
	_trial = { "now": true, "before": avg, "seconds": 0 }
	step += 1
	if _climbed: best = step # going up was too much: do not try it again
	_climbed = false
	_hard = 0
	_changed = true
	return true

func _undo() -> bool:
	step -= 1
	_stuck = true
	return true

## Call it between runs: the moment to change without being seen. True when the step has changed.
func rest() -> bool:
	var was := seconds
	var slow := _slow
	var changed := _changed
	var trial := _trial
	var avg := _total / maxi(1, seconds)
	_fresh()
	if trial.get("now", false): _trial = {}
	elif trial and was >= 5:
		_trial = {}
		if avg >= trial.before * HELPED: return _undo()
	if changed or _stuck: return false
	if was >= 5 and slow > was / 2.0 and step < steps - 1:
		if _climbed: best = step + 1 # that step up was too much: do not try it again
		_climbed = false
		_trial = { "before": avg }
		step += 1
		return true
	if was >= 10 and slow * 10 <= was and step > best:
		_climbed = true
		step -= 1
		return true
	return false
