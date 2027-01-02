class_name Screens extends Control
## Everything that is not the park: the marker, the menu and the panels, the tutorial and the settings.
## Places and sizes are those of prototipo/style.css, in its pixels; `small`, `short` and `lying` are its media queries.

signal gone ## out for a walk, or back to it
signal left ## out of a run
signal lesson_asked ## how to play, by playing
signal paused
signal again_asked ## the same walk from 0 m, from the pause
signal mode_chosen(k: String)
signal quality_chosen(k: String)
signal defaults_asked
signal settings_closed
signal shop_asked ## the store, from the menu or from the end of a walk

const PAD := Look.PAD
const LEVELS := { "easy": "Fácil", "free": "Normal", "hard": "Difícil" }

var kind := "free": set = _set_kind
var humming := true ## the speaker of the menu turns off the music there, and only there
var calm := false
var _sound: GameSound
var _store: Store
var _mixer: Mixer
var _mode := "loading"
var _ready_now := false
var _small := true
var _short := false
var _lying := false
var _edge := Rect2() # what the notch and the bars of the phone take from each side: left, top, right, bottom
var _record := false
var _clock := 0.0
var _started := {} # when each effect started

var _cover := ColorRect.new()
var _hurt := ColorRect.new()
# marker
var _hud := Control.new()
var _hearts := Control.new()
var _hp := 6
var _metres := Look.Words.new("0 m", 20)
var _pause_button := Look.Tap.new("II", 14, 800, Look.CREAM, Look.pill(Color(0, 0, 0, 0.4), 22, 2, Look.CREAM))
var _bar := Control.new()
var _progress := 0.0
var _bone := Control.new()
var _bone_state := ""
var _pieces := 0
var _bone_alpha := 1.0
var _call := Look.Words.new("", 30, 800)
var _triumph := Control.new()
var _triumph_words := Look.Words.new("", 46, 800)
var _triumph_shows := "" # instead of the coin
var _feat := Control.new() # the achievement that can be won in this walk, and how much is left
var _feat_id := ""
var _feat_gives := ""
var _feat_says := ""
var _feat_done := 0.0
var _feat_stands := false
var _tug := TextureRect.new()
var _tug_way := 0
# panel
var _panel := Control.new()
var _title := Look.Words.new("Noha Game", 46, 700)
var _text := Look.Words.new("Cargando…", 18)
var _logo := Control.new() # the name of the game in the menu, and that of the dog at the end of a walk
var dog := "noha": ## the breed of the one that walks
	set(breed):
		dog = breed
		for use: String in ["face", "triumph", "panel"]: Look.picture(_coin(use)) # now, and not in the middle of a walk
		for on: Control in [_bar, _triumph, _panel]: on.queue_redraw()
var _drawn := "" # which of them, or "" when the title is in letters
var _pick := Look.Tap.new("Libre", 16, 700, Look.CREAM, Look.pill(Color("#1a0f08", 0.62), 22, 1, Color(Look.CREAM, 0.35))) # says the mode, and opens its page
var _purse := Look.Tap.new("0", 16, 800, Look.CREAM, Look.pill(Color("#1a0f08", 0.5), 22, 1, Color(Look.CREAM, 0.35)))
var _modes := Look.Choice.new({ "free": "Libre", "competitive": "Competitivo" })
var _levels := Look.Choice.new(LEVELS) # of the free mode: see Rules.LEVELS
var _go := Look.Tap.new("¡A pasear!", 20, 800, Color.WHITE)
var _again := Look.Tap.new("Reiniciar", 13, 700)
var _more: Array[Look.Tap] = []
var _gift := Control.new() # what the run gave: medals, kibble and what comes next
var _gift_words: Array[Look.Words] = [Look.Words.new("", 22, 800, Look.AMBER), Look.Words.new("", 16, 500, Look.PALE)]
var _gift_won: Array[String] = []
var _gift_high := 0.0
var _tune := Look.Tap.new("", 0, 0, Look.CREAM, Look.pill(Color(0, 0, 0, 0.4), 22, 2, Look.CREAM))
var _coin_at := Rect2()
# sheets
var coach := Coach.new()
var _settings: Sheet
var _hall: Hall
var _choice: Sheet
var _out := Look.Tap.new("¡A pasear!", 18, 800, Color.WHITE, Look.pill(Look.ORANGE, 24))
var about := func() -> String: return "" ## what there is to know of the mode that is chosen
var shop := Shop.new()
var _quality := Look.Choice.new({ "low": "Baja", "medium": "Media", "high": "Alta" })
var _switch := Switch.new()
var _rows := {}
var _heads: Array = []
var _volumes := Control.new()
var _sampled := -1000

func _init(sound: GameSound, store: Store) -> void:
	_sound = sound
	_store = store
	_mixer = Mixer.new(store.read("noha-sound"))
	mouse_filter = MOUSE_FILTER_IGNORE
	calm = DisplayServer.accessibility_should_reduce_animation() == 1
	_sound.on = store.read("noha-muted") != "1"
	humming = store.read("noha-menu-quiet") != "1"
	_cover.color = Look.DARK
	_cover.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_cover)
	_make_hud()
	_make_panel()
	add_child(coach)
	_make_settings()
	_make_choice()
	_hall = Hall.new()
	add_child(_hall)
	add_child(shop)
	shop.closed.connect(func() -> void:
		_panel.visible = true
		_place())
	_show_volumes()
	set_sound(_sound.on)
	accessibility_live = AccessibilityServer.LIVE_POLITE

static func _layer(o: Control, draw: Callable) -> Control:
	o.mouse_filter = MOUSE_FILTER_IGNORE
	o.draw.connect(draw)
	return o
## Draws a picture that was made with room for its shadow: `r` is the picture itself, and `at` how wide it was thought.
static func _shaded(on: Control, name: String, r: Rect2, thought: float) -> void: on.draw_texture_rect(Look.picture(name), r.grow(PAD * r.size.x / thought), false)

# ---------- the marker

func _make_hud() -> void:
	_hud.mouse_filter = MOUSE_FILTER_IGNORE
	_hud.visible = false
	add_child(_hud)
	var red := ShaderMaterial.new() # box-shadow: inset 0 0 150px 40px
	red.shader = Shader.new()
	red.shader.code = """shader_type canvas_item;
uniform vec2 size = vec2(1.);
float much(float x) { x *= .0133333; float s = sign(x), a = abs(x); return .5 + .5 * s * (1. - exp(-1.2 * a * a - .777 * a - .0 )); }
void fragment() { vec2 p = UV * size, a = p - 40., b = size - 40. - p; COLOR = vec4(.702, .0706, .0392, .8 * (1. - much(a.x) * much(b.x) * much(a.y) * much(b.y)) * COLOR.a); }"""
	_hurt.material = red
	_hurt.mouse_filter = MOUSE_FILTER_IGNORE
	_hurt.visible = false
	add_child(_hurt)
	move_child(_hurt, 1)
	_hud.add_child(_layer(_hearts, func() -> void:
		var w := _hearts.size.x / 3.0 - 4
		for i in 3: _shaded(_hearts, "heart_%d" % clampi(_hp - i * 2, 0, 2), Rect2(i * (w + 6), 0, w, w * 30 / 32), 26)))
	_hud.add_child(_layer(_bar, _draw_bar))
	_metres.shadows = [[2, 6, Color(0, 0, 0, 0.667)]]
	_hud.add_child(_metres)
	_hud.add_child(_layer(_bone, _draw_bone))
	_hud.add_child(_layer(_feat, _draw_feat))
	_pause_button.words.shadows = [[2, 6, Color(0, 0, 0, 0.667)]]
	_pause_button.accessibility_name = "Pausa"
	_pause_button.tapped.connect(paused.emit)
	_hud.add_child(_pause_button)

	_call.centred = true
	_call.shadows = [[3, 14, Color(0, 0, 0, 0.733)]]
	_call.visible = false
	add_child(_call)
	_triumph.visible = false
	_triumph_words.centred = true
	_triumph_words.line = 1.15
	_triumph_words.spacing = -0.03
	_triumph_words.gold = true
	_triumph_words.shadows = [[6, 16, Color(0, 0, 0, 0.667)], [3, 2, Color("#5a1206")]]
	_triumph.add_child(_triumph_words)
	add_child(_layer(_triumph, _draw_triumph))
	_tug.texture = Look.picture("tug")
	_tug.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_tug.mouse_filter = MOUSE_FILTER_IGNORE
	_tug.visible = false
	add_child(_tug)

