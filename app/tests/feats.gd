extends SceneTree
## The achievements: what each one asks for, what it gives in each mode, that it is given once, and that breeds and statuettes are never sold.
##   godot --headless --path app -s res://tests/feats.gd

var _bad := 0

func _init() -> void:
	# What the achievement of Loki asks for
	for m: String in ["hard", "competitive"]:
		var r := Rewards.new()
		var run := r.run(m)
		var at := 800 if m == "competitive" else 1000
		_is("%s: nothing just before the goal" % m, run.dare(at - 0.1, 0).is_empty() and not r.owns("loki"))
		_is("%s: %d m without losing life give Loki, and no statuette yet" % [m, at], run.dare(at, 0) == ["loki"] and r.owns("loki") and not r.owns("gold_loki"))
		_is("%s: nor one metre before its own" % m, run.dare(1249.9, 0).is_empty())
		_is("%s: 1250 m give the statuette only in competitive" % m, run.dare(1250, 0) == (["gold_loki"] if m == "competitive" else []) and r.owns("gold_loki") == (m == "competitive"))
		var aurora := 1500 if m == "competitive" else 2000
		_is("%s: nothing just before the Aurora" % m, run.dare(aurora - 0.1, 0).is_empty() and not r.owns("aurora"))
		_is("%s: and %d m give it, with 1000 pieces" % [m, aurora], run.dare(aurora, 0) == ["aurora"] and r.owns("aurora") and r.treats == (2000 if m == "competitive" else 1000))
		_is("%s: only once, also in another mode" % m, run.dare(2300, 0).is_empty() and r.run(m).dare(5000, 0).is_empty() and not "aurora" in r.run("hard").dare(5000, 0) + r.run("competitive").dare(5000, 0) and run.given == (["loki", "gold_loki", "aurora"] if m == "competitive" else ["loki", "aurora"]))
		var half := Rewards.new()
		var then := half.run(m)
		then.dare(1000, 0)
		_is("%s: a hit after winning Loki leaves him, and loses the statuette" % m, then.dare(1250, 1).is_empty() and half.owns("loki") and not half.owns("gold_loki"))
		_is("%s: and it is not put on in the middle of a walk" % m, r.worn("breed") == "noha")
		var hurt := Rewards.new()
		_is("%s: with one hit, nothing" % m, hurt.run(m).dare(9000, 1).is_empty() and not hurt.owns("loki"))
	# The Phoenix is for the metres alone, hurt or not, and further in the calmer levels
	for goal: Array in [["free", 18000], ["hard", 17000], ["competitive", 15000]]:
		var r := Rewards.new()
		var run := r.run(goal[0])
		_is("%s: the Phoenix waits for its %d m" % goal, not "phoenix" in run.dare(goal[1] - 0.1, 2))
		_is("%s: and comes with 3000 pieces" % goal[0], run.dare(goal[1], 2) == ["phoenix"] and r.treats == 3000)
		_is("%s: once, whatever the mode" % goal[0], ["free", "hard", "competitive"].all(func(m: String) -> bool: return not "phoenix" in Rewards.new(r.save()).run(m).dare(40000, 2)))
		_is("%s: with no sign, for it is too far" % goal[0], Feats.pending(goal[0], Rewards.new("{\"owned\":[\"loki\",\"gold_loki\",\"aurora\"]}")) == "")
	_is("the easy level never gives it", Rewards.new().run("easy").dare(90000, 0).is_empty())
	_is("what goes in the hall is neither sold, nor worn, nor in the collection", ["aurora", "phoenix"].all(func(id: String) -> bool:
		var r := Rewards.new("{\"treats\":99999,\"owned\":[\"%s\"]}" % id)
		return not Rewards.new("{\"treats\":99999}").buy(id) and not r.wear(id) and not Goods.LIST[id].shelf in Goods.shelves(false)))
	_is("the Aurora is a surprise until it is won", Goods.picture("aurora", false) == "trophy_secret" and Goods.picture("aurora") == "trophy_aurora" and Goods.picture("loki", false) == "good_loki")
	for m: String in ["easy", "free"]:
		var r := Rewards.new()
		_is("%s gives none" % m, r.run(m).dare(9000, 0).is_empty() and not r.owns("loki") and Feats.pending(m, r) == "")
	var late := Rewards.new()
	late.run("hard").dare(1250, 0)
	_is("whoever won him in hard still gets the statuette in competitive", late.run("competitive").dare(1250, 0) == ["gold_loki"] and late.owns("gold_loki"))

	# The sign of the walk
	var r := Rewards.new()
	_is("the walk shows it while there is something to win", Feats.pending("hard", r) == "unhurt" and Feats.pending("competitive", r) == "unhurt")
	r.run("hard").dare(1000, 0)
	_is("then in hard for the Aurora, in competitive for the statuette", Feats.pending("hard", r) == "unhurt_aurora" and Feats.pending("competitive", r) == "unhurt_gold")
	r.run("competitive").dare(1250, 0)
	_is("and after it, for the Aurora", Feats.pending("competitive", r) == "unhurt_aurora")
	r.run("competitive").dare(1500, 0)
	_is("with all of them there is none", Feats.pending("hard", r) == "" and Feats.pending("competitive", r) == "")
	_is("a hit breaks it", Feats.stands("unhurt", 0) and not Feats.stands("unhurt", 1))

	# The statuette brings kibble
	var paid := Rewards.new()
	var walk := paid.run("competitive")
	walk.dare(1000, 0)
	_is("Loki brings no kibble", paid.treats == 0 and walk.earned() == 0)
	walk.dare(1250, 0)
	_is("the statuette does, and the walk counts it as a prize", paid.treats == 1000 and walk.prizes == 1000 and walk.earned() == 1000)
	walk.dare(1300, 0)
	paid = Rewards.new(paid.save())
	paid.run("competitive").dare(1499, 0)
	_is("only once, also another day", paid.treats == 1000)
	_is("and the collection says so", "1000 croquetas" in Goods.asks("gold_loki") and not "croquetas" in Goods.asks("loki"))

	# They are not sold
	var rich := Rewards.new("{\"treats\":999999}")
	_is("neither Loki nor the statuette can be bought", not rich.buy("loki") and not rich.buy("gold_loki") and rich.treats == 999999 and not rich.owns("loki"))
	_is("nor worn without winning them", not rich.wear("loki") and rich.worn("breed") == "noha")
	_is("the store does not show them, the collection does", not "breed" in Goods.shelves(true) and not "statue" in Goods.shelves(true) and Goods.shelves(true) == ["harness", "clothes", "prey"] and "breed" in Goods.shelves(false) and "statue" in Goods.shelves(false))
	_is("what is missing says how to win it", Goods.asks("loki") == "Llega a 1000 m en Difícil o a 800 m en competitivo sin perder vida." and Goods.asks("phoenix") == "Llega a 18\u00a0000 m en Normal, a 17\u00a0000 m en Difícil o a 15\u00a0000 m en competitivo. Da 3000 croquetas." and "1250 m" in Goods.asks("gold_loki") and "ifícil" in Goods.asks("loki") and "ompetitivo" in Goods.asks("loki") and "ompetitivo" in Goods.asks("gold_loki") and not "ifícil" in Goods.asks("gold_loki"))
	for f: Dictionary in Feats.LIST.values():
		for m: String in f.gives:
			_is("what an achievement gives exists, and only it gives it", f.gives[m].all(func(id: String) -> bool: return Goods.LIST.has(id) and Goods.LIST[id].has("feat") and Feats.LIST[Goods.LIST[id].feat] == f))

	# Kept
	late.treats = 5000
	_is("Loki can be chosen, with any harness and clothes", late.wear("loki") and late.buy("blue") and late.buy("scarf") and late.worn("breed") == "loki" and late.worn("harness") == "blue" and late.worn("clothes") == "scarf")
	var same := Rewards.new(late.save())
	_is("and is remembered", same.owns("loki") and same.owns("gold_loki") and same.worn("breed") == "loki" and same.treats == 2200)
	_is("Noha comes back", same.wear("noha") and same.worn("breed") == "noha" and same.owns("loki"))
	_is("a statuette is not worn, and a breed is not taken off", not same.wear("gold_loki") and not same.take_off("breed"))
	_is("what was won before there were achievements stays", Rewards.new("{\"treats\":7,\"won\":[\"free 250\"],\"owned\":[\"fox\"],\"worn\":{\"prey\":\"fox\"}}").worn("prey") == "fox")

	# The rules count the hits: a bone does not mend them, and slipping is not one
	var game := Rules.new("hard", 3, true)
	_is("a walk starts without hits", game.hits == 0)
	game.phase = "chase"
	game._take_hit()
	game.hp = Rules.MAX_HP
	_is("a hit counts, even if life comes back", game.hits == 1)
	# The locks of a breed are seen from both sides, and the one that looks along their normals has to be the visible one (clockwise). Otherwise the sun behind turns them white
	for name: String in ["lokiFringe", "lokiFringeLow"]:
		var a := (load("res://assets/meshes/%s.res" % name) as ArrayMesh).surface_get_arrays(0)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var index: PackedInt32Array = a[Mesh.ARRAY_INDEX]
		var wrong := 0
		for i in range(0, index.size(), 3):
			if (v[index[i + 1]] - v[index[i]]).cross(v[index[i + 2]] - v[index[i]]).dot(a[Mesh.ARRAY_NORMAL][index[i]] + a[Mesh.ARRAY_NORMAL][index[i + 1]] + a[Mesh.ARRAY_NORMAL][index[i + 2]]) > 0: wrong += 1
		_is("%s: its locks face outwards (%d of %d do not)" % [name, wrong, index.size() / 3], wrong < index.size() / 3 * 0.02)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
