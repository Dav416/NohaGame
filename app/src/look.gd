class_name Look
## What every screen shares: letters, colours, buttons and the way they are measured, as style.css does in the prototype. Sizes are those of its pixels.

const CREAM := Color("#fff6e6")
const PALE := Color("#f3dfc4")
const AMBER := Color("#ffb03a")
const ORANGE := Color("#f0601c")
const DARK := Color("#2b1d14")
const SHEET := Color("#24170f")
const EARTH := Color("#5a4030")
const PAD := 24.0 ## room around the drawings that have a shadow: see app/tools/bake.html

static var _fonts := {}
static var test_fonts := {} ## weight -> file, to compare with pictures made with other letters

## The letters of the phone, as `system-ui` in a browser.
static func font(weight: int) -> Font:
	if _fonts.has(weight): return _fonts[weight]
	var f: Font
	if test_fonts.has(weight):
		f = FontFile.new()
		f.load_dynamic_font(test_fonts[weight])
	else:
		f = SystemFont.new()
		f.font_names = PackedStringArray(["sans-serif", "Roboto"])
		f.font_weight = weight
	_fonts[weight] = f
	return f

static var _pictures := {} # kept: a picture let go after drawing it shows as a white box
static func picture(name: String) -> Texture2D:
	if not _pictures.has(name): _pictures[name] = load("res://assets/ui/%s.png" % name)
	return _pictures[name]
## As big as it fits in `box`, in its middle and with its own proportions.
static func inside(name: String, box: Rect2) -> Rect2:
	var s := picture(name).get_size()
	s *= minf(box.size.x / s.x, box.size.y / s.y)
	return Rect2(box.get_center() - s / 2, s)

## Where a cubic curve like those of CSS is at `t`. Ease-out is (0, 0, .58, 1).
static func ease_out(t: float) -> float:
	var u := t
	for i in 5: # finds the point of the curve above t
		var x := 3 * (1 - u) * u * u * 0.58 + u * u * u
		u -= (x - t) / maxf(1e-4, 3 * u * (2 * (1 - u) * 0.58 - u * 0.58 + u))
		u = clampf(u, 0, 1)
	return 3 * (1 - u) * u * u + u * u * u
static func ease_in(t: float) -> float: return 1 - ease_out(1 - t)
## Value at `t` between steps like [[when, value], ...].
static func steps(list: Array, t: float, eased := true) -> float:
	for i in range(1, list.size()):
		if t <= list[i][0]:
			var k: float = (t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])
			return lerpf(list[i - 1][1], list[i][1], ease_out(k) if eased else k)
	return list[-1][1]

static func pill(color: Color, radius: float, border := 0, line := Color.WHITE) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = color
	s.set_corner_radius_all(int(radius))
	s.set_border_width_all(border)
	s.border_color = line
	s.corner_detail = 12
	return s

