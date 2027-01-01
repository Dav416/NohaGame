class_name Feats
## The achievements: a goal in metres with a condition, and what it gives. To add one, add it here and its prizes in Goods. Without graphics; nothing here changes the rules of a walk.

## at: metres. asks: the condition, see stands(). tells: how it is said. short: for the sign of the walk. gives: mode: what it wins there, by its name in Goods.
const LIST := {
	"unhurt": { "at": 1000, "asks": "no hits", "tells": "Llega a 1000 m sin perder vida", "short": "1000 m sin golpes", "gives": { "hard": ["loki"], "competitive": ["loki"] } },
	"unhurt_gold": { "at": 1250, "asks": "no hits", "tells": "Llega a 1250 m sin perder vida", "short": "1250 m sin golpes", "gives": { "competitive": ["gold_loki"] } },
}
const MODES := { "hard": "en Difícil", "competitive": "en competitivo" }

## Whether it can still be done in this walk. hits: how many times he has lost life. A bone does not mend them, and slipping is not one.
static func stands(id: String, hits: int) -> bool:
	match LIST[id].asks:
		"no hits": return hits == 0
	return false
## What it gives in that mode and he does not have yet.
static func missing(id: String, mode: String, all: Rewards) -> Array: return LIST[id].gives.get(mode, []).filter(func(what: String) -> bool: return not all.owns(what))
## The nearest one that still gives something in that mode, or "".
static func pending(mode: String, all: Rewards) -> String:
	var best := ""
	for id: String in LIST:
		if missing(id, mode, all) and (best == "" or LIST[id].at < LIST[best].at): best = id
	return best