func _draw_bar() -> void:
	var w := _bar.size.x
	_bar.draw_style_box(Look.pill(Color(0, 0, 0, 0.4), 8, 2, Look.CREAM), Rect2(0, 0, w, 16))
	var long := (w - 4) * _progress
	if long > 0.5: # squeezed as a whole, as the prototype does to repaint nothing
		var above := PackedVector2Array()
		var below := PackedVector2Array()
		for x: float in [0.0, 0.4, 1.5, 3.0, 6.0, w - 10, w - 7, w - 5.5, w - 4.4, w - 4]: # cut by the round ends of the bar
			var at := minf(x, long)
			var near := clampf(6 - minf(at, w - 4 - at), 0, 6)
			var high := sqrt(36 - near * near)
			above.append(Vector2(2 + at, 8 - high))
			below.append(Vector2(2 + at, 8 + high))
			if x >= long: break
		for i in above.size() - 1:
			var one := Look.AMBER.lerp(Look.ORANGE, (above[i].x - 2) / long)
			var two := Look.AMBER.lerp(Look.ORANGE, (above[i + 1].x - 2) / long)
			_bar.draw_primitive(PackedVector2Array([above[i], above[i + 1], below[i + 1], below[i]]), PackedColorArray([one, two, two, one]), PackedVector2Array())
	_bar.draw_texture_rect(Look.picture("goal"), Rect2(w - 2 + 22, 2 + 6 - 31 * 0.6, 22, 31), false)
	_shaded(_bar, _coin("face"), Rect2(2 + long - 26, 8 - 26, 52, 52), 52)

func _draw_bone() -> void:
	var w := _bone.size.x
	_shaded(_bone, "bone_%d" % _pieces, Rect2(0, 0, w, w * 41 / 86), 88)
	var t := _since("piece") / 0.75
	if t >= 1: return
	t = Look.ease_in(t)
	var k := t / 0.25 if t < 0.25 else (t - 0.25) / 0.75
	var u := w / 86
	var at := Vector2(-3, -7) * k if t < 0.25 else Vector2(-3, -7).lerp(Vector2(-9, 46), k)
	_bone.draw_set_transform((Vector2(3, 3) + at) * u, deg_to_rad(-6 * k if t < 0.25 else lerpf(-6, -40, k)))
	_bone.draw_texture_rect(Look.picture("piece_%d" % _pieces), Rect2(-3 * u, -3 * u, w, w * 41 / 86), false, Color(1, 1, 1, 1 if t < 0.25 else 1 - k))

const FEAT := 46.0
## Its prize inside a ring that fills up. When it is lost it falls and fades.
func _draw_feat() -> void:
	if _feat_id == "": return
	var gone := 0.0 if _feat_stands else minf(1, _since("feat lost") / 0.9)
	if gone >= 1: return
	var fade := Color(1, 1, 1, 1 - gone)
	var c := Vector2.ONE * FEAT / 2
	_feat.draw_set_transform(Vector2(-6, 60) * gone * gone, -0.5 * gone)
	_feat.draw_circle(c, FEAT / 2, Color(0, 0, 0, 0.55 * fade.a), true, -1, true)
	_feat.draw_circle(c, FEAT / 2 - 5, Color(Look.CREAM, 0.92 * fade.a), true, -1, true)
	if _feat_done > 0.005: _feat.draw_arc(c, FEAT / 2 - 2, -PI / 2, -PI / 2 + TAU * _feat_done, maxi(3, roundi(48 * _feat_done)), Color(Look.AMBER if _feat_stands else Color("#d8402a"), fade.a), 3, true)
	var shows := Goods.picture(_feat_gives, false)
	_feat.draw_texture_rect(Look.picture(shows), Look.inside(shows, Rect2(c - Vector2.ONE * 15, Vector2.ONE * 30)), false, fade)
	var t := _since("feat")
	if t > 6.5: return
	var f := Look.font(700)
	var at := Vector2(FEAT + 8, c.y + 5)
	var clear := minf(1, (6.5 - t) / 0.6) * fade.a
	_feat.draw_string_outline(f, at, _feat_says, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, 6, Color(0, 0, 0, 0.55 * clear))
	_feat.draw_string(f, at, _feat_says, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(Look.CREAM, clear))
## The achievement of this walk, or "" for none.
func dare(id: String, gives: String, says: String) -> void:
	_feat_id = id
	_feat_gives = gives
	_feat_says = says
	_feat_done = 0
	_feat_stands = true
	_feat.visible = id != ""
	_feat.accessibility_name = says
	_mark("feat")
	_feat.queue_redraw()
func daring(done: float, stands: bool) -> void:
	if _feat_id == "": return
	if _feat_stands and not stands:
		_feat_stands = false
		_feat.accessibility_name = "Logro perdido en este paseo"
		_mark("feat lost")
	elif not _feat_stands:
		if _since("feat lost") < 1: _feat.queue_redraw()
		return
	if absf(done - _feat_done) < 0.004 and _since("feat") > 7: return # the ring needs no more
	_feat_done = done
	_feat.queue_redraw()

## The coin with the face of the dog that walks, for the "face" of the bar, the "triumph" or the "panel". Those of the others are made with tools/coins.mjs; without one, it is Noha's. The flag of the record always has hers: it is the sign of the game, and the record is of no dog.
func _coin(use: String) -> String:
	var his := "coin_%s_%s" % [use, dog]
	return his if ResourceLoader.exists("res://assets/ui/%s.png" % his) else "coin_" + use

func _draw_triumph() -> void:
	var t := _since("triumph")
	var turn := cos(TAU * Look.ease_out(fmod(t, 0.75) / 0.75)) if t < 1.5 and not calm else 1.0
	var c := _coin_at
	_triumph.draw_set_transform(c.get_center(), 0, Vector2(turn if absf(turn) > 0.01 else 0.01, 1))
	if _triumph_shows: _triumph.draw_texture_rect(Look.picture(_triumph_shows), Look.inside(_triumph_shows, Rect2(-c.size * 0.65, c.size * 1.3)), false)
	else: _shaded(_triumph, _coin("triumph"), Rect2(-c.size / 2, c.size), 72)

func _since(what: String) -> float: return _clock - _started.get(what, -1000.0)
func _mark(what: String) -> void: _started[what] = _clock

func play(with_record: bool, lesson := false) -> void:
	_mode = "play"
	_hud.visible = true
	_metres.visible = not lesson # those of the tutorial do not count
	coach.calm = calm
	coach.visible = false
	if lesson: coach.start()
	_bar.visible = with_record
	_metres.color = Look.CREAM
	_metres.queue_redraw()
	quiet()
	_triumph.visible = false
	hide_panel()
	_place()
func menu() -> void:
	_hud.visible = false
	coach.visible = false
	quiet()
	_triumph.visible = false
func hearts(hp: int) -> void:
	_hp = hp
	_hearts.accessibility_name = "Vidas: %s de 3" % String.num(hp / 2.0, 1).trim_suffix(".0")
	_hearts.queue_redraw()
func metres(m: int) -> void:
	var now := "%d m" % m
	if now == _metres.text: return
	_metres.text = now
	_metres.size.x = _metres.across(now)
	_metres.position.x = size.x - _edge.size.x - 74 - _metres.size.x
func progress(k: float) -> void:
	if k == _progress: return
	_progress = k
	_bar.queue_redraw()
func bone(state: String, pieces: int) -> void:
	if state == _bone_state and pieces == _pieces: return
	_bone_state = state
	_pieces = pieces
	_bone.visible = state != ""
	_bone.accessibility_name = "Hueso: en espera" if state == "rest" else "Hueso: %d de %d trozos" % [pieces, Rules.BONE_PIECES]
	_bone.queue_redraw()
func lose_piece(left_: int) -> void:
	bone(_bone_state, left_)
	_mark("piece")
func swell(what: String) -> void: _mark("swell " + what)
func hurt() -> void: _mark("hurt")
func call_out(text: String) -> void:
	_call.text = text
	_call.fit(size.x)
	_call.position.y = maxf(0.24 * size.y, coach.bottom() + 6)
	_call.accessibility_name = text
	_mark("call")
	_call.visible = true
func triumph(text: String, picture := "") -> void:
	_triumph_shows = picture
	_metres.color = Color("#ffd34d")
	_metres.queue_redraw()
	_call.visible = false
	_triumph_words.text = text
	_mark("triumph")
	_triumph.visible = true
	_place()
## The arrow of the pull: towards where she pulls, or 0 to hide it.
func tug(way: int) -> void:
	_tug_way = way
	_tug.visible = way != 0
	_tug.flip_h = way < 0
	_mark("tug")
func quiet() -> void:
	_call.visible = false
	tug(0)

# ---------- the panel

