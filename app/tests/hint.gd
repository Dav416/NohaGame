extends SceneTree
## That the animal that is chased does not show the way: how far he would get by looking only at it, and doing at each metre what it did there.
## It is compared with an animal that swings from side to side whatever there is, and only jumps and crouches on time: to do that says no more than the obstacle itself, which is in sight seconds before.
##   godot --headless --path app -s res://tests/hint.gd

const AHEAD := 8.8 # metres between both: see Main._prey
const WALKS := 40
const MOST := 1.6 # times as far as with the other one

func _init() -> void:
	var bad := 0
	for mode: String in Rules.ENDLESS:
		var seen := _half(mode, true)
		var blind := _half(mode, false)
		var good := seen < blind * MOST
		if not good: bad += 1
		print("  %s   %s: copying it, half of the walks end before %d m; with one that looks at nothing, %d m" % ["ok  " if good else "FAIL", mode, seen, blind])
	print("FAIL" if bad else "PASS")
	quit(bad)

func _half(mode: String, looks: bool) -> float:
	var ends := []
	for i in WALKS: ends.append(_walk(Rules.new(mode, 100 + i * 37, true), looks))
	ends.sort()
	return ends[WALKS / 2]

func _walk(g: Rules, looks: bool) -> float:
	const DT := 1 / 60.0
	var x := 0.6
	var flight := Flight.new()
	var did := [] # [metre, lane, jumps, crouches]
	while g.phase != "lost" and g.dist < 6000:
		var input := {}
		if g.phase == "chase":
			var at := g.dist + AHEAD
			var want: float = g.yank.dir * 2.0 if g.yank else sin(g.t * 0.7) * 1.5
			var way := flight.plan(g, at, x, want, DT)
			at = way.at
			x = Character.damp(x, way.x if looks else want, way.rate if looks else 3.0, DT)
			did.append([at, _nearest(x), way.lift > 0.3, way.low > 0.5])
			while did.size() > 1 and did[1][0] <= g.dist + 0.5: did.pop_front()
			if g.yank: input["left" if g.yank.dir > 0 else "right"] = true
			elif did[0][1] != g.lane: input["left" if did[0][1] < g.lane else "right"] = true
			for d: Array in did:
				if d[0] > g.dist + g.speed * 0.2: break
				if d[2] and g.y == 0: input.jump = true
				if d[3] and g.duck < 0.1: input.duck = true
		g.step(DT, input)
	return g.dist

static func _nearest(x: float) -> int:
	var best := 0
	for k in 3: if absf(Rules.LANES[k] - x) < absf(Rules.LANES[best] - x): best = k
	return best