## Some lines of text, centred or not, with soft shadows.
class Words extends Control:
	var text := "": set = _set_text
	var px := 18.0
	var weight := 600
	var color := CREAM
	var line := 1.45 ## height of a line, in letters
	var centred := false
	var pretty := false ## never a word alone in the last line
	var right := false ## against the right side
	var balanced := false ## lines of about the same length
	var spacing := 0.0 ## between letters, in letters
	var gold := false: set = _set_gold ## the letters of a record: a gradient from top to bottom
	var struck := false
	var shadows: Array = [] ## each one: [how far down it falls, blur, colour]
	var _lines: PackedStringArray = []
	var _front: Words # the golden ones go in front, with their own shader, and this only draws the shadows

	func _init(p_text := "", p_px := 18.0, p_weight := 600, p_color := CREAM) -> void:
		px = p_px; weight = p_weight; color = p_color; text = p_text
		mouse_filter = MOUSE_FILTER_IGNORE
	func _set_text(value: String) -> void:
		if value == text: return
		text = value
		_lines = PackedStringArray([value])
		queue_redraw()
	func _set_gold(on: bool) -> void:
		gold = on
		if on and not _front:
			_front = Words.new()
			_front.material = ShaderMaterial.new()
			_front.material.shader = _gradient()
			add_child(_front)
		if _front: _front.visible = on
		queue_redraw()
	static var _golden: Shader # one for all: each one that is made has to be prepared, even if it says the same as another
	static func _gradient() -> Shader:
		if _golden: return _golden
		var s := Shader.new()
		_golden = s
		s.code = """shader_type canvas_item;
uniform float high = 1.;
varying float at;
void vertex() { at = VERTEX.y / high; }
void fragment() { COLOR.rgb = at < .55 ? mix(vec3(1., .9529, .7216), vec3(1., .7686, .1804), clamp((at - .2) / .35, 0., 1.)) : mix(vec3(1., .7686, .1804), vec3(.9412, .5412, .1098), clamp((at - .55) / .3, 0., 1.)); }"""
		return s
	func across(s: String) -> float: return Look.font(weight).get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, roundi(px)).x + spacing * px * s.length()
	func high() -> float: return px * line
	func _wrap(wide: float) -> PackedStringArray:
		var out := PackedStringArray()
		var now := ""
		for word in text.replace(" m.", "\u00a0m.").split(" "): # the metres stay with their number
			var more := word if now == "" else now + " " + word
			if now != "" and across(more) > wide:
				out.append(now)
				now = word
			else: now = more
		out.append(now)
		return out
	## Takes that width and returns how high it is.
	func fit(wide: float) -> float:
		_lines = _wrap(wide)
		if balanced and _lines.size() > 1:
			var least := 0.0
			var most := wide
			while most - least > 1:
				var middle := (least + most) / 2
				if _wrap(middle).size() > _lines.size(): least = middle
				else: most = middle
			_lines = _wrap(most)
		elif pretty and _lines.size() > 1 and not _lines[-1].contains(" ") and _lines[-2].contains(" "):
			var cut := _lines[-2].rfind(" ")
			_lines[-1] = _lines[-2].substr(cut + 1) + " " + _lines[-1]
			_lines[-2] = _lines[-2].left(cut)
		size = Vector2(wide, _lines.size() * high())
		pivot_offset = size / 2
		if gold:
			for key: String in ["px", "weight", "line", "centred", "balanced", "spacing"]: _front.set(key, get(key))
			_front.text = text
			_front.fit(wide)
			_front.material.set_shader_parameter("high", size.y)
		queue_redraw()
		return size.y
	func _draw() -> void:
		var f := Look.font(weight)
		var s := roundi(px)
		var up := f.get_ascent(s)
		var base := (high() - up - f.get_descent(s)) / 2 + up
		for pass_ in shadows.size() + 1:
			for i in _lines.size():
				var at := Vector2((size.x - across(_lines[i])) / 2 if centred else size.x - across(_lines[i]) if right else 0.0, base + i * high())
				if pass_ == shadows.size():
					if not gold: _write(f, at, _lines[i], s, 0, color)
				else:
					var h: Array = shadows[pass_]
					var c: Color = h[2]
					at.y += h[0]
					if h[1] == 0:
						_write(f, at, _lines[i], s, 0, c)
						continue
					# A blur, as rings of letters thicker and thicker that add up to it
					const RINGS := 9
					var left := 1.0
					for r in range(RINGS, 0, -1):
						var far: float = h[1] * r / RINGS
						var want := c.a * exp(-2.6 * pow(far / h[1], 2)) * 0.42
						var a := 1 - (1 - want) / left
						left *= 1 - a
						_write(f, at, _lines[i], s, roundi(far * 2), Color(c, a))
				if struck: draw_line(at + Vector2(0, -px * 0.32), at + Vector2(across(_lines[i]), -px * 0.32), color, maxf(1, px / 14))
	func _write(f: Font, at: Vector2, words: String, s: int, thick: int, c: Color) -> void:
		if spacing == 0:
			if thick: draw_string_outline(f, at, words, HORIZONTAL_ALIGNMENT_LEFT, -1, s, thick, c)
			else: draw_string(f, at, words, HORIZONTAL_ALIGNMENT_LEFT, -1, s, c)
			return
		for i in words.length():
			if thick: draw_string_outline(f, at + Vector2(across(words.left(i)), 0), words[i], HORIZONTAL_ALIGNMENT_LEFT, -1, s, thick, c)
			else: draw_string(f, at + Vector2(across(words.left(i)), 0), words[i], HORIZONTAL_ALIGNMENT_LEFT, -1, s, c)