func _make_panel() -> void:
	add_child(_layer(_panel, _draw_panel))
	_title.centred = true
	_title.line = 1
	_title.spacing = -0.02
	_title.shadows = [[4, 18, Color(0, 0, 0, 0.667)]]
	_text.centred = true
	_text.balanced = true
	_modes.chosen.connect(func(k: String) -> void:
		kind = _levels.value if k == "free" else k # back to the difficulty he had
		mode_chosen.emit(kind))
	_levels.value = "free"
	_levels.chosen.connect(func(k: String) -> void:
		kind = k
		_store.write("noha-level", k)
		mode_chosen.emit(k))
	_go.box = Look.pill(Look.ORANGE, 27)
	_go.box.shadow_color = Color(0, 0, 0, 0.25)
	_go.box.shadow_size = 11
	_go.box.shadow_offset = Vector2(0, 5)
	_go.tapped.connect(_answer)
	_again.tapped.connect(_ask_again)
	for one: Array in [["Cómo jugar", "play", lesson_asked.emit], ["Ajustes", "settings", _open_settings], ["Salir", "leave", left.emit], ["Trofeos", "trophies", open_hall], ["Tienda", "shop", shop_asked.emit]]:
		var t := Look.Tap.new(one[0], 13, 700)
		_tag(t, one[1])
		t.tapped.connect(one[2])
		_more.append(t)
	_tag(_again, "again")
	for o: Control in [_title, _text, _layer(_gift, _draw_gift), _layer(_logo, _draw_logo), _pick, _go, _again] + _more: _panel.add_child(o)
	_gift.visible = false
	for w in _gift_words:
		w.centred = true
		w.balanced = true
		_gift.add_child(w)
	_tune.icon = Look.picture("loud")
	_tune.accessibility_name = "Silenciar la música del menú"
	_tune.tapped.connect(func() -> void:
		if _heard(): _hum(false)
		else:
			_hum(true)
			set_sound(true)
			_unmute("music")
			_sound.start())
	add_child(_tune)
	_pick.tapped.connect(open_modes)
	_pick.extra = _draw_pick
	_purse.tapped.connect(shop_asked.emit)
	_purse.extra = func() -> void: _purse.draw_texture_rect(Look.picture("treat"), Rect2(10, 9, 26, 26), false)
	add_child(_purse)

## A tag of the collar with its name below.
static func _tag(t: Look.Tap, picture: String) -> void:
	t.icon = Look.picture("menu_" + picture)
	t.stacked = true
	t.words.shadows = [[1, 4, Color(0, 0, 0, 0.667)]]

## To start again he has to say so twice: the button is next to the one that goes back, which is where the one to go on was.
var _asking := false
var _asked_from: Array[String] = [] # what the pause said
func _ask_again() -> void:
	if _asking:
		if _since("asked") > 0.5: again_asked.emit() # and not by touching twice without meaning to
		return
	_mark("asked")
	_asking = true
	_asked_from = [_title.text, _text.text, _go.words.text]
	_title.text = "¿Reiniciar?"
	_text.text = "Pierdes los metros, las croquetas y el récord de este paseo." if _metres.visible else "El tutorial empieza otra vez."
	_again.words.text = "Sí, reiniciar"
	_again.accessibility_name = _again.words.text
	_again.words.weight = 800
	_again.box = Look.pill(Color("#14877a"), 27, 3, Color("#ffc42e")) # its tag becomes a button as large as the other
	_again.box.shadow_color = Color(0, 0, 0, 0.25)
	_again.box.shadow_size = 11
	_again.box.shadow_offset = Vector2(0, 5)
	_again.stacked = false
	_again.icon = null
	_again.extra = func() -> void: _again.draw_texture_rect(Look.picture("menu_again"), Look.inside("menu_again", Rect2(10, 5, 40, _again.size.y - 10)), false)
	_go.words.text = "Volver"
	_go.accessibility_name = _go.words.text
	_place()
func _unask() -> void:
	_asking = false
	_again.words.text = "Reiniciar"
	_again.accessibility_name = _again.words.text
	_again.words.weight = 700
	_again.box = null
	_again.extra = Callable()
	_tag(_again, "again")
## The big button. While it is asked whether to start again, it goes back to what the pause says.
func _answer() -> void:
	if _asking:
		_mark("unasked")
		close_sheet()
	elif _since("unasked") > 0.5: gone.emit() # touching twice does not also go on with the walk

func _set_kind(k: String) -> void:
	kind = k
	var free := k in Rules.LEVELS
	_modes.value = "free" if free else k
	if free: _levels.value = k
	elif _store.read("noha-level") in Rules.LEVELS: _levels.value = _store.read("noha-level")
	_pick.words.text = "Libre · %s" % LEVELS[k] if free else "Competitivo"
	_pick.accessibility_name = "Modo: %s. Cambiar" % _pick.words.text
func _draw_logo() -> void: if _drawn: _logo.draw_texture_rect(Look.picture(_drawn), Look.inside(_drawn, Rect2(Vector2.ZERO, _logo.size)), false)
## The drawing of the name of a dog, or "" when there is none. They are made with tools/logo.mjs.
static func _name_of(dog: String) -> String:
	for id: String in Goods.on("breed"):
		if Goods.LIST[id].name == dog and ResourceLoader.exists("res://assets/ui/name_%s.png" % id): return "name_" + id
	return ""
func _draw_pick() -> void:
	var at := Vector2(_pick.size.x - 24, _pick.size.y / 2)
	_pick.draw_polyline(PackedVector2Array([at + Vector2(-6, -3), at + Vector2(0, 3), at + Vector2(6, -3)]), Look.AMBER, 2.5, true)
func _hum(on: bool) -> void:
	humming = on
	_remember_no("noha-menu-quiet", on)
func _remember_no(key: String, on: bool) -> void:
	if on: _store.forget(key)
	else: _store.write(key, "1")
func _heard() -> bool: return humming and _sound.live() and _mixer.gain("music") > 0

func _draw_panel() -> void:
	const EARTH := Color("#1a0f08")
	var s := _panel.size
	var ink := PackedColorArray([Color(EARTH, 0), Color(EARTH, 0), Color(EARTH, 0.902), Color(EARTH, 0.902)])
	var k := 0.26 * s.x if _lying else s.y * (0.62 if _mode == "menu" else 0.38) # the menu has little to read: more of her is seen
	for r: Array in ([[Rect2(0, 0, k, s.y), 0], [Rect2(k, 0, s.x - k, s.y), 2]] if _lying else [[Rect2(0, 0, s.x, k), 0], [Rect2(0, k, s.x, s.y - k), 2]]):
		var b: Rect2 = r[0]
		var a: Color = ink[r[1]]
		var z: Color = ink[2]
		_panel.draw_polygon(PackedVector2Array([b.position, Vector2(b.end.x, b.position.y), b.end, Vector2(b.position.x, b.end.y)]), PackedColorArray([a, z, z, a] if _lying else [a, a, z, z]))
	if _coin_panel.has_area(): _shaded(_panel, _coin("panel"), _coin_panel, 84)
var _coin_panel := Rect2()

## Letters that come up in the middle of a run, and the pictures of the marker. The blur of their shadows is made of many layers of letters:
## making them when they are needed stopped the game, most of all with a new record. They are made here, almost invisible, and again when the screen changes.
const TRIUMPHS := "¡Loki es tuyo! ¡Estatuilla dorada! ¡Trofeo Aurora! ¡Trofeo Fénix!"
const SAID := "¡Una ardilla! ¡Un zorro! ¡Último trozo! ¡Huele un hueso! ¡Medio corazón! ¡Perdiste un trozo! ¡Te engañó! ¡Acelera! ¡Más rápido! ¡Tirón! ¡La frenaste! ¡Eso es! ¡Otra vez! ¡Resbalón! ¡Casi te caes! ¡Lo frenaste!"
var _made := ""
func prepare(record: String) -> void:
	var now := "%s %s %s %s" % [_call.px, _triumph_words.px, _title.px, _metres.px]
	if now == _made: return
	_made = now
	for name: String in ["coin_triumph", "coin_panel", "coin_face", "goal", "treat", "heart_0", "heart_1", "heart_2", "bone_0", "bone_1", "bone_2", "bone_3", "piece_0", "piece_1", "piece_2", "tug"]: Look.picture(name)
	for id: String in Goods.on("breed"): if _name_of(Goods.LIST[id].name): Look.picture("name_" + id)
	for id: String in Goods.LIST: if Goods.LIST[id].has("feat"): for won: bool in [false, true]: Look.picture(Goods.picture(id, won)) # the sign of the walk, and winning it
	var all: Array[Control] = []
	for one: Array in [[_call, SAID], [_triumph_words, record + TRIUMPHS], [_title, "Pausa¿Reiniciar?" + "".join(Goods.on("breed").map(func(id: String) -> String: return Goods.LIST[id].name))], [_metres, "0123456789 m"]]:
		var like: Look.Words = one[0]
		var seen := ""
		for c: String in one[1]:
			if not seen.contains(c): seen += c
		var w := Look.Words.new(seen, like.px, like.weight)
		w.spacing = like.spacing
		w.shadows = like.shadows if one[0] != _title else [[4, 18, Color.BLACK], [6, 16, Color.BLACK], [3, 2, Color.BLACK]]
		w.gold = one[0] == _triumph_words
		w.modulate.a = 0.01
		add_child(w)
		w.fit(1e5)
		all.append(w)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	for w in all: w.queue_free()

