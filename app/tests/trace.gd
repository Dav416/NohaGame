extends SceneTree
## Plays the runs of tools/parity.mjs and writes what happened: godot --headless --path app --script res://tests/trace.gd -- out.txt

## The numbers of the free mode of the prototype. Those of the app went their own way in 0.9.1: what is compared here is the rules.
const FREE := { "pace": 1600.0, "gear": 600.0, "base": 9.5, "top": 20.0, "react": [1.5, 0.85], "link": [1.05, 0.76], "chain": [0.2, 0.65], "longest": 3, "warn": [1.0, 0.7], "escape": [1.05, 0.8], "hard": 0.4, "bones": 1000.0, "guard": 4, "haste": 1.0 }

func _init() -> void:
	var out := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.WRITE)
	for mode in ["free", "competitive"]:
		for s in range(1, 41):
			var g := Rules.new(mode, s * 37)
			if mode == "free": g.spec = FREE
			var luck := s
			for i in 60 * 240:
				luck = (luck * 48271) % 2147483647
				var skip := luck % 1000 < 90 # a player who fails now and then
				g.step(1 / 60.0 if i % 7 else 1 / 24.0, {} if skip else g.autopilot(luck % 5 > 0, true))
				if g.events.size() or i % 60 == 0:
					out.store_line("%s %d %d %.7f %.6f %.6f %.6f %d %d %d %d %s %s" % [mode, s, i, g.dist, g.x, g.y, g.speed, g.hp, g.lane, g.rng, g.rows.size(), ",".join(g.events), g.bone_state()])
				if g.phase == "lost":
					var d := Ending.drag(g.speed, g.dist, g.rows)
					out.store_line("end %.6f %.6f" % [d, Ending.Slide.new(g.speed, d).stops])
					break
	for i in 60:
		var p := Landscapes.piece("snow", i * 47.0, ["autumn", "snow"] as Array[String]) # the prototype has only these two
		out.store_line("land %s %.3f %.3f %.6f" % [["autumn", "snow"][floori(i * 47.0 / Landscapes.EVERY) % 2], p.from, p.to, p.light])
	var sw := Swipes.new()
	var chance := 5
	for f in 60:
		var at := Vector2(200, 400)
		sw.down(f, at)
		for i in 20:
			chance = (chance * 48271) % 2147483647
			at += Vector2(chance % 41 - 20, floori(chance / 41.0) % 41 - 20)
			out.store_line("swipe %s" % sw.move(f, at))
	var points: Array[Vector3] = [Vector3(-0.16, 0.45, -1), Vector3(0.16, 1.28, 0.2)]
	var v := Framing.stand_at(points, Vector3(1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, -1), { "left": -0.9, "right": 0.9, "bottom": -0.2, "top": 0.9 }, 50, 0.45)
	out.store_line("stand %.4f %.4f %.4f" % [v.x, v.y, v.z])
	quit()
