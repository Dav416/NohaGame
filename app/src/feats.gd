class_name Feats
## The achievements: a goal in metres with a condition, and what it gives. To add one, add it here and its prizes in Goods. Without graphics; nothing here changes the rules of a walk.

## at: mode: metres. asks: the condition, see stands(). gives: mode: what it wins there, by its name in Goods. quiet: without the sign of the walk, for it is too far.
const LIST := {
	"unhurt": { "at": { "hard": 1000, "competitive": 800 }, "asks": "no hits", "gives": { "hard": ["loki"], "competitive": ["loki"] } },
	"unhurt_gold": { "at": { "competitive": 1250 }, "asks": "no hits", "gives": { "competitive": ["gold_loki"] } },
	"unhurt_aurora": { "at": { "hard": 2000, "competitive": 1500 }, "asks": "no hits", "gives": { "hard": ["aurora"], "competitive": ["aurora"] } },
	"phoenix": { "at": { "free": 18000, "hard": 17000, "competitive": 15000 }, "asks": "", "gives": { "free": ["phoenix"], "hard": ["phoenix"], "competitive": ["phoenix"] }, "quiet": true },
}
const MODES := { "free": "en Normal", "hard": "en Difícil", "competitive": "en competitivo" }

## Its metres in that mode, or never.
static func goal(id: String, mode: String) -> float: return LIST[id].at.get(mode, INF)
## For the sign of the walk.
static func short(id: String, mode: String) -> String: return "%s m%s" % [Rewards.number(int(goal(id, mode))), " sin golpes" if LIST[id].asks == "no hits" else ""]
## How it is won, in every mode that gives `what`.
static func tells(id: String, what: String) -> String:
	var f: Dictionary = LIST[id]
	var places: Array = f.gives.keys().filter(func(m: String) -> bool: return what in f.gives[m]).map(func(m: String) -> String: return "a %s m %s" % [Rewards.number(f.at[m]), MODES[m]])
	var last: String = places.pop_back()
	return "Llega %s%s%s" % [", ".join(places) + " o " if places else "", last, " sin perder vida" if f.asks == "no hits" else ""]

## Whether it can still be done in this walk. hits: how many times he has lost life. A bone does not mend them, and slipping is not one.
static func stands(id: String, hits: int) -> bool: return LIST[id].asks != "no hits" or hits == 0
## What it gives in that mode and he does not have yet.
static func missing(id: String, mode: String, all: Rewards) -> Array: return LIST[id].gives.get(mode, []).filter(func(what: String) -> bool: return not all.owns(what))
## The nearest one that still gives something in that mode, or "".
static func pending(mode: String, all: Rewards) -> String:
	var best := ""
	for id: String in LIST:
		if not LIST[id].get("quiet", false) and missing(id, mode, all) and (best == "" or goal(id, mode) < goal(best, mode)): best = id
	return best