func loading(k: float, first := false) -> void:
	say(("Preparando el juego por primera vez… %d%%" if first else "Cargando… %d%%") % roundi(k * 100), _go.words.text)
func say(text: String, button: String) -> void:
	_text.text = text
	_go.words.text = button
	_place()
func panel(title: String, text: String, button: String, mode: String, record := false) -> void:
	_unask()
	_mode = mode
	_record = record
	_title.text = title
	_title.gold = record
	_title.shadows = [[6, 16, Color(0, 0, 0, 0.667)], [3, 2, Color("#5a1206")]] if record else [[4, 18, Color(0, 0, 0, 0.667)]]
	_triumph.visible = false # the panel tells it too, and the notice would cover the dog
	_panel.visible = true
	if mode == "end": _hud.visible = false # the panel says it all, and the dog is seen whole
	say(text, button)
## What a run gave goes in the panel, under its words. Null for none.
func gift(run: Rewards.Run, all: Rewards) -> void:
	_gift.visible = run != null and (run.earned() > 0 or not run.given.is_empty())
	if not _gift.visible: return
	_gift_words[0].text = "+%s croquetas" % Rewards.number(run.earned())
	_gift_won = []
	for g: Dictionary in run.won: _gift_won.append(Hall.picture(run.shelf(), Rewards.GOALS[run.shelf()].find(g)))
	for id in run.given: _gift_won.append(Goods.picture(id))
	var where := "el salón" if run.given.all(func(id: String) -> bool: return Goods.LIST[id].shelf == "hall") else "la colección"
	_gift_words[1].text = ("Ganaste: %s. Mira %s. " % [" y ".join(run.given.map(func(id: String) -> String: return Goods.LIST[id].name)), where] if run.given else "") + ("%s son de premio. " % Rewards.number(run.prizes) if run.prizes else "") + "Tienes %s." % Rewards.number(all.treats)
	_gift.accessibility_name = ", ".join(run.won.map(func(g: Dictionary) -> String: return Rewards.title(g)))
	_gift.queue_redraw()
func _draw_gift() -> void:
	var w := _gift_words[0]
	_gift.draw_texture_rect(Look.picture("treat"), Rect2((_gift.size.x - w.across(w.text) - 38) / 2, w.position.y + 1, 30, 30), false)
	var one := 44.0 if _short else 58.0
	var step := minf(one * 0.9, _gift.size.x / maxf(1, _gift_won.size()))
	for i in _gift_won.size():
		_gift.draw_texture_rect(Look.picture(_gift_won[i]), Look.inside(_gift_won[i], Rect2(_gift.size.x / 2 + (i - _gift_won.size() / 2.0) * step + (step - one) / 2, 0, one, one)), false)
func hide_panel() -> void:
	_panel.visible = false
	if _cover.visible: _cover.visible = false
func ready_to_play(_with_quality: bool) -> void:
	_ready_now = true
	_cover.visible = false
	_sound.start()
	_place()
## Where the title starts, or the panel when it is at one side: the camera frames her in what is left. See Framing. The coin of a record may cover half its height of her: otherwise she would be too small.
func room() -> Dictionary:
	if shop.visible: return shop.room()
	if _lying: return { "left": -0.95, "right": 2 * _panel.position.x / size.x - 0.95, "bottom": -0.9, "top": 0.9 }
	var top := _panel.position.y + (_coin_panel.get_center().y if _coin_panel.has_area() else _title.position.y)
	if _drawn == "logo": top +=_logo.size.y + 72 # only her legs are behind the name of the game, and her paws come out below
	return { "left": -0.9, "right": 0.9, "bottom": 1 - 2 * (top - 8) / size.y, "top": 0.9 }

# ---------- where everything goes

func arrange(s: Vector2, dpr: float) -> void:
	size = s
	if OS.has_feature("mobile"):
		var safe := Rect2(DisplayServer.get_display_safe_area())
		var whole := s * dpr
		if safe.has_area(): _edge = Rect2((safe.position / dpr).max(Vector2.ZERO), ((whole - safe.end) / dpr).max(Vector2.ZERO))
	_small = s.x <= 640
	_short = s.y <= 480
	_lying = _short and s.x > s.y
	for o: Control in [_cover, _hud, _hurt]:
		o.position = Vector2.ZERO
		o.size = s
	(_hurt.material as ShaderMaterial).set_shader_parameter("size", s)
	_place()

func _place() -> void:
	if size.x < 1: return
	var top := _edge.position.y
	var right := size.x - _edge.size.x
	var vw := size.x / 100
	var heart := clampf(3.4 * vw, 26, 42)
	_hearts.position = Vector2(_edge.position.x + 22, 18 + top)
	_hearts.size = Vector2(heart * 3 + 12, heart * 30 / 32)
	_hearts.pivot_offset = Vector2(0, _hearts.size.y / 2)
	_hearts.queue_redraw()
	_metres.px = roundf(clampf(2.6 * vw, 20, 34))
	_metres.size = Vector2(_metres.across(_metres.text), _metres.high())
	_metres.position = Vector2(right - 74 - _metres.size.x, 16 + top)
	_metres.queue_redraw()
	_pause_button.place(Rect2(right - 18 - 44, 16 + top, 44, 44))
	_bar.size = Vector2((70 * vw if _small else minf(38 * vw, 560)) + 4, 16)
	_bar.position = Vector2((size.x - _bar.size.x) / 2, (82 if _small else 34) + top)
	_bar.queue_redraw()
	var bone_wide := clampf(9 * vw, 88, 124)
	_bone.size = Vector2(bone_wide, bone_wide * 41 / 86)
	_bone.position = Vector2(right - 18 - bone_wide, (122 if _small and _bar.visible else 70) + top)
	_bone.pivot_offset = _bone.size / 2
	_feat.size = Vector2(FEAT, FEAT)
	_feat.position = Vector2(_hearts.position.x, (112 if _small and _bar.visible else 62) + top)
	_bone.visible = _bone_state != ""
	_call.px = roundf(clampf(5.4 * vw, 30, 64))
	_call.fit(size.x)
	_call.position = Vector2(0, 0.24 * size.y)
	_tug.size = Vector2(110 + 2 * PAD, 84 + 2 * PAD)

	var coin := clampf(10 * vw, 72, 132)
	_triumph_words.px = roundf(clampf(9 * vw, 46, 118))
	if _small:
		var h := _triumph_words.fit(size.x)
		_triumph.size = Vector2(size.x, coin + 2 + h)
		_coin_at = Rect2((size.x - coin) / 2, 0, coin, coin)
		_triumph_words.position = Vector2(0, coin + 2)
	else:
		var gap := clampf(2 * vw, 10, 26)
		var wide := minf(_triumph_words.across(_triumph_words.text) + 2, size.x - coin - gap)
		var h := _triumph_words.fit(wide)
		var high := maxf(coin, h)
		_triumph.size = Vector2(size.x, high)
		_coin_at = Rect2((size.x - coin - gap - wide) / 2, (high - coin) / 2, coin, coin)
		_triumph_words.position = Vector2(_coin_at.end.x + gap, (high - h) / 2)
	_triumph.position = Vector2(0, (122 if _small else 72) + top)
	_triumph.pivot_offset = _triumph.size / 2

	_tune.place(Rect2(right - 18 - 44, 16 + top, 44, 44))
	_purse.words.text = Rewards.number(rewards.treats) if rewards else "0"
	_purse.accessibility_name = "%s croquetas. Ir a la tienda" % _purse.words.text
	var purse := _purse.words.across(_purse.words.text) + 58
	_purse.place(Rect2(_edge.position.x + 18, 16 + top, purse, 44))
	_purse.words.position.x = 12 # its picture is at the left
	_place_panel()
	coach.arrange(size, top)
	_settings.arrange(size, _edge, _small, _short)
	_choice.most = 720.0 if _lying else 460.0
	_choice.arrange(size, _edge, _small, _short)
	_hall.arrange(size, _edge, _small, _short)
	shop.arrange(size, _edge, _short)

