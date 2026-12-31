class_name Stage extends Node
## Two pictures a frame: the scenery on its own, then the actors on the screen with the scenery filled in behind them. See prototipo/src/stage.js.
## The screen never needs the depth of the whole scenery, which phones pay dearly for: only the floor is drawn again, painted with that same picture, to hide what is buried.

const SCENERY := 1 ## drawn at a resolution that adapts
const ACTORS := 2 ## whatever the player looks at, always drawn at full resolution
const CASTERS := 4 ## seen only by the sun: simple bodies that cast the shadows of what moves

const LOOKS: Array[String] = ["normal", "light", "rich"]
const PATH := 2 # its material, in _looks

var camera := Camera3D.new()
var scenery := SubViewport.new()
var shade := SubViewport.new() ## the map of moving shadows
var sun_eye := Camera3D.new()
var style := "normal"
var still := false
var scale := 0.8
var speed := 0.0
var kept := false ## see keep()
var _eye := Camera3D.new()
var _halves: Array[SubViewport] = [] # smaller copies of the picture, each half of the one before
var _looks: Array[ShaderMaterial] = []
var _size := Vector2i(4, 4)

func _init() -> void:
	# What is drawn first goes deepest: shadows, scenery, its copies and at last the screen
	var parent: Node = self
	for i in 5:
		var v := _viewport("Half%d" % (5 - i))
		v.disable_3d = true
		v.render_target_update_mode = SubViewport.UPDATE_DISABLED
		parent.add_child(v)
		_halves.push_front(v)
		parent = v
	scenery.name = "Scenery"; _set_up(scenery); parent.add_child(scenery)
	shade.name = "Shade"; _set_up(shade); scenery.add_child(shade)
	for i in 5:
		var r := TextureRect.new()
		r.texture = (scenery if i == 0 else _halves[i - 1]).get_texture()
		r.set_anchors_preset(Control.PRESET_FULL_RECT)
		r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		r.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		_halves[i].add_child(r)
	for c: Camera3D in [camera, _eye]: c.near = 0.1; c.far = 5000; c.fov = 56
	camera.cull_mask = ACTORS
	_eye.cull_mask = SCENERY
	scenery.add_child(_eye)
	sun_eye.cull_mask = CASTERS
	sun_eye.projection = Camera3D.PROJECTION_ORTHOGONAL
	shade.add_child(sun_eye)
	add_child(camera)

func _viewport(p_name: String) -> SubViewport:
	var v := SubViewport.new()
	v.name = p_name
	_set_up(v)
	return v
static func _set_up(v: SubViewport) -> void:
	v.size = Vector2i(4, 4)
	v.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	v.handle_input_locally = false
	v.gui_disable_input = true
	v.positional_shadow_atlas_size = 0

## At the far end and after everything solid, so it only fills what the actors leave free; dust and other see-through things go on top.
## floor: the path goes first, the only ground where what moves casts its shadow.
func dress(parent: Node3D, floor: Array[MeshInstance3D]) -> void:
	for shader: String in ["stage", "stage_floor", "stage_floor"]:
		var m := Materials.scenery(shader, { "map": scenery.get_texture(), "beams": _halves[1].get_texture(), "glow3": _halves[2].get_texture(), "glow4": _halves[3].get_texture(), "glow5": _halves[4].get_texture() })
		m.render_priority = 100 if shader == "stage" else 99
		_looks.append(m)
	var screen := MeshInstance3D.new()
	screen.mesh = Shapes.screen()
	screen.custom_aabb = Shapes.EVERYWHERE
	screen.material_override = _looks[0]
	screen.layers = ACTORS
	parent.add_child(screen)
	for key: String in ["park", "shadows"]: _looks[PATH].set_shader_parameter(key, floor[0].material_override.get_shader_parameter(key))
	for o in floor:
		var m := MeshInstance3D.new()
		m.mesh = o.mesh
		m.custom_aabb = Shapes.EVERYWHERE
		m.material_override = _looks[PATH if o == floor[0] else 1]
		m.layers = ACTORS
		o.add_child(m)

func _all(key: String, value: Variant) -> void:
	for m in _looks: m.set_shader_parameter(key, value)

## light: what moves casts no shadow, and in its last steps the scenery is not sharpened, which reads it four more times for every pixel.
## rich: smooth edges, and the light of the sun spills over the picture. Call resize or set_scale afterwards.
func look(name: String) -> void:
	if name == style: return
	style = name
	still = name == "light"
	RenderingServer.global_shader_parameter_set("moving", 0.0 if still else 1.0)
	shade.render_target_update_mode = SubViewport.UPDATE_DISABLED if still else SubViewport.UPDATE_ALWAYS
	var rich := name == "rich"
	scenery.msaa_3d = Viewport.MSAA_4X if rich else Viewport.MSAA_DISABLED
	_all("style", LOOKS.find(name))
	_draw_scenery()

## While nothing but the actors moves, the scenery is drawn only once, with every pixel of the screen, and stays as a picture behind them.
## It is drawn again by itself when the camera or the size change. The shadows of what moves are not in the picture: the path adds them, so they stay alive.
func keep(on: bool) -> void:
	if on == kept: return
	kept = on
	_looks[PATH].set_shader_parameter("kept", on)
	set_scale(scale)

func _draw_scenery() -> void:
	var how := SubViewport.UPDATE_ONCE if kept else SubViewport.UPDATE_ALWAYS
	scenery.render_target_update_mode = how
	for v in _halves: v.render_target_update_mode = how if style == "rich" else SubViewport.UPDATE_DISABLED
	if not kept: return
	RenderingServer.global_shader_parameter_set("moving", 0.0)
	if not RenderingServer.frame_post_draw.is_connected(_drawn): RenderingServer.frame_post_draw.connect(_drawn, CONNECT_ONE_SHOT)
func _drawn() -> void: RenderingServer.global_shader_parameter_set("moving", 0.0 if still else 1.0)

## size: pixels of the whole screen.
func resize(size: Vector2i) -> void:
	_size = size
	set_scale(scale)

func set_scale(value: float) -> void:
	scale = value
	var much := 1.0 if kept else scale
	var s := Vector2i(maxi(2, roundi(_size.x * much)), maxi(2, roundi(_size.y * much)))
	scenery.size = s
	for i in 5: _halves[i].size = Vector2i(maxi(2, s.x >> (i + 1)), maxi(2, s.y >> (i + 1)))
	_all("texel", Vector2(1.0 / s.x, 1.0 / s.y))
	_all("aspect", float(s.x) / s.y)
	_all("crisp", not still or much >= 0.6)
	_draw_scenery()

func aspect() -> float: return float(_size.x) / _size.y

## Call it once a frame, when the camera is in its place.
func frame() -> void:
	if kept and not (_eye.global_transform.is_equal_approx(camera.global_transform) and is_equal_approx(_eye.fov, camera.fov)): _draw_scenery()
	_eye.global_transform = camera.global_transform
	_eye.fov = camera.fov
	_all("blur", speed)
	if style != "rich": return
	# Where the sun is on the screen, and how much we face it
	var facing := -(camera.global_basis.inverse() * World.SUN).z
	var sun := Vector3.ZERO
	if facing > 0.05:
		var at := camera.unproject_position(camera.global_position + World.SUN * 1000) / camera.get_viewport().get_visible_rect().size
		sun = Vector3(at.x, 1 - at.y, smoothstep(0.05, 0.6, facing))
	_all("sun", sun)
