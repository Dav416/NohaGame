extends SceneTree
## The hearts of the marker and of the guide: whole, half and empty. It needs a window, because the graphics chip draws them.
##   godot --path app -s res://setup/build_hearts.gd

const OUT := "res://assets/ui/"
const FINER := 4 # drawn this many times bigger, and then made smaller

const FINE := 256 # points across of the balloon
var _balloon: ImageTexture

## The same as in heart.gdshader.
static func _outline(p: Vector2) -> float:
	p.y = p.y * 0.93 - 0.005
	p.x = sqrt(p.x * p.x + 0.0100 * smoothstep(0.10, -0.42, p.y))
	const OUT := Vector2(0.8829, -0.4695)
	var q := p - Vector2(0.245, 0.200)
	return q.length() - 0.285 if OUT.x * q.y - OUT.y * q.x > 0 else (q + OUT * 1.18).length() - 0.285 - 1.18

## Blows up the outline as air does with a balloon tied at its edge. First a rough one, then finer and finer.
static func _blow() -> ImageTexture:
	var was := PackedFloat32Array()
	var n := 32
	while n <= FINE:
		var u := PackedFloat32Array()
		u.resize(n * n)
		var inside := PackedInt32Array()
		for i in n * n:
			if _outline(Vector2((i % n + 0.5) / n - 0.5, 0.5 - (i / n + 0.5) / n) * 1.2) < 0:
				inside.append(i)
				if was: u[i] = was[(i / n / 2) * (n / 2) + (i % n) / 2]
		var h := 1.2 / n
		for turn in (400 if n == 32 else 160):
			for i in inside: u[i] += 1.85 * ((u[i - 1] + u[i + 1] + u[i - n] + u[i + n] + h * h) / 4 - u[i])
		was = u
		n *= 2
	return ImageTexture.create_from_image(Image.create_from_data(FINE, FINE, false, Image.FORMAT_RF, was.to_byte_array()))

func _init() -> void: _run()
func _run() -> void:
	await process_frame
	_balloon = _blow()
	var wide := Vector2(728, 712) # with room around for the shadow: 26 of its 78 points on each side, see Screens
	for hp in 3: await _make("heart_%d" % hp, wide, Vector2(78, 78 * wide.y / wide.x) / 26, 1.0 if hp > 0 else 0.0, 1.0 if hp > 1 else 0.0, 0.42)
	await _make("heart_full", Vector2(320, 300), Vector2(1, 300 / 320.0), 1, 1, 0)
	quit()

func _make(name: String, size: Vector2, room: Vector2, left: float, right: float, dark: float) -> void:
	var v := SubViewport.new()
	v.size = size * FINER
	v.transparent_bg = true
	v.render_target_update_mode = SubViewport.UPDATE_ONCE
	var look := ShaderMaterial.new()
	look.shader = load("res://setup/heart.gdshader")
	for p: Array in [["balloon", _balloon], ["room", room], ["left", left], ["right", right], ["dark", dark]]: look.set_shader_parameter(p[0], p[1])
	var r := ColorRect.new()
	r.size = v.size
	r.material = look
	v.add_child(r)
	root.add_child(v)
	for i in 3: await process_frame
	await RenderingServer.frame_post_draw
	var i := v.get_texture().get_image()
	i.convert(Image.FORMAT_RGBA8)
	i.premultiply_alpha()
	i.resize(int(size.x), int(size.y), Image.INTERPOLATE_LANCZOS)
	for y in i.get_height(): # and back
		for x in i.get_width():
			var c := i.get_pixel(x, y)
			if c.a > 0: i.set_pixel(x, y, Color(minf(1, c.r / c.a), minf(1, c.g / c.a), minf(1, c.b / c.a), c.a))
	i.save_png(OUT + name + ".png")
	v.queue_free()