## without: what is left out for the rest to fit. 1, the coin; 2, in the menu, its name is smaller still; 3, at the end of a walk, the mode, which can also be changed in the menu, and everything is smaller.
func _place_panel(without := 0) -> void:
	var from := 24.0
	var wide := size.x - 48
	var y := 14.0 if _short else 30.0
	if _lying:
		wide = size.x * 0.58 - 24 - maxf(16, _edge.size.x)
		y = 0
	_coin_panel = Rect2()
	if _record and not without and not (_lying and _gift.visible) and (_lying or size.y >= 720): # lying down, or on a low screen, there is no room for everything
		var c := 66.0 if _short else clampf(11 * size.x / 100, 84, 128)
		_coin_panel = Rect2(from + (wide - c) / 2, y, c, c)
		var f := Look.font(600)
		y += c + (0 if _short else 6) + (26.1 - f.get_ascent(18) - f.get_descent(18)) / 2 + f.get_descent(18)
	_title.px = 28.0 if without > 2 else 40.0 if _short else roundf(clampf(8 * size.x / 100, 46, 96))
	if _record: # in one line, with the letters of the notice, which are ready
		_title.px = minf(_title.px, _triumph_words.px)
		while _title.across(_title.text) > wide and _title.px > 20: _title.px -= 1
	_title.position = Vector2(from, y)
	var start := _ready_now and _mode == "menu"
	var air := clampf((size.y - 640) / 160, 0, 1.4) if start and not _lying and not without else 0.0 # on a tall screen the menu goes up, over her legs, and has more room between its parts
	var gap := 4.0 if _short else 10.0
	_drawn = "logo" if start else _name_of(_title.text) if _ready_now and _mode == "end" else ""
	_title.visible = _drawn == ""
	_text.visible = not start
	_logo.visible = _drawn != ""
	if start: # its page says what there is to know of the mode
		_logo.size = Vector2(wide, [128.0, 100.0, 72.0][mini(without, 2)] if _short else [clampf(wide * 0.42, 136, 210) + 24 * air, 120.0, 90.0][mini(without, 2)])
		_logo.position = Vector2(from, y)
		_logo.queue_redraw()
		y += _logo.size.y
	else:
		if _drawn:
			_logo.size = Vector2(wide, [66.0, 58.0, 50.0][mini(without, 2)] if _short else [clampf(wide * 0.3, 92, 150), 80.0, 64.0][mini(without, 2)])
			_logo.position = Vector2(from, y)
			_logo.queue_redraw()
			y += _logo.size.y
		else: y += _title.fit(wide)
		_text.position = Vector2(from, y + gap)
		y += gap + _text.fit(wide)
	if _gift.visible:
		var down := 0.0 if _gift_won.is_empty() else 46.0 if _short else 62.0
		_gift_words[0].fit(wide)
		_gift_words[0].position = Vector2(19, down) # room for the kibble at its left
		down += _gift_words[0].size.y
		_gift_words[1].fit(wide)
		_gift_words[1].position = Vector2(0, down)
		_gift.position = Vector2(from, y + gap)
		_gift.size = Vector2(wide, down + _gift_words[1].size.y)
		_gift.queue_redraw()
		y += gap + _gift.size.y
	_go.visible = _ready_now
	_pick.visible = _ready_now and _mode != "pause" and without < 3
	if _pick.visible:
		y += 2.0 if _short else 10 + 6 * air
		var w := _pick.wide(36)
		_pick.place(Rect2(from + (wide - w) / 2, y, w, 44))
		y += 44 + (8.0 if _short else 14 + 14 * air)
	else: y += gap
	if _go.visible:
		var w := maxf(220, _go.wide(28))
		var h := 48.0 if _short else 54.0
		_go.place(Rect2(from + (wide - w) / 2, y, w, h))
		y += h
	y += 6.0 if _short else 12 + 38 * air
	var row: Array[Look.Tap] = []
	for t: Look.Tap in [_again] + _more:
		t.visible = _ready_now and (t not in [_again, _more[2]] if _mode != "pause" else t in [_again, _more[1], _more[2]])
		t.icon_size = 38 if without > 2 else 46 if _short else 62
		t.words.px = 11 if size.x <= 350 else 12 if _short else 13
		if t.visible: row.append(t)
	if row:
		var one := minf(104 if _mode == "pause" else 86,(wide + 32) / row.size()) # on a narrow phone they come closer to the edges than the rest
		var high := roundf(row[0].icon_size * 1.1) + 4 + row[0].words.high()
		for i in row.size(): row[i].place(Rect2(from + wide / 2 + (i - row.size() / 2.0) * one, y, one, high))
		if _asking: # the room of the others stays, so that nothing moves under the finger
			for t in _more: t.visible = false
			_again.words.px = 18 if _short else 20
			_again.place(Rect2(_go.position.x, y + 2, _go.size.x, _go.size.y))
			_again.words.position.x = 18 # its picture is at the left
		y += high
	if without < (3 if _mode == "end" else 2) and y + (8.0 if _lying else (10 if _short else 30) + _edge.size.y) > size.y:
		_place_panel(without + 1)
		return
	if _lying:
		_panel.position = Vector2(size.x * 0.42, 0)
		_panel.size = Vector2(size.x * 0.58, size.y)
		var down := 8 + maxf(0, (size.y - 16 - y) / 2)
		for o: Control in [_title, _text, _gift, _logo, _pick, _go, _again] + _more: o.position.y += down
		_coin_panel.position.y += down
	else:
		y += (10.0 if _short else 30 + 46 * air) + _edge.size.y
		_panel.position = Vector2(0, size.y - y)
		_panel.size = Vector2(size.x, y)
	_panel.queue_redraw()

func _process(dt: float) -> void:
	_clock += dt
	_tune.visible = _ready_now and _mode == "menu" and not shop.visible
	_purse.visible = _tune.visible
	var icon := Look.picture("loud" if _heard() else "quiet")
	if _tune.visible and _tune.icon != icon:
		_tune.icon = icon
		_tune.queue_redraw()
	if _hurt.visible or _since("hurt") < 0.5:
		var t := _since("hurt") / 0.5
		_hurt.visible = t < 1
		_hurt.color.a = 0.9 * (1 - t)
	for one: Array in [["swell hearts", _hearts], ["swell bone", _bone]]:
		var t := _since(one[0]) / 0.6
		one[1].scale = Vector2.ONE * (1 + 0.35 * (1 - absf(t * 2 - 1)) if t < 1 else 1.0)
	if coach.covers(_bone.position.x): _bone.position.y = maxf(_bone.position.y, coach.bottom() + 50)
	if _bone.visible:
		_bone_alpha = move_toward(_bone_alpha, 0.4 if _bone_state == "rest" else 1.0, dt * 2)
		_bone.modulate.a = _bone_alpha
		if _since("piece") < 0.8: _bone.queue_redraw()
	if _call.visible:
		var t := _since("call") / 1.15
		if t >= 1: _call.visible = false
		elif not calm:
			_call.modulate.a = Look.steps([[0, 0], [0.15, 1], [0.7, 1], [1, 0]], t)
			_call.scale = Vector2.ONE * Look.steps([[0, 0.7], [0.15, 1.06], [0.7, 1], [1, 1]], t)
	if _triumph.visible:
		var t := _since("triumph") / 3
		if t >= 1: _triumph.visible = false
		elif calm: _triumph.modulate.a = Look.steps([[0, 0], [0.1, 1], [0.85, 1], [1, 0]], t)
		else:
			_triumph.modulate.a = Look.steps([[0, 0], [0.09, 1], [0.84, 1], [1, 0]], t)
			_triumph.scale = Vector2.ONE * Look.steps([[0, 0.3], [0.09, 1.14], [0.15, 0.97], [0.2, 1], [0.84, 1], [1, 1.05]], t)
			_triumph.position.y = (122 if _small else 72) + _edge.position.y - 14 * Look.steps([[0, 0], [0.84, 0], [1, 1]], t)
			_triumph.queue_redraw()
	if _tug.visible:
		var t := fmod(_since("tug") / 0.3, 2)
		var way := 0.0 if calm else 16 * _tug_way * smoothstep(0, 1, 1 - absf(t - 1))
		_tug.position = Vector2(size.x / 2 - 55 - PAD + way, 0.44 * size.y - PAD + 8.5)

# ---------- sheets: a page over everything, that scrolls when it does not fit

