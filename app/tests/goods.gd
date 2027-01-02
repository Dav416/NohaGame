extends SceneTree
## The store: what each thing costs, that it is paid once, what is worn, and that nothing is lost.
##   godot --headless --path app -s res://tests/goods.gd

var _bad := 0

func _init() -> void:
	_is("a harness costs 800, clothes 2000 and an animal 8000", Goods.on("harness", true).size() == 9 and Goods.on("harness", true).all(func(id: String) -> bool: return Goods.LIST[id].price == 800) and Goods.LIST.scarf.price == 2000 and Goods.LIST.fox.price == 8000)
	_is("everything is in a shelf that exists", Goods.LIST.values().all(func(g: Dictionary) -> bool: return Goods.SHELVES.has(g.shelf) or g.shelf == "hall"))
	_is("no two harnesses look the same, and each has its picture", _looks().size() == Goods.on("harness").size() and Goods.on("harness").all(func(id: String) -> bool: return ResourceLoader.exists("res://assets/ui/good_%s.png" % id)))
	_is("and each shelf starts with something of its own, or with nothing", Goods.START.keys() == Goods.SHELVES.keys() and Goods.START.values().all(func(id: String) -> bool: return id == "" or Goods.LIST[id].price == 0))

	var r := Rewards.new("{\"treats\":799,\"won\":[\"free 250\"]}")
	_is("at the start she wears her own things", r.worn("harness") == "orange" and r.worn("clothes") == "" and r.worn("prey") == "squirrel")
	_is("which are already his", r.owns("orange") and r.owns("squirrel") and not r.owns("blue"))
	_is("one piece short buys nothing", not r.buy("blue") and r.treats == 799 and not r.owns("blue"))
	_is("nor is it worn without having it", not r.wear("blue") and r.worn("harness") == "orange")
	r.treats = 800
	_is("with just enough it is his, and worn", r.buy("blue") and r.treats == 0 and r.owns("blue") and r.worn("harness") == "blue")
	r.treats = 5000
	_is("it is never paid twice", not r.buy("blue") and r.treats == 5000)
	_is("what does not exist is not sold", not r.buy("hat") and not r.buy("") and not r.buy("orange") and r.treats == 5000)
	_is("the first harness can be worn again", r.wear("orange") and r.worn("harness") == "orange" and r.owns("blue"))
	_is("the scarf goes with any harness", r.buy("scarf") and r.treats == 3000 and r.worn("clothes") == "scarf" and r.worn("harness") == "orange")
	_is("clothes can be taken off, and stay his", r.take_off("clothes") and r.worn("clothes") == "" and r.owns("scarf"))
	_is("but not the harness, nor what she chases", not r.take_off("harness") and not r.take_off("prey") and r.worn("harness") == "orange" and r.worn("prey") == "squirrel")
	r.wear("scarf")
	r.wear("blue")

	var same := Rewards.new(r.save())
	_is("all of it is remembered", same.treats == 3000 and same.owns("blue") and same.owns("scarf") and same.worn("harness") == "blue" and same.worn("clothes") == "scarf" and same.has("free", 250))
	var run := same.run("free")
	run.reach(500)
	_is("walks go on giving as before", same.treats == 3000 + 50 + Rewards.prize(Rewards.GOALS.free[1]))

	var later: Dictionary = JSON.parse_string(Rewards.new("{\"treats\":5,\"owned\":[\"hat\",\"blue\"],\"worn\":{\"harness\":\"gold\",\"hats\":\"hat\"}}").save())
	_is("what a newer game sold is not lost", "hat" in later.owned and "blue" in later.owned and later.worn.hats == "hat" and later.worn.harness == "gold")
	var fine := true
	for odd: String in ["{\"owned\":7,\"worn\":[1]}", "{\"owned\":[3,null],\"worn\":{\"harness\":4,\"clothes\":\"fox\",\"prey\":\"blue\"}}", "{\"worn\":{\"harness\":\"pink\"}}"]:
		var o := Rewards.new(odd)
		fine = fine and o.worn("harness") == "orange" and o.worn("clothes") == "" and o.worn("prey") == "squirrel" and not o.owns("pink")
	_is("strange memories wear her own things", fine)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _looks() -> Dictionary:
	var all := {}
	for id: String in Goods.on("harness"): all[[Goods.LIST[id].color, Goods.trim(id)]] = id
	return all

func _is(what: String, ok: bool) -> void:
	if not ok: _bad += 1
	print("  ok   " if ok else "  BAD  ", what)