## Anything that can be tapped: a pill with some words or a drawing.
class Tap extends Control:
	signal tapped
	var box: StyleBox
	var words: Words
	var icon: Texture2D
	var icon_size := 24.0
	var stacked := false ## the picture above and its name below, instead of one over the other
	var extra: Callable ## draws something more, over its box
	var inset := 0.0 ## with the picture above, how far it is from the top, and its name from the bottom
	var underlined := false
	var disabled := false: set = _set_disabled
	var _from := Vector2.ZERO
	var _down := false
	func _init(text := "", px := 17.0, weight := 600, color := CREAM, p_box: StyleBox = null) -> void:
		box = p_box
		mouse_filter = MOUSE_FILTER_PASS # so that a drag that starts here also moves the page
		if text:
			words = Words.new(text, px, weight, color)
			words.line = 1.0
			words.centred = true
			add_child(words)
			accessibility_name = text
	func _set_disabled(v: bool) -> void:
		disabled = v
		modulate.a = 0.5 if v else 1.0
	func place(r: Rect2) -> void:
		position = r.position
		size = r.size
		if words:
			var h := words.fit(size.x)
			words.position.y = size.y - h - inset if stacked else (size.y - h) / 2
		queue_redraw()
	func wide(inside: float) -> float: return words.across(words.text) + inside * 2
	func _gui_input(e: InputEvent) -> void:
		if not (e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT): return
		if e.pressed:
			_down = true
			_from = e.global_position
		elif _down:
			_down = false
			if not disabled and e.global_position.distance_to(_from) < 12 and Rect2(Vector2.ZERO, size).has_point(e.position): tapped.emit()
	func _draw() -> void:
		if box: draw_style_box(box, Rect2(Vector2.ZERO, size))
		if icon and stacked: draw_texture_rect(icon, Rect2((size.x - icon_size) / 2, inset, icon_size, icon_size * icon.get_height() / icon.get_width()), false)
		elif icon: draw_texture_rect(icon, Rect2((size - Vector2.ONE * icon_size) / 2, Vector2.ONE * icon_size), false)
		if underlined:
			var w := words.across(words.text)
			draw_rect(Rect2((size.x - w) / 2, size.y / 2 + words.px * 0.36 + 8, w, 2), ORANGE)
		if extra: extra.call()

## One out of several: pills side by side.
class Choice extends Control:
	signal chosen(value: String)
	var value := "": set = _set_value
	var disabled := false: set = _set_disabled
	var narrow := false
	var letters := 17
	var only: Array = [] ## the ones that can be chosen now, or all of them
	var _options := {}
	var _cards := false
	func _init(options: Dictionary) -> void:
		mouse_filter = MOUSE_FILTER_IGNORE
		for v: String in options:
			var t := Tap.new(options[v], 17, 600, PALE)
			t.tapped.connect(func() -> void:
				if value != v: value = v; chosen.emit(v))
			add_child(t)
			_options[v] = t
	func _set_disabled(v: bool) -> void:
		disabled = v
		modulate.a = 0.6 if v else 1.0
		for t: Tap in _options.values(): t.mouse_filter = MOUSE_FILTER_IGNORE if v else MOUSE_FILTER_PASS
	func _set_value(v: String) -> void:
		value = v
		for k: String in _options:
			if _cards: _options[k].box = Look.pill(CREAM if k == v else Color(CREAM, 0.07), 20, 3, AMBER if k == v else Color(CREAM, 0.16))
			else: _options[k].box = Look.pill(CREAM, 22) if k == v else null
			_options[k].words.color = DARK if k == v else PALE
			_options[k].words.queue_redraw()
			_options[k].queue_redraw()
	## Each one becomes a card, with the picture of that name over its words.
	func illustrate(pictures: Dictionary) -> void:
		_cards = true
		for v: String in pictures:
			_options[v].icon = Look.picture(pictures[v])
			_options[v].stacked = true
			_options[v].inset = 9
			_options[v].words.weight = 700
		_set_value(value)
	## The cards side by side. across: how wide their pictures are, or as much as they fit. Returns how high they are.
	func deal(wide: float, across := INF) -> float:
		var one := (wide - 10 * (_options.size() - 1)) / _options.size()
		var x := 0.0
		for t: Tap in _options.values():
			t.icon_size = minf(across, one - 18)
			t.words.px = letters
			size = Vector2(wide, roundf(t.icon_size * t.icon.get_height() / t.icon.get_width()) + 18 + 7 + t.words.high())
			t.place(Rect2(x, 0, one, size.y))
			x += one + 10
		return size.y
	## Returns how wide it is. within: where it goes on below.
	func arrange(within := INF) -> float:
		var x := 0.0
		var y := 0.0
		var most := 0.0
		for v: String in _options:
			var t: Tap = _options[v]
			t.visible = only.is_empty() or v in only
			if not t.visible: continue
			t.words.px = letters
			var w := maxf(44 if narrow else 52, t.wide(0)) + (18 if narrow else 28)
			if x > 0 and x + w > within:
				x = 0
				y += 44
			t.place(Rect2(x, y, w, 44))
			x += w + 4
			most = maxf(most, x - 4)
		size = Vector2(most, y + 44)
		return size.x
