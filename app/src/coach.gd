class_name Coach extends Control
## What the tutorial says: a card with one thing to do, a finger that shows the gesture, and how much is left. See Lesson.

signal skipped

## What to do, why, and the gesture: towards the sides (x) or up and down (y).
const SAID := {
	"left": ["Desliza a la izquierda", "Así cambias de carril.", Vector2(-1, 0)],
	"right": ["Ahora, a la derecha", "Vuelve al centro.", Vector2(1, 0)],
	"jump": ["Desliza hacia arriba", "Salta el tronco.", Vector2(0, -1)],
	"duck": ["Desliza hacia abajo", "Agáchate bajo la rama.", Vector2(0, 1)],
	"dodge": ["Esquiva el árbol", "Cambia de carril antes de llegar.", Vector2.ZERO],
	"hold": ["¡%s jala! Frénal%s", "Ve hacia el lado contrario de la flecha.", Vector2.ZERO],
	"bones": ["Atrapa los tres trozos", "Con un hueso completo recuperas medio corazón.", Vector2.ZERO],
}
const KEYS := { "left": "Pulsa la flecha izquierda", "right": "Ahora, la flecha derecha", "jump": "Pulsa la flecha arriba", "duck": "Pulsa la flecha abajo" } # with a keyboard
const HELLO := ["Vamos a practicar", "Tu paseo empieza después: estos metros no cuentan."]
const BYE := ["¡Listo! Ya sabes jugar", "Cada golpe quita medio corazón. Llega lo más lejos que puedas."]

var dog := ["Noha", "a"] ## who he walks, and how its words end
var way := 0 # for what depends on where he is
var calm := false
var touch := DisplayServer.is_touchscreen_available()
var _asked := ""
var _title := Look.Words.new("", 24, 800)
var _about := Look.Words.new("", 16, 500, Look.PALE)
var _skip := Look.Tap.new("Omitir", 16, 700, Look.CREAM, Look.pill(Color(0, 0, 0, 0.4), 22, 2, Look.CREAM))
var _card := Rect2()
var _step := -1
var _clock := 0.0
var _top := 0.0

func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	visible = false
	for w: Look.Words in [_title, _about]:
		w.centred = true
		w.balanced = true
		add_child(w)
	_title.line = 1.2
	_skip.accessibility_name = "Omitir el tutorial"
	_skip.tapped.connect(skipped.emit)
	add_child(_skip)

func start() -> void:
	_step = -1
	visible = true
	_say("", HELLO[0], HELLO[1])
func ask(what: String, step: int) -> void:
	_step = step
	var title: String = SAID[what][0] if touch else KEYS.get(what, SAID[what][0])
	_say(what, title % dog if what == "hold" else title, SAID[what][1])
## Between one thing and the next only what is said about how it went is seen.
func rest(done: bool) -> void:
	if done: _step += 1
	_say("", "", "")
## Where the card ends: what the game calls out goes below it.
func bottom() -> float: return _card.end.y if visible and _title.text else 0.0
func covers(x: float) -> bool: return visible and _title.text != "" and x < _card.end.x
func bye() -> void: _say("", BYE[0], BYE[1])

func _say(what: String, title: String, about: String) -> void:
	_asked = what
	_clock = 0
	_title.text = title
	_about.text = about
	accessibility_name = "%s. %s" % [title, about]
	arrange(size, _top)

func arrange(whole: Vector2, top: float) -> void:
	size = whole
	_top = top
	var short := whole.y <= 480
	var wide := minf(420, whole.x - 40)
	_title.px = 20 if short else 24
	_about.px = 15 if short else 16
	var y := top + (12.0 if short else 80.0)
	var from := (whole.x - wide) / 2
	_title.position = Vector2(from + 16, y + 10)
	_about.position = Vector2(from + 16, y + 10 + _title.fit(wide - 32) + 2)
	_card = Rect2(from, y, wide, _about.position.y - y + _about.fit(wide - 32) + 26)
	_skip.place(Rect2(whole.x - 18 - 44 - 12 - 84, 16 + top, 84, 44))
	queue_redraw()

func _process(dt: float) -> void:
	if not visible: return
	_clock += dt
	queue_redraw()

func _draw() -> void:
	if _title.text:
		draw_style_box(Look.pill(Color(Look.SHEET, 0.86), 20), _card)
		var n := Lesson.STEPS.size()
		for i in n:
			draw_circle(Vector2(_card.get_center().x + (i - (n - 1) / 2.0) * 16, _card.end.y - 14), 4.0, Look.AMBER if i < _step else Look.CREAM if i == _step else Color(Look.PALE, 0.3), true, -1, true)
	if _asked == "": return
	var to: Vector2 = SAID[_asked][2]
	if to == Vector2.ZERO:
		if not way: return
		to = Vector2(way, 0)
	if not touch: # the key
		var k := 27.0 if calm else 27.0 - 2.5 * maxf(0, sin(_clock * 5))
		var c := Vector2(size.x / 2, size.y * 0.80)
		draw_style_box(Look.pill(Look.CREAM, 12, 3, Look.EARTH), Rect2(c - Vector2.ONE * k, Vector2.ONE * k * 2))
		draw_polyline(PackedVector2Array([c - to * 6 + to.orthogonal() * 11, c + to * 6, c - to * 6 - to.orthogonal() * 11]), Look.ORANGE, 6, true)
		return
	# A finger that goes from one side to the other, leaving a trail, over and over
	var t := 0.6 if calm else fmod(_clock, 1.3) / 1.3
	var gone := smoothstep(0.12, 0.62, t)
	var seen := 0.9 * smoothstep(0.0, 0.12, t) * (1 - smoothstep(0.75, 0.95, t))
	var far := minf(150, size.y * 0.22)
	var middle := Vector2(size.x / 2, size.y * 0.80)
	var a := middle - to * far / 2
	var b := a + to * far * gone
	var side := to.orthogonal() * 17
	if a.distance_to(b) > 2: draw_polygon(PackedVector2Array([a, b + side, b - side]), PackedColorArray([Color(Look.CREAM, 0), Color(Look.CREAM, 0.55 * seen), Color(Look.CREAM, 0.55 * seen)]))
	draw_circle(b, 23, Color(0, 0, 0, 0.30 * seen), true, -1, true)
	draw_circle(b, 20, Color(Look.CREAM, seen), true, -1, true)
	var tip := b + to * 9
	draw_polyline(PackedVector2Array([tip - to * 9 + side * 0.5, tip, tip - to * 9 - side * 0.5]), Color(Look.ORANGE, seen), 5, true)