class Sheet extends Control:
	signal closed
	var body := Control.new()
	var foot := Control.new()
	var plate := Panel.new()
	var scroll := ScrollContainer.new()
	var most := 780.0
	var low := false ## on a phone, only as high as what it has, against the bottom
	var fill: Callable ## (width, small, short) -> [height of the body, height of the footer without its space below]
	func _init() -> void:
		visible = false
		mouse_filter = MOUSE_FILTER_STOP
		add_child(plate)
		plate.add_child(scroll)
		plate.add_child(foot)
		scroll.add_child(body)
		scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
		body.mouse_filter = MOUSE_FILTER_PASS
		foot.mouse_filter = MOUSE_FILTER_IGNORE
	func _draw() -> void: draw_rect(Rect2(Vector2.ZERO, size), Color("#1a0f08", 0.6))
	func arrange(whole: Vector2, edge: Rect2, small: bool, short: bool) -> void:
		size = whole
		var wide := minf(most, whole.x)
		var side := 20.0 if small else 32.0
		var above := 22.0 if low else 22 + edge.position.y if small else 16.0 if short and most < 780 else 28.0
		var below := (8.0 if short and most < 780 else 20.0) + edge.size.y
		var highs: Array = fill.call(wide - side * 2, small, short)
		var body_high: float = above + highs[0]
		var foot_high: float = highs[1] + below
		var high := whole.y if small and not low else minf(whole.y, body_high + foot_high)
		plate.add_theme_stylebox_override("panel", Look.pill(Look.SHEET, 0 if small else 26))
		plate.position = Vector2((whole.x - wide) / 2, whole.y - high if low and small else (whole.y - high) / 2)
		if low and small: plate.get_theme_stylebox("panel").corner_radius_top_left = 26
		if low and small: plate.get_theme_stylebox("panel").corner_radius_top_right = 26
		plate.size = Vector2(wide, high)
		var room := minf(body_high, high - foot_high)
		scroll.position = Vector2.ZERO
		scroll.size = Vector2(wide, room)
		body.custom_minimum_size = Vector2(wide, body_high)
		for o: Control in body.get_children(): # what fill() placed from the corner of the page
			o.position = o.get_meta("at", Vector2.ZERO) + Vector2(side, above)
		foot.position = Vector2(side, room)
		foot.size = Vector2(wide - side * 2, foot_high)
		queue_redraw()
	func open() -> void:
		scroll.scroll_vertical = 0
		visible = true
	func close() -> void:
		visible = false
		closed.emit()
	func _gui_input(e: InputEvent) -> void: # outside the page
		if low and e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and e.pressed: close()

static func _put(o: Control, x: float, y: float) -> void: o.set_meta("at", Vector2(x, y))

func settings_open() -> bool: return _settings.visible
func choosing() -> bool: return _choice.visible
## The page of the modes: what each one is like, and how hard.
func open_modes() -> void:
	_place()
	_choice.open()
func _make_choice() -> void:
	_choice = Sheet.new()
	_choice.low = true
	_choice.most = 460
	add_child(_choice)
	_modes.illustrate({ "free": "mode_free", "competitive": "mode_competitive" })
	_levels.illustrate({ "easy": "level_easy", "free": "level_free", "hard": "level_hard" })
	var title := Look.Words.new("Elige tu paseo", 26, 700)
	title.line = 1.1
	var tells := Look.Words.new("", 16, 500, Look.PALE)
	tells.line = 1.35
	for o: Control in [title, _modes, _levels, tells]: _choice.body.add_child(o)
	var done := Look.Tap.new("Listo", 17, 600)
	done.tapped.connect(_choice.close)
	_out.tapped.connect(func() -> void:
		_choice.close()
		gone.emit())
	_choice.foot.add_child(done)
	_choice.foot.add_child(_out)
	_choice.fill = func(wide: float, _p_small: bool, short: bool) -> Array:
		_put(title, 0, 0)
		var y: float = title.fit(wide) + (8 if short else 14)
		_modes.letters = 15 if size.x <= 350 else 17
		_levels.visible = kind in Rules.LEVELS
		_put(_modes, 0, y)
		_levels.letters = 14 if size.x <= 350 else 15
		var free_from := 0.0
		if _lying: # side by side
			var tall := _modes.deal(wide * 0.5 - 8, 120)
			_put(_levels, wide * 0.5 + 8, y + (tall - _levels.deal(wide * 0.5 - 8, 72)) / 2)
			y += tall + 10
		else:
			y += _modes.deal(wide) + 10
			free_from = y
			_put(_levels, 0, y)
			y += _levels.deal(wide, 72) + 14 # its room stays, so that nothing moves under the finger
		tells.text = about.call()
		var high := tells.fit(wide)
		var end := y + maxf(high, tells.high() * 2)
		_put(tells, 0, y if _levels.visible or _lying else (free_from + end - high) / 2) # in the middle of the room of the levels, when there are none
		y = end
		done.place(Rect2(0, 10, done.wide(8), 48))
		var w := _out.wide(28)
		_out.place(Rect2(wide - w, 10, w, 48))
		return [y, 58.0]
## Closes the page that is open. False when there was none.
func close_sheet() -> bool:
	if _asking and _panel.visible:
		_unask()
		_title.text = _asked_from[0]
		_text.text = _asked_from[1]
		_go.words.text = _asked_from[2]
		_go.accessibility_name = _go.words.text
		_place()
		return true
	if shop.visible:
		shop.close()
		return true
	if choosing():
		_choice.close()
		return true
	if _hall.visible and _hall.put_away(): return true
	for s: Sheet in [_settings, _hall]:
		if s.visible:
			s.close()
			return true
	return false
func hall_open() -> bool: return _hall.visible
## Over the menu, whose panel makes room for her.
func open_shop() -> void:
	shop.all = rewards
	_panel.visible = false
	shop.open()
## Shows what has been won. `rewards` and `records` are those of the game.
var rewards: Rewards
var records: Records
func open_hall() -> void:
	_hall.show_all(rewards, records)
	_place()
	_hall.open()

static func _image(name: String, s: Vector2) -> TextureRect:
	var r := TextureRect.new()
	r.texture = Look.picture(name)
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.size = s
	r.mouse_filter = MOUSE_FILTER_IGNORE
	return r

# ---------- the hall of medals and trophies

