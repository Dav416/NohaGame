class_name Shop extends Control
## The store and the collection: the same shelves, to buy from in one and to choose from in the other. It leaves room for Noha, who tries on what is chosen. See Goods.

signal tried(look: Dictionary, instead: String) ## shelf: what to show on it. instead: an animal or a statuette that is seen in the place of the dog, or none
signal traded(bought: bool) ## something to remember: he bought it, or changed what is worn
signal closed

const COLUMNS := 5
var all: Rewards
var shelf := "harness"
var chosen := ""
var _plate := Rect2()
var _lying := false
var _views := Look.Choice.new({ "shop": "Tienda", "mine": "Colección" })
var _shelves := Look.Choice.new(Goods.SHELVES)
var _have := Look.Words.new("", 18, 800, Look.AMBER)
var _name := Look.Words.new("", 20, 700)
var _tells := Look.Words.new("", 16, 500, Look.PALE)
var _act := Look.Tap.new("Comprar", 17, 800, Color.WHITE, Look.pill(Look.ORANGE, 24))
var _done := Look.Tap.new("Listo", 17, 600)
var _tiles := {} # id: Tile
var _last: Array = [] # how it was arranged

func _init() -> void:
	visible = false
	mouse_filter = MOUSE_FILTER_STOP
	_views.value = "shop"
	_shelves.value = shelf
	_views.chosen.connect(func(_v: String) -> void: _open_shelf(shelf if shelf in Goods.shelves(_selling()) else "harness"))
	_shelves.chosen.connect(_open_shelf)
	_act.tapped.connect(_do)
	_done.underlined = true
	_done.tapped.connect(close)
	for o: Control in [_views, _shelves, _have, _name, _tells, _act, _done]: add_child(o)
	for id: String in Goods.LIST:
		if Goods.LIST[id].shelf == "hall": continue # a trophy: see Screens.Hall
		var t := Tile.new(id)
		t.tapped.connect(_choose.bind(id))
		add_child(t)
		_tiles[id] = t

func open() -> void:
	_views.value = "shop"
	visible = true
	_open_shelf("harness")
func close() -> void:
	visible = false
	tried.emit(_worn(), "")
	closed.emit()

func _selling() -> bool: return _views.value == "shop"
func _worn() -> Dictionary:
	var look := {}
	for s: String in Goods.SHELVES: look[s] = all.worn(s)
	return look

func _open_shelf(s: String) -> void:
	shelf = s
	_shelves.value = s
	var here := Goods.on(shelf, _selling())
	_shelves.only = Goods.shelves(_selling())
	_choose(all.worn(shelf) if all.worn(shelf) in here else here[0])

func _choose(id: String) -> void:
	chosen = id
	var look := _worn()
	if _selling() or all.owns(id): look[shelf] = id
	tried.emit(look, look.prey if shelf == "prey" else id if shelf in Goods.KEPT and all.owns(id) else "")
	_show()

func _do() -> void:
	if not all.owns(chosen):
		if not _selling():
			_views.value = "shop"
			_shelves.only = Goods.shelves(true)
			_choose(chosen)
			return
		if not all.buy(chosen): return
		traded.emit(true)
	else:
		if all.worn(shelf) == chosen: all.take_off(shelf)
		else: all.wear(chosen)
		traded.emit(false)
		if all.worn(shelf) == "": # seen without it
			tried.emit(_worn(), "")
			_show()
			return
	_choose(chosen)

func _show() -> void:
	var g: Dictionary = Goods.LIST[chosen]
	var on := all.worn(shelf) == chosen
	var price := Goods.price(chosen)
	var missing := price - all.treats
	_have.text = Rewards.number(all.treats)
	_have.accessibility_name = "Tienes %s croquetas" % _have.text
	_name.text = g.name
	_tells.text = g.tells if _selling() or all.owns(chosen) else Goods.asks(chosen) if g.has("feat") else "Cuesta %s croquetas en la tienda." % Rewards.number(price)
	_act.disabled = false
	var says := "Comprar por %s" % Rewards.number(price)
	if all.owns(chosen) and shelf in Goods.KEPT:
		says = "Ganada"
		_act.disabled = true
	elif all.owns(chosen):
		says = "Usar"
		if on and Goods.START[shelf] == "": says = "Quitar"
		elif on:
			says = "En uso"
			_act.disabled = true
	elif g.has("feat"):
		says = "Falta el logro"
		_act.disabled = true
	elif not _selling(): says = "Ver en la tienda"
	elif missing > 0:
		says = "Te faltan %s" % Rewards.number(missing)
		_act.disabled = true
	_act.words.text = says
	_act.accessibility_name = says + (" croquetas" if says.contains("faltan") or says.contains("por") else "")
	var here := Goods.on(shelf, _selling())
	for id: String in _tiles:
		_tiles[id].visible = id in here
		_tiles[id].show_as(id == chosen, all.owns(id), all.worn(Goods.LIST[id].shelf) == id, _selling())
	if _last: arrange.callv(_last)

