class_name Ending
## What happens between the fall and the panel: Noha drags the gnome for some metres, brakes, turns around and looks back at him, panting.
## Only times and places, without graphics.

const BRAKE := 20.0 # m/s each second
const PACE := 6.0 # m/s while she drags him: slow enough to be seen
const DRAG := 6.0 # metres at that pace
const SHORTEST := 3.0
const LONGEST := 14.0
const BEHIND := 2.4 # metres that must be free around the gnome once they stop: the camera looks from behind him, and she turns ahead
const AHEAD := 3.6
const PANEL := 2.8 # seconds from the stop to the panel

## Metres she drags him after a fall. It changes a little so that they do not stop on top of an obstacle.
static func drag(speed: float, dist: float, rows: Array[Rules.Row]) -> float:
	var start := dist + (speed * speed) / (2 * BRAKE) # slowing down to that pace and, at the end, from it
	var room := func(d: float) -> float: # negative: something is in the way
		var least := INF
		for r in rows:
			var at := r.z - start - d
			least = minf(least, -at - BEHIND if at < 0 else at - AHEAD)
		return least
	var best := DRAG
	var more := 0.25
	while more <= LONGEST - DRAG and room.call(best) < 0:
		for d in [maxf(SHORTEST, DRAG - more), DRAG + more]:
			if room.call(d) > room.call(best): best = d
		more += 0.25
	return best

## The slide after a fall at some speed: when they stop, and how fast they go `t` seconds after it.
class Slide:
	var speed: float
	var pace: float
	var slows: float
	var brakes: float
	var stops: float
	func _init(p_speed: float, metres: float) -> void:
		speed = p_speed
		pace = minf(speed, PACE)
		slows = (speed - pace) / BRAKE
		brakes = slows + metres / pace
		stops = brakes + pace / BRAKE
	func speed_at(t: float) -> float: return speed - BRAKE * t if t < slows else pace if t < brakes else maxf(0, pace - BRAKE * (t - brakes))

## t: seconds since they stopped, negative before that. turned and tired go from 0 to 1; close: the camera goes to her face; done: time for the panel.
static func at(t: float) -> Dictionary: return { "turned": smoothstep(0.0, 1.1, t), "tired": smoothstep(-0.7, 0.8, t), "close": t > 0.1, "done": t > PANEL }