class Hall extends Sheet:
	const HEADS := { "free": "Modo libre", "competitive": "Modo competitivo" }
	var _title := Look.Words.new("Medallas y trofeos", 32, 700)
	var _have := Look.Words.new("", 18, 800, Look.AMBER)
	var _bits: TextureRect
	var _near := Control.new()
	var _near_words: Array[Look.Words] = [Look.Words.new("", 24, 800), Look.Words.new("", 16, 500, Look.PALE)]
	var _near_card := Rect2()
	var _badge: Badge
	var _best: Records
	var _all: Rewards
	var _blocks := {} # mode: [heading, what comes next, its Badges]
	var _rare := [Look.Words.new("", 22, 700), Look.Words.new("Se ganan una sola vez, con un logro.", 16, 500, Look.PALE), []] # as a block: the trophies of the achievements
	var _done := Look.Tap.new("Listo", 17, 800, Color.WHITE, Look.pill(Look.ORANGE, 24))
	static func picture(mode: String, i: int) -> String: return "%s_%s_%s" % [Rewards.GOALS[mode][i].kind, Rewards.GOALS[mode][i].metal, mode]
	func _init() -> void:
		super()
		_title.line = 1.1
		_title.spacing = -0.01
		_bits = Screens._image("treat", Vector2(28, 28))
		for o: Control in [_title, _have, _bits]: body.add_child(o)
		for mode: String in HEADS:
			var block := [Look.Words.new(HEADS[mode], 22, 700), Look.Words.new("", 16, 500, Look.PALE), []]
			block[1].pretty = true
			body.add_child(block[0])
			body.add_child(block[1])
			for i in Rewards.GOALS[mode].size():
				var b := Badge.new(picture(mode, i), Rewards.GOALS[mode][i])
				b.tapped.connect(func() -> void: _look_at(b, mode))
				body.add_child(b)
				block[2].append(b)
			_blocks[mode] = block
		body.add_child(_rare[0])
		body.add_child(_rare[1])
		for id: String in Goods.on("hall"):
			var b := Badge.new(Goods.picture(id), {}, id)
			b.tapped.connect(func() -> void: _look_at(b, ""))
			body.add_child(b)
			_rare[2].append(b)
		_done.tapped.connect(close)
		foot.add_child(_done)
		fill = _fill
		_near.mouse_filter = MOUSE_FILTER_STOP
		_near.visible = false
		_near.draw.connect(_draw_near)
		_near.gui_input.connect(func(e: InputEvent) -> void:
			if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed: put_away())
		for w in _near_words:
			w.centred = true
			w.balanced = true
			_near.add_child(w)
		add_child(_near)
	## One of them, large, with what it gives. A tap anywhere puts it away.
	func _look_at(b: Badge, mode: String) -> void:
		_badge = b
		_near_words[0].text = b.title()
		if b.id: _near_words[1].text = "Te dio %s croquetas." % Rewards.number(Goods.LIST[b.id].treats) if b.won else Goods.asks(b.id)
		else:
			var said := "Te dio %s croquetas." % Rewards.number(_all.paid(mode, b.goal)) if b.won else "Da %s croquetas." % Rewards.number(Rewards.prize(b.goal))
			if not b.won: said += " Te faltan %s m." % Rewards.number(maxi(1, b.goal.at - _best.furthest(mode)))
			_near_words[1].text = "%s, %s. %s" % [HEADS[mode], Rewards.METALS[b.goal.metal], said]
		_near.size = size
		var wide := minf(320, size.x - 48)
		var tall := minf(220, size.y * 0.42)
		var words := _near_words[0].fit(wide - 40) + 6 + _near_words[1].fit(wide - 40)
		_near_card = Rect2((size.x - wide) / 2, (size.y - tall - words - 68) / 2, wide, tall + words + 68)
		_near_words[0].position = _near_card.position + Vector2(20, 24 + tall + 16)
		_near_words[1].position = _near_words[0].position + Vector2(0, _near_words[0].size.y + 6)
		_near.accessibility_name = "%s. %s" % [_near_words[0].text, _near_words[1].text]
		_near.visible = true
		_near.queue_redraw()
	## False when none was open.
	func put_away() -> bool:
		var was := _near.visible
		_near.visible = false
		return was
	func _draw_near() -> void:
		_near.draw_rect(Rect2(Vector2.ZERO, _near.size), Color("#1a0f08", 0.7))
		_near.draw_style_box(Look.pill(Look.EARTH.darkened(0.25), 24, 2, Look.AMBER if _badge.won else Look.EARTH), _near_card)
		var tall := _near_words[0].position.y - _near_card.position.y - 40
		_badge.show_in(_near, Rect2(_near_card.position + Vector2(0, 24), Vector2(_near_card.size.x, tall)))
	func show_all(all: Rewards, best: Records) -> void:
		_best = best
		_all = all
		put_away()
		_have.text = "Tienes %s croquetas" % Rewards.number(all.treats)
		for mode: String in _blocks:
			var goal := all.next(mode)
			var record := best.furthest(mode)
			var said := "Tu récord: %s m. " % Rewards.number(record) if record else ""
			if goal.is_empty(): said += "¡Ganaste todo lo de este modo!"
			else: said += "Te faltan %s m para %s %s." % [Rewards.number(maxi(1, goal.at - record)), "la" if goal.kind == "medal" else "el", Rewards.title(goal).to_lower()]
			_blocks[mode][1].text = said
			var count := 0
			for b: Badge in _blocks[mode][2]:
				b.show_won(all.has(mode, b.goal.at))
				if b.won: count += 1
			_blocks[mode][0].text = "%s · %d de %d" % [HEADS[mode], count, _blocks[mode][2].size()]
		for b: Badge in _rare[2]: b.show_won(all.owns(b.id))
		_rare[0].text = "Especiales · %d de %d" % [_rare[2].filter(func(b: Badge) -> bool: return b.won).size(), _rare[2].size()]
	func _fill(wide: float, small: bool, short: bool) -> Array:
		_title.px = 24 if short else 28 if small else 32
		Screens._put(_title, 0, 0)
		var y := _title.fit(wide) + (4 if short else 8)
		Screens._put(_bits, 0, y)
		Screens._put(_have, 36, y + 1)
		y += maxf(28, _have.fit(wide - 36)) + (10 if short else 16)
		for mode: String in _blocks:
			var block: Array = _blocks[mode]
			Screens._put(block[0], 0, y)
			y += block[0].fit(wide)
			Screens._put(block[1], 0, y)
			y += block[1].fit(wide) + 10
			var columns := clampi(floori(wide / 84), 3, 6)
			var one := wide / columns
			for i: int in block[2].size():
				var b: Badge = block[2][i]
				b.size = Vector2(one, 110)
				b.queue_redraw()
				Screens._put(b, (i % columns) * one, y + floorf(i / float(columns)) * 116)
			y += ceilf(block[2].size() / float(columns)) * 116 + (8 if short else 14)
		for o: Look.Words in [_rare[0], _rare[1]]:
			Screens._put(o, 0, y)
			y += o.fit(wide)
		y += 10
		var each := minf(180, wide / _rare[2].size())
		for i: int in _rare[2].size():
			var b: Badge = _rare[2][i]
			b.size = Vector2(each, 162)
			b.queue_redraw()
			Screens._put(b, i * each, y)
		y += 162 + (8 if short else 14)
		var w := wide if small else maxf(132, _done.wide(26))
		_done.place(Rect2(wide - w, 10, w, 46))
		return [y, 56.0]

