extends SceneTree
## Kibble, medals and trophies: what each run gives, only once, and what is remembered.
##   godot --headless --path app -s res://tests/rewards.gd

var _bad := 0

func _init() -> void:
	var r := Rewards.new()
	var run := r.run("free")
	run.reach(249.9)
	_is("a short walk gives 1 piece every 10 m", run.metres_pay == 24 and r.treats == 24)
	_is("and no medal before its goal", run.won.is_empty())
	run.reach(249.9)
	_is("counting the same metres again gives nothing", r.treats == 24 and run.earned() == 24)
	run.reach(505)
	_is("going on after a pause gives only what is new", run.metres_pay == 50)
	_is("both medals on the way are won", run.won.map(func(g: Dictionary) -> int: return g.at) == [250, 500])
	_is("each with its prize", run.prizes == Rewards.prize(Rewards.GOALS.free[0]) + Rewards.prize(Rewards.GOALS.free[1]) and r.treats == run.earned())
	var before := r.treats
	var again := r.run("free")
	again.reach(505)
	_is("a medal is won only once", again.won.is_empty() and r.treats == before + 50)
	var hard := r.run("competitive")
	hard.reach(1000)
	_is("the hard mode gives twice as much", hard.metres_pay == 200)
	_is("and has goals of its own", hard.won.size() == 4 and hard.won[-1].kind == "trophy" and r.has("competitive", 1000) and not r.has("free", 1000))
	before = r.treats
	hard.reach(10)
	_is("a step back takes nothing away", hard.metres_pay == 200 and r.treats == before)

	for mode: String in Rules.ENDLESS:
		var last := 0
		var medals := 0
		var fine := true
		var given := 0
		var fair := true
		for g: Dictionary in Rewards.GOALS[mode]:
			fine = fine and g.at > last and Rewards.prize(g) > 0
			last = g.at
			fair = fair and Rewards.prize(g) > given
			given = Rewards.prize(g)
			medals += 1 if g.kind == "medal" else 0
		_is("the goals of %s go up" % mode, fine)
		_is("and going further in %s never gives a smaller prize" % mode, fair)
		_is("with 8 of one kind and 3 of the other", medals == (8 if mode == "free" else 3) and Rewards.GOALS[mode].size() == 11)
	_is("a further trophy gives more", Rewards.prize({ "kind": "trophy", "at": 10000 }) > Rewards.prize({ "kind": "trophy", "at": 5000 }))
	_is("and more than a medal of the same metres", Rewards.prize({ "kind": "trophy", "at": 1000 }) > Rewards.prize({ "kind": "medal", "at": 1000 }))
	_is("the next goal is the first one missing", r.next("free").at == 1000 and r.next("competitive").at == 1500)

	var same := Rewards.new(r.save())
	_is("all of it is remembered", same.treats == r.treats and same.has("free", 500) and same.next("competitive").at == 1500)
	var strange := true
	for odd: String in ["", "x", "[]", "null", "{\"treats\":-4,\"won\":7}", "{\"treats\":\"9\",\"won\":[3,null,\"free 7\"]}"]:
		var o := Rewards.new(odd)
		strange = strange and o.treats == 0 and not o.has("free", 250)
	_is("strange memories count as none", strange)
	var later: Dictionary = JSON.parse_string(Rewards.new("{\"treats\":5,\"won\":[\"free 99999\"],\"owned\":[\"hat\"]}").save())
	_is("what a newer game adds is not lost", later.owned == ["hat"] and later.treats == 5 and "free 99999" in later.won)

	var old := Rewards.new()
	_is("records from before win their medals", old.catch_up("free", 1200) and old.has("free", 1000) and not old.has("free", 1500))
	_is("with their prizes, once", old.treats > 0 and not old.catch_up("free", 1200))
	_is("numbers are easy to read", Rewards.number(1950) == "1950" and Rewards.number(12345) == "12\u00a0345" and Rewards.number(1000000) == "1\u00a0000\u00a0000")
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
