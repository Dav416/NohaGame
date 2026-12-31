class_name Swipes
## Turns fingers into actions, each finger on its own. Turning without lifting chains actions; going on the same way does not repeat them.

const FIRST := 26.0 # pixels until the direction is clear
const NEXT := 40.0 # a second action in the same touch needs a longer move, so a thumb rolling back does nothing
const WAY := { "right": Vector2(1, 0), "left": Vector2(-1, 0), "duck": Vector2(0, 1), "jump": Vector2(0, -1) }

var fingers := {}

func down(id: int, at: Vector2) -> void: fingers[id] = { "from": at, "at": at, "last": "" }
func up(id: int) -> void: fingers.erase(id)
func clear() -> void: fingers.clear()

## Returns 'left', 'right', 'jump', 'duck' or ''. It does not wait for the finger to lift.
func move(id: int, to: Vector2) -> String:
	if not fingers.has(id): return ""
	var f: Dictionary = fingers[id]
	var gone: Vector2 = to - f.at
	f.at = to
	if f.last: # while it goes on the same way, the next action is measured from here
		var way: Vector2 = WAY[f.last]
		var along := gone.dot(way)
		var across := absf(gone.x * way.y) + absf(gone.y * way.x)
		if along > 0 and along >= across: f.from = to
	var d: Vector2 = to - f.from
	if maxf(absf(d.x), absf(d.y)) < (NEXT if f.last else FIRST): return ""
	var action := ("right" if d.x > 0 else "left") if absf(d.x) > absf(d.y) else ("duck" if d.y > 0 else "jump")
	f.from = to
	if action == f.last: return ""
	f.last = action
	return action