## A medal or a trophy with its metres below: in the dark until it is won. Those of an achievement have an `id` in Goods instead of a goal, and their name below.
class Badge extends Look.Tap:
	var goal: Dictionary
	var id: String
	var won := false
	var picture: String
	func _init(p_picture: String, p_goal: Dictionary, p_id := "") -> void:
		super()
		picture = p_picture
		goal = p_goal
		id = p_id
	func _hidden() -> bool: return id != "" and not won and Goods.LIST[id].get("secret", false)
	func title() -> String: return Rewards.title(goal) if id == "" else "Logro sorpresa" if _hidden() else "Trofeo " + Goods.LIST[id].name
	func show_won(on: bool) -> void:
		won = on
		accessibility_name = "%s, %s" % [title(), "ganado" if on else "por ganar"]
		queue_redraw()
	## Its picture on `o`, as big as it fits. What is missing is only its outline, without the glow that some have.
	func show_in(o: Control, box: Rect2) -> void:
		var shows := picture
		if _hidden(): shows = Goods.picture(id, false)
		elif not won: shows = picture + "_dark" if id else picture.replace("_" + goal.metal + "_", "_bronze_")
		o.draw_texture_rect(Look.picture(shows), Look.inside(shows, box), false, Color.WHITE if won or _hidden() else Color(0, 0, 0, 0.55))
	func _draw() -> void:
		var down := size.y - 30 # the words go below
		var high := 80.0 if id == "" else 100.0 if Look.picture(picture).get_height() > Look.picture(picture).get_width() else down
		var wide := 76.0 if id == "" else minf(size.x - 8, high + 8)
		if not won: draw_style_box(Look.pill(Color(1, 1, 1, 0.07), 14), Rect2((size.x - wide) / 2, down - high - 4, wide, high + 6))
		show_in(self, Rect2(0, down - high, size.x, high))
		var f := Look.font(700 if won else 500)
		var said := "%s m" % Rewards.number(goal.at) if id == "" else "Sorpresa" if _hidden() else String(Goods.LIST[id].name)
		draw_string(f, Vector2((size.x - f.get_string_size(said, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x) / 2, down + 20), said, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Look.CREAM if won else Color(Look.PALE, 0.75))

# ---------- settings

class Switch extends Control:
	signal flipped(on: bool)
	var on := true
	var _knob := 1.0
	var _down := false
	func _init() -> void:
		mouse_filter = MOUSE_FILTER_PASS
		accessibility_name = "Sonido"
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			if not e.pressed and _down and Rect2(Vector2.ZERO, size).has_point(e.position): flipped.emit(not on)
			_down = e.pressed
	func _process(dt: float) -> void:
		var to := 1.0 if on else 0.0
		if _knob == to: return
		_knob = move_toward(_knob, to, dt / 0.15)
		queue_redraw()
	func _draw() -> void:
		var x := size.x - 52
		var y := (size.y - 30) / 2
		draw_style_box(Look.pill(Look.EARTH.lerp(Look.ORANGE, _knob), 15), Rect2(x, y, 52, 30))
		draw_circle(Vector2(x + 15 + 22 * _knob, y + 15), 11, Look.CREAM, true, -1, true)

class Slide extends Control:
	signal moved(value: float)
	var value := 100.0
	var muted := false
	var _from := Vector2.ZERO
	var _held := false
	var _sliding := false
	func _init() -> void: mouse_filter = MOUSE_FILTER_PASS
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed:
				_from = e.global_position
				_held = true
				_sliding = false
			elif _held:
				_held = false
				if _sliding or e.global_position.distance_to(_from) < 10: _go(e.position.x)
		elif e is InputEventMouseMotion and _held:
			# Sideways it moves the slider; up and down, the page
			if not _sliding and absf(e.global_position.y - _from.y) > 10: _held = false
			elif _sliding or absf(e.global_position.x - _from.x) > 6:
				_sliding = true
				_go(e.position.x)
		if _sliding: accept_event()
	func _go(x: float) -> void:
		var v := snappedf(clampf((x - 11) / (size.x - 22), 0, 1) * Mixer.MAX, 5)
		if v != value: moved.emit(v)
	func _draw() -> void:
		var k := value / Mixer.MAX
		var y := size.y / 2
		var inks := [Look.AMBER, Look.ORANGE, Look.EARTH, Look.CREAM]
		if muted: # grayscale(1) brightness(.75)
			for i in 4:
				var g: float = (inks[i].r * 0.2126 + inks[i].g * 0.7152 + inks[i].b * 0.0722) * 0.75
				inks[i] = Color(g, g, g)
		draw_rect(Rect2(0, y - 3, size.x, 6), inks[2])
		if k > 0: draw_polygon(PackedVector2Array([Vector2(0, y - 3), Vector2(size.x * k, y - 3), Vector2(size.x * k, y + 3), Vector2(0, y + 3)]), PackedColorArray([inks[0], inks[1], inks[1], inks[0]]))
		draw_circle(Vector2(11 + (size.x - 22) * k, y), 11, inks[3], true, -1, true)

func _make_settings() -> void:
	_settings = Sheet.new()
	_settings.closed.connect(func() -> void:
		_sound.rehearse(false)
		settings_closed.emit())
	add_child(_settings)
	var body := _settings.body
	var title := Look.Words.new("Configuración", 32, 700)
	title.line = 1.1
	title.spacing = -0.01
	var legend := Look.Words.new("Calidad", 18)
	var label := Look.Words.new("Sonido", 18)
	for o: Control in [title, legend, _quality, label, _switch, _volumes]: body.add_child(o)
	_quality.chosen.connect(quality_chosen.emit)
	_switch.on = _sound.on
	_switch.flipped.connect(set_sound)
	_volumes.mouse_filter = MOUSE_FILTER_IGNORE
	for group: Dictionary in Mixer.GROUPS:
		var names: Array = group.sounds.map(func(s: Array) -> String: return s[0])
		var all := Look.Tap.new()
		all.accessibility_name = "Silenciar toda la sección " + group.title
		all.tapped.connect(func() -> void:
			var mute := names.any(func(n: String) -> bool: return _mixer.gain(n) > 0)
			for n: String in names:
				if not mute and _mixer.volume(n) == 0: _mixer.set_volume(n, 100)
				_mixer.mute(n, mute)
			_volumes_changed())
		var head := Look.Words.new(group.title, 22, 700, Look.AMBER)
		_volumes.add_child(head)
		_volumes.add_child(all)
		_heads.append([head, all, names])
		for s: Array in group.sounds:
			var name: String = s[0]
			var text := Look.Words.new(s[1], 17)
			text.line = 1.3
			var slide := Slide.new()
			slide.accessibility_name = s[1]
			slide.moved.connect(func(v: float) -> void:
				_mixer.set_volume(name, v)
				_volumes_changed()
				_sample(name))
			var much := Look.Words.new("", 15, 500, Look.PALE)
			var button := Look.Tap.new()
			button.accessibility_name = "Silenciar " + s[1]
			button.tapped.connect(func() -> void:
				if _mixer.gain(name) > 0:
					_mixer.mute(name, true)
					_volumes_changed()
				else:
					_unmute(name)
					_sample(name))
			for o: Control in [text, slide, much, button]: _volumes.add_child(o)
			_rows[name] = [text, slide, much, button]
	var defaults := Look.Tap.new("Restablecer", 17, 600)
	defaults.tapped.connect(func() -> void:
		_mixer.reset()
		_volumes_changed()
		set_sound(true)
		_hum(true)
		defaults_asked.emit())
	_defaults = defaults
	var done := Look.Tap.new("Listo", 17, 800, Color.WHITE, Look.pill(Look.ORANGE, 24))
	done.tapped.connect(_settings.close)
	_settings.foot.add_child(defaults)
	_settings.foot.add_child(done)
	_settings.fill = func(wide: float, small: bool, _p_short: bool) -> Array:
		title.px = 28 if small else 32
		_put(title, 0, 0)
		var y: float = title.fit(wide) + (8 if small else 18)
		var word := legend.across(legend.text)
		legend.fit(word + 1)
		_put(legend, 0, y + 9)
		_quality.narrow = size.x <= 350
		var after := word + (8 if small else 14) + 4
		_put(_quality, after, y)
		var first := after + _quality.arrange()
		var sound_wide := label.across(label.text) + 14 + 52
		label.fit(sound_wide)
		_switch.size = Vector2(sound_wide, 44)
		var x := wide - sound_wide
		if first + 40 + sound_wide > wide:
			x = 0
			y += 44 + (0 if small else 10)
		_put(label, x, y + 9)
		_put(_switch, x, y)
		y += 44 + (8 if small else 22)
		_put(_volumes, 0, y)
		var columns := 1 if small else 2
		var one := (wide - 44 * (columns - 1)) / columns
		var down := 0.0
		var most := 0.0
		for g in _heads.size():
			var left_ := 0.0 if small else g * (one + 44)
			if not small: down = 0
			elif g: down += 6
			_heads[g][0].position = Vector2(left_, down + (44 - _heads[g][0].high()) / 2)
			_heads[g][0].fit(one - 44)
			_heads[g][1].place(Rect2(left_ + one - 34, down, 44, 44))
			down += 44
			for name: String in _heads[g][2]:
				var r: Array = _rows[name]
				var pad := 1.0 if small else 5.0
				r[0].position = Vector2(left_, down + pad)
				r[0].fit(one - 90)
				r[2].position = Vector2(left_, down + pad + (22.1 - r[2].high()) / 2)
				r[2].size = Vector2(one - 44, r[2].high())
				r[1].position = Vector2(left_, down + pad + 22.1)
				r[1].size = Vector2(one - 44, 30)
				r[3].place(Rect2(left_ + one - 34, down + pad + 4, 44, 44))
				down += 52.1 + pad * 2
			most = maxf(most, down)
		_volumes.size = Vector2(wide, most)
		_show_volumes()
		defaults.place(Rect2(0, 14, defaults.wide(0), 48))
		var w := maxf(132, done.wide(26))
		done.place(Rect2(wide - w, 14, w, 48))
		return [y + most + (4 if small else 14), 62.0]
var _defaults: Look.Tap

func _open_settings() -> void:
	_settings.open()
	_sound.start()
	_sound.rehearse(true)
func set_sound(on: bool) -> void:
	_sound.toggle(on)
	_switch.on = on
	_remember_no("noha-muted", on)
	_volumes.modulate.a = 1.0 if on else 0.4
func show_quality(k: String) -> void: _quality.value = k
## Nothing that changes the quality can be touched while it is being measured.
func busy(on: bool) -> void:
	_quality.disabled = on
	_go.disabled = on
	_out.disabled = on
	_go.modulate.a = 1
	_out.modulate.a = 1
	_defaults.disabled = on

func _show_volumes() -> void:
	for name: String in _rows:
		var r: Array = _rows[name]
		var v := _mixer.volume(name)
		var muted := _mixer.muted(name) or v == 0
		r[1].value = v
		r[1].muted = muted
		r[1].queue_redraw()
		r[2].text = "%d%%" % roundi(v)
		r[2].struck = muted
		r[2].right = true
		r[2].queue_redraw()
		r[3].icon = Look.picture("quiet" if muted else "loud")
		r[3].queue_redraw()
		_sound.volume(name, _mixer.gain(name))
	for h: Array in _heads:
		h[1].icon = Look.picture("quiet" if h[2].all(func(n: String) -> bool: return _mixer.gain(n) == 0) else "loud")
		h[1].queue_redraw()
func _volumes_changed() -> void:
	_show_volumes()
	_store.write("noha-sound", _mixer.save())
func _unmute(name: String) -> void:
	if _mixer.gain(name) > 0: return
	if _mixer.volume(name) == 0: _mixer.set_volume(name, 100)
	_mixer.mute(name, false)
	_volumes_changed()
## Dragging sends dozens of changes a second: the sample does not start over with each one.
func _sample(name: String) -> void:
	var now := Time.get_ticks_msec()
	if now - _sampled < 450: return
	_sampled = now
	_sound.sample(name)
