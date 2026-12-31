extends SceneTree
## Estimates how far simulated people get in the competitive mode, without dangers and with them. The same people as in prototipo/tools/difficulty.mjs.
##   godot --headless --path app -s res://tests/fair.gd -- --who=regular --games=100

const PLAYERS := {
	"beginner": { "react": 0.42, "spread": 0.12, "lapse": 0.09, "timing": 0.085 },
	"regular": { "react": 0.33, "spread": 0.08, "lapse": 0.04, "timing": 0.055 },
	"skilled": { "react": 0.26, "spread": 0.05, "lapse": 0.012, "timing": 0.035 },
}
var _seed := 7

func _rnd() -> float:
	_seed = (_seed * 48271) % 2147483647
	return _seed / 2147483647.0
func _normal(m: float, s: float) -> float: return m + s * sqrt(-2 * log(_rnd() + 1e-9)) * cos(TAU * _rnd())

func _init() -> void:
	var args := {}
	for a in OS.get_cmdline_user_args():
		var pair := a.trim_prefix("--").split("=")
		args[pair[0]] = pair[1] if pair.size() > 1 else ""
	var games := int(args.get("games", 100))
	for name: String in [args.who] if args.has("who") else PLAYERS.keys():
		for dangers: bool in [false, true]:
			_seed = 7
			var far := []
			var slips := 0
			var by := {}
			for i in games:
				var g := _play(PLAYERS[name], i + 1, dangers, by)
				far.append(g.dist)
				slips += g.slips
			far.sort()
			var at := func(k: float) -> int: return roundi(far[floori(k * (games - 1))])
			print("%-8s %-15s metres %d / %d / %d  slips %.1f  hits %s" % [name, "with dangers" if dangers else "without", at.call(0.1), at.call(0.5), at.call(0.9), slips / float(games), by])
			print("%-8s %-15s goals   %s" % [name, "", "  ".join(Rewards.GOALS.competitive.map(func(goal: Dictionary) -> String: return "%d: %d %%" % [goal.at, roundi(100.0 * far.filter(func(d: float) -> bool: return d >= goal.at).size() / games)]))])
	quit()

## by: how many hits each kind of obstacle gives, and how many came just after a slip.
func _play(who: Dictionary, id: int, dangers: bool, by: Dictionary) -> Rules:
	var g := Rules.new("competitive", id, dangers)
	var plan := {}
	var pull := {}
	var busy := 0.0
	var before := -9.0
	var slipped := -9.0
	while g.phase != "lost" and g.t < 900:
		var input := {}
		var gate := g.gate_ahead()
		if g.yank and pull.get("yank") != g.yank: pull = { "yank": g.yank, "dir": 0 }
		if g.yank and pull.dir != g.yank.dir:
			pull.dir = g.yank.dir
			pull.at = g.t + maxf(0.15, _normal(who.react, who.spread)) + (9.0 if _rnd() < who.lapse * 3 else 0.0)
		if not g.yank and pull:
			pull = {}
			busy = g.t + maxf(0.1, _normal(who.react * 0.6, who.spread))
		if g.yank and g.t >= pull.at: input["left" if g.yank.dir > 0 else "right"] = true
		var bone := g.bone_ahead()
		if bone and not g.yank and g.t >= busy and g.lane != bone.lanes[0] and (bone.z - g.dist) / g.speed < 0.65:
			input["left" if bone.lanes[0] < g.lane else "right"] = true
			busy = g.t + 0.13
		if gate and g.rows.any(func(r: Rules.Row) -> bool: return r.id == gate.id and r.type == "cross" and not r.told): gate = {} # nobody sees it yet
		if gate and not input:
			var eta: float = (gate.z - g.dist) / g.speed
			if not plan.has(gate.id):
				var rushed := 1.7 if g.t - before < 0.95 or g.yank else 1.0
				before = g.t + maxf(0, eta)
				plan[gate.id] = { "lapse": _rnd() < who.lapse * rushed, "off": _normal(0, who.timing * rushed), "seen": g.t + maxf(0.08, _normal(who.react * 0.5, who.spread)), "side": 0.75 + 0.3 * _rnd(), "done": false }
			var p: Dictionary = plan[gate.id]
			if not p.lapse and g.t >= p.seen:
				if not g.yank and g.t >= busy and gate.lanes.has(g.lane) and eta < p.side:
					input["left" if Rules.open_lane(gate.lanes, g.lane) < g.lane else "right"] = true
					busy = g.t + 0.13
				if gate.high and not p.done and eta < 0.25 + p.off:
					input.duck = true
					p.done = true
				if gate.low.has(g.lane) and not p.done and eta < 0.3 + p.off:
					input.jump = true
					p.done = true
		g.step(1 / 60.0, input)
		if "slip" in g.events: slipped = g.t
		if "hit" in g.events:
			for r in g.rows:
				if r.hit and absf(r.z - g.dist) < 1: by[r.type] = by.get(r.type, 0) + 1
			if g.t - slipped < 1.5: by["after a slip"] = by.get("after a slip", 0) + 1
	return g