func arrange(whole: Vector2, edge: Rect2, short: bool) -> void:
	_last = [whole, edge, short]
	size = whole
	if not all or chosen == "": return
	_lying = short and whole.x > whole.y
	var outside := whole.x * 0.58 if _lying else minf(whole.x, 560)
	var left := whole.x - outside if _lying else (whole.x - outside) / 2
	var pad := 14.0 if whole.x < 350 else 20.0
	var x := left + pad
	var wide := outside - pad * 2 - (edge.size.x if _lying else 0.0)
	var gap := 4.0 if _lying else 8.0
	# From the top of the plate, and then all of it down to its place
	var y := 8.0 if _lying else 14.0
	for c: Look.Choice in [_views, _shelves]:
		c.narrow = whole.x < 350 or _lying
		c.letters = 15 if whole.x < 350 or _lying else 17
	_views.arrange()
	_views.position = Vector2(x, y)
	_have.fit(_have.across(_have.text) + 2)
	_have.position = Vector2(x + wide - _have.size.x, y + (44 - _have.size.y) / 2)
	y += 44 + gap / 2
	_shelves.arrange(wide)
	_shelves.position = Vector2(x, y)
	y += _shelves.size.y + gap
	var here := Goods.on(shelf, _selling())
	var one := minf(92, wide / COLUMNS)
	var rows := ceilf(here.size() / float(COLUMNS))
	var tall := 68.0 if _lying and rows > 1 else 94.0 # two rows have to fit in a phone that lies down
	for i in here.size():
		var t: Tile = _tiles[here[i]]
		t.place(Rect2(x + (i % COLUMNS) * one, y + floorf(i / float(COLUMNS)) * tall, one - 4, tall - 4))
	y += rows * tall + gap
	_name.fit(wide)
	_name.position = Vector2(x, y)
	y += _name.size.y
	_tells.fit(wide)
	_tells.position = Vector2(x, y)
	y += _tells.size.y + gap * 1.5
	var across := maxf(170, _act.wide(24))
	_act.place(Rect2(x + wide - across, y, across, 48))
	_done.place(Rect2(x, y + 2, _done.wide(14), 44))
	y += 48 + (8.0 if _lying else 16.0) + edge.size.y
	var top := (whole.y - y) / 2 if _lying else whole.y - y
	for o: Control in [_views, _shelves, _have, _name, _tells, _act, _done] + here.map(func(id: String) -> Tile: return _tiles[id]): o.position.y += top
	_plate = Rect2(left, 0, outside, whole.y) if _lying else Rect2(left, top, outside, y)
	queue_redraw()

## What is left of the screen to see her, as Screens.room().
func room() -> Dictionary:
	if _lying: return { "left": -0.95, "right": 2 * _plate.position.x / size.x - 1.05, "bottom": -0.9, "top": 0.9 }
	return { "left": -0.9, "right": 0.9, "bottom": 1 - 2 * (_plate.position.y - 10) / size.y, "top": 0.86 }

func _draw() -> void:
	var box := Look.pill(Look.SHEET, 0)
	if not _lying:
		box.corner_radius_top_left = 26
		box.corner_radius_top_right = 26
	draw_style_box(box, _plate)
	draw_texture_rect(Look.picture("treat"), Rect2(_have.position.x - 32, _have.position.y + _have.size.y / 2 - 13, 26, 26), false)

## One thing of a shelf: its picture, and its price or whether he has it. In the collection, what is missing is only its outline.
class Tile extends Look.Tap:
	var id: String
	var _picked := false
	var _his := false
	var _on := false
	var _selling := true
	func _init(p_id: String) -> void:
		super()
		id = p_id
	func show_as(picked: bool, his: bool, on: bool, selling: bool) -> void:
		_picked = picked; _his = his; _on = on; _selling = selling
		accessibility_name = "%s, %s" % [Goods.LIST[id].name, "en uso" if on else "tuyo" if his else "con un logro" if Goods.LIST[id].has("feat") else "%d croquetas" % Goods.price(id)]
		queue_redraw()
	func _draw() -> void:
		draw_style_box(Look.pill(Color(1, 1, 1, 0.13 if _picked else 0.06), 14, 2 if _picked else 0, Look.AMBER), Rect2(Vector2.ZERO, size))
		var side := size.y - 32
		draw_texture_rect(Look.picture("good_" + id), Rect2((size.x - side) / 2, 4, side, side), false, Color.WHITE if _his or _selling else Color(0, 0, 0, 0.6))
		var f := Look.font(700)
		var says := "En uso" if _on else ("Ganada" if Goods.LIST[id].shelf in Goods.KEPT else "Tuyo" if Goods.LIST[id].get("him", true) else "Tuya") if _his else "Logro" if Goods.LIST[id].has("feat") else Rewards.number(Goods.price(id))
		var px := 14
		while px > 11 and f.get_string_size(says, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > size.x - 8: px -= 1
		var wide := f.get_string_size(says, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
		var costs: bool = not _his and not Goods.LIST[id].has("feat")
		var bit := 17.0 if costs else 0.0
		var from := (size.x - wide - bit) / 2
		if costs: draw_texture_rect(Look.picture("treat"), Rect2(from, size.y - 24, 15, 15), false)
		draw_string(f, Vector2(from + bit, size.y - 11), says, HORIZONTAL_ALIGNMENT_LEFT, -1, px, Look.AMBER if _on else Look.CREAM)
