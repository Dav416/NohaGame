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
	_is("and has goals of its own", hard.won.size() == 4 and hard.won[-1].kind == "medal" and r.has("competitive", 1000) and not r.has("free", 1000))
	before = r.treats
	hard.reach(10)
	_is("a step back takes nothing away", hard.metres_pay == 200 and r.treats == before)

	var some := Rewards.new()
	var easy := some.run("easy")
	easy.reach(12000)
	_is("the easy level gives five pieces every 100 m", easy.metres_pay == 600 and some.treats == 600)
	_is("and neither medals nor trophies", easy.won.is_empty() and Rewards.new(some.save()).next("free").at == 250 and not some.catch_up("easy", 12000))
	var tough := some.run("hard")
	tough.reach(600)
	_is("the hard level wins the medals of the free mode", tough.won.size() == 2 and some.has("free", 500) and tough.shelf() == "free")
	_is("which are not won again in the normal one", not some.catch_up("free", 600))
	var pays: Array = ["easy", "free", "hard", "competitive"].map(func(m: String) -> int:
		var one := Rewards.new().run(m)
		one.reach(1000)
		return one.metres_pay)
	_is("the harder, the more kibble for the same metres", pays == [50, 100, 150, 200])
	var both := Rewards.new()
	both.run("free").reach(250)
	_is("a medal of the normal level gives 15", both.treats == 25 + 15)
	var up := both.run("hard")
	up.reach(250)
	_is("and nothing more in the hard one", up.prizes == 0 and up.won.is_empty() and both.treats == 40 + 37)
	both = Rewards.new(both.save())
	_is("nor after closing the game", not both.catch_up("hard", 250) and not both.catch_up("free", 250) and both.treats == 40 + 37)
	var direct := Rewards.new()
	direct.run("hard").reach(250)
	_is("straight in the hard one gives the same 15", direct.treats == 37 + 15 and not direct.catch_up("free", 250))
	var rival := Rewards.new()
	var race := rival.run("competitive")
	race.reach(1000)
	_is("and so does competitive: 15, 25, 40 and 50", race.prizes == 15 + 25 + 40 + 50)
	var sums: Array = ["free", "competitive"].map(func(m: String) -> int: return Rewards.GOALS[m].reduce(func(sum: int, g: Dictionary) -> int: return sum + Rewards.prize(g), 0))
	_is("all the prizes of the free mode give 11065, and those of competitive 9130", sums == [11065, 9130])
	var veteran := Rewards.new("{\"treats\":100,\"won\":[\"free 250\",\"competitive 250\",\"competitive 1000\"]}")
	_is("what was won before the levels is not paid again", not veteran.catch_up("free", 250) and not veteran.catch_up("competitive", 300) and veteran.treats == 100)
	var rich := Rewards.new("{\"treats\":900,\"won\":[\"free 250\",\"competitive 1000\"],\"paid\":{\"free 250\":20,\"competitive 1000\":400}}")
	rich.run("competitive").reach(0)
	rich = Rewards.new(rich.save())
	_is("whoever won more when they gave more keeps it, and is told so", rich.treats == 900 and rich.paid("free", Rewards.GOALS.free[0]) == 20 and rich.paid("competitive", Rewards.GOALS.competitive[3]) == 400)
	_is("and is not paid again", not rich.catch_up("free", 300) and not rich.catch_up("hard", 300) and rich.treats == 900)
	var odd_pay := Rewards.new("{\"treats\":1,\"won\":[\"free 250\"],\"paid\":{\"free 250\":\"x\",\"free 500\":-7}}")
	_is("a strange payment counts as the old one", odd_pay.paid("free", Rewards.GOALS.free[0]) == 15)
	var far := Records.new("{\"easy\":9000,\"free\":700,\"hard\":1300,\"competitive\":4000}")
	_is("each level has its own record", far.best("easy") == 9000 and far.best("free") == 700 and far.best("hard") == 1300)
	_is("and the hall counts the best of those that win medals", far.furthest("free") == 1300 and far.furthest("competitive") == 4000)
	var past := Records.new("{\"free\":2500,\"competitive\":4920}")
	_is("a record from before is that of the normal level", past.best("free") == 2500 and past.best("competitive") == 4920 and past.best("easy") == 0 and past.best("hard") == 0)
	_is("every mode knows what it gives", Rules.ENDLESS.keys().all(func(m: String) -> bool: return Rewards.SHELF.has(m) and Rewards.TIMES.has(m)))

	for mode: String in Rewards.GOALS:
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
		_is("with %d medals, and trophies after them" % medals, medals == 4 and Rewards.GOALS[mode].size() == 12 and Rewards.GOALS[mode].slice(medals).all(func(g: Dictionary) -> bool: return g.kind == "trophy"))
	_is("the metals of the free mode go up to the sky", Rewards.GOALS.free.map(func(g: Dictionary) -> String: return g.metal) == ["bronze", "silver", "gold", "platinum", "bronze", "silver", "gold", "platinum", "dawn", "dusk", "moon", "galaxy"])
	_is("and those of competitive, through the gems to the lava", Rewards.GOALS.competitive.map(func(g: Dictionary) -> String: return g.metal) == ["bronze", "silver", "gold", "platinum", "gold", "platinum", "amethyst", "sapphire", "ruby", "emerald", "diamond", "lava"])
	_is("the last one of competitive, at 12000 m, gives 2400", Rewards.GOALS.competitive[-1].at == 12000 and Rewards.prize(Rewards.GOALS.competitive[-1]) == 2400)
	_is("the first trophies of the free mode give half of what competitive does", Rewards.GOALS.free.slice(4, 7).map(func(g: Dictionary) -> int: return Rewards.prize(g)) == [200, 300, 400])
	_is("the gems are only for competitive", Rewards.GOALS.free.all(func(g: Dictionary) -> bool: return not g.metal in ["amethyst", "sapphire", "ruby", "emerald", "diamond"]))
	_is("every metal has its name", Rewards.GOALS.values().all(func(l: Array) -> bool: return l.all(func(g: Dictionary) -> bool: return Rewards.METALS.has(g.metal))))
	var long_ago := Rewards.new("{\"won\":[\"free 2000\",\"free 3000\",\"free 4000\",\"free 5000\",\"competitive 1000\"]}")
	_is("what changed between medal and trophy still tells what it gave", [4, 5, 6, 7].map(func(i: int) -> int: return long_ago.paid("free", Rewards.GOALS.free[i])) == [100, 150, 200, 250] and long_ago.paid("competitive", Rewards.GOALS.competitive[3]) == 200 and not long_ago.catch_up("competitive", 200))
	_is("every picture of the hall is there", ["free", "competitive"].all(func(m: String) -> bool: return range(Rewards.GOALS[m].size()).all(func(i: int) -> bool: return ResourceLoader.exists("res://assets/ui/%s.png" % Screens.Hall.picture(m, i)))) and ["trophy_aurora", "trophy_phoenix", "trophy_phoenix_dark", "trophy_secret"].all(func(p: String) -> bool: return ResourceLoader.exists("res://assets/ui/%s.png" % p)))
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
	var tried := Rewards.new("{\"treats\":50,\"won\":[\"free 250\"]}")
	var as_it_was := tried.save()
	for i in 3: # again and again
		var walk := tried.run("hard")
		walk.reach(300)
		walk.reach(1200)
		walk.undo()
	_is("a walk given up leaves no kibble and no goals, however many times", tried.save() == as_it_was)
	var usual := tried.run("hard")
	_is("and its goals can still be won", usual.reach(600) and tried.has("free", 500) and tried.treats == 50 + usual.earned())
	var brave := tried.run("competitive")
	var had := tried.treats
	brave.reach(1250)
	brave.dare(1250, 0)
	brave.undo()
	_is("but the achievements stay, with what they gave", tried.owns("loki") and tried.owns("gold_loki") and tried.treats == had + Goods.LIST.gold_loki.treats and not tried.has("competitive", 250))
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
