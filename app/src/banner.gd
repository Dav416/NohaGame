class_name Banner extends SubViewport
## Draws the banner of the record, with its metres and Noha's coin, and hands it over as a picture.

signal painted(picture: Texture2D, metres: int)

const W := 1024.0
const H := 376.0
const LOW := 262.0

var _says := -1
var _cloth := Control.new()
var _coin: Texture2D = load("res://assets/ui/coin.png")

func _init() -> void:
	size = Vector2i(int(W), int(H))
	disable_3d = true
	transparent_bg = true
	render_target_update_mode = SubViewport.UPDATE_DISABLED
	_cloth.size = size
	_cloth.draw.connect(_draw_cloth)
	add_child(_cloth)

func paint(metres: int) -> void:
	if _says == metres: return
	_says = metres
	_cloth.queue_redraw()
	render_target_update_mode = SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	if _says != metres: return
	var i := get_texture().get_image()
	var task := WorkerThreadPool.add_task(func() -> void:
		i.fix_alpha_edges()
		i.generate_mipmaps()) # it is seen from very far away
	while not WorkerThreadPool.is_task_completed(task): await get_tree().process_frame
	WorkerThreadPool.wait_for_task_completion(task)
	if _says == metres: painted.emit(ImageTexture.create_from_image(i), metres)

## The outline, `d` pixels inside the edge: a cloth with a rounded tongue in the middle.
static func _shape(d: float) -> PackedVector2Array:
	var out := PackedVector2Array([Vector2(d, d), Vector2(W - d, d), Vector2(W - d, LOW - d)])
	var curve := func(a: Vector2, b: Vector2, c: Vector2) -> void:
		for i in 17: out.append(a.lerp(b, i / 16.0).lerp(b.lerp(c, i / 16.0), i / 16.0))
	curve.call(Vector2(700, LOW - d), Vector2(650, H - d), Vector2(W / 2, H - d))
	curve.call(Vector2(W / 2, H - d), Vector2(374, H - d), Vector2(324, LOW - d))
	out.remove_at(20) # the middle, which both curves share
	out.append(Vector2(d, LOW - d))
	return out

func _draw_cloth() -> void:
	var red := _shape(16)
	var tints := PackedColorArray()
	for p in red: tints.append(Color("#f0303a").lerp(Color("#b80d20"), p.y / H))
	_cloth.draw_colored_polygon(_shape(2), Color("#ffc933"))
	_cloth.draw_polygon(red, tints)
	var line := _shape(28)
	line.append(line[0])
	line.append(line[1])
	_cloth.draw_polyline(line, Color("#ffd75e"), 4)
	_cloth.draw_circle(Vector2(W / 2, 184), 160, Color("#ffc933"))
	_cloth.draw_texture_rect(_coin, Rect2(W / 2 - 158, 26, 316, 316), false)
	var font := Look.font(800)
	for label: Array in [["RÉCORD", 190.0], ["%d m" % _says, W - 190]]:
		var wide := minf(280, font.get_string_size(label[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 86).x)
		var size_ := 86
		while font.get_string_size(label[0], HORIZONTAL_ALIGNMENT_LEFT, -1, size_).x > 280: size_ -= 1
		var at := Vector2(label[1] - wide / 2, 134 + (font.get_ascent(size_) - font.get_descent(size_)) / 2)
		_cloth.draw_string_outline(font, at, label[0], HORIZONTAL_ALIGNMENT_LEFT, -1, size_, 12, Color("#6d0712"))
		_cloth.draw_string(font, at, label[0], HORIZONTAL_ALIGNMENT_LEFT, -1, size_, Color("#fff6e6"))
