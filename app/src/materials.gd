class_name Materials
## Every material of the game: the same recipes as in prototipo/src/materials.js, for shaders/pbr.gdshaderinc and the shaders of the scenery.

const EYE := """vec3 q = (p - HEAD) / HSC; float sd = sign(q.x); vec3 e = normalize(q - vec3(sd * EYES.x, EYES.yz));
	float r = acos(clamp(dot(e, normalize(vec3(sd * .36, .0, -1.))), -1., 1.)) / 1.05;
	vec3 ir = mix(vec3(.190, .076, .014), vec3(.440, .195, .038), vn(vec3(e.xy * 22., 1.)));
	ir *= dc; vec3 c = mix(vec3(.004), ir, smoothstep(.53, .59, r)); c = mix(c, vec3(.015, .006, .004), smoothstep(.78, .88, r));
	dc = mix(c, vec3(.030, .015, .011), smoothstep(1., 1.1, r));"""
const WOOL := "float w = sin(p.x * 480. + p.z * 480.) * sin(p.y * 480.), n = vn(p * 14.) * .6 + vn(p * 31.) * .4, z = FINE(vn(p * 260.), .005); w = (FINE(w * .5 + .5, .008) - .5) * 2.; H = w * .0005 + z * .0011 + n * .004; dc *= .55 + .75 * n + .25 * z;"
## The same wool from where the camera runs: the weave is thinner than a pixel, so only its average colour is left
const WOOL_FAR := "float n = vn(p * 14.) * .6 + vn(p * 31.) * .4; dc *= .675 + .75 * n;"
## Spots on the scarf, in rows around the neck. See setup/build_scarf.gd
const SPOTS := "vec3 q = p - vec3(0., 1.105, -.580); float l = dot(q, vec3(0., .690, -.724)) / .027, r = floor(l); float a = atan(q.x, dot(q, vec3(0., -.724, -.690))) * 5.5 + r * .5; vec2 s = vec2(fract(a) - .5, fract(l) - .5); float w = vn(p * 30.); dc = mix(dc * (.8 + .35 * w), vec3(.86, .80, .68), smoothstep(.30, .24, length(s))); H = w * .002;"
const LEATHER := "float n = vn(p * 30.) * .6 + vn(p * 70.) * .4, m = FINE(vn(p * 190.), .006); H = n * .004 + m * .0008; dc *= .45 + .95 * n; RG = .7 + .6 * n;"

var _recipes := {} # material -> [colour, recipe]
var _versions := { "matte": {}, "light": {} }
var _shaders := {}
var _park: Texture2D = load("res://assets/shade.png")
var _mirror: Texture2D
var _noise := ImageTexture3D.new()
var _furs := {}
var _lit := {} # breed: how much
var shadows: Texture2D ## the map of what moves: see Stage

var coat: ShaderMaterial; var liver: ShaderMaterial; var ear: ShaderMaterial; var nose: ShaderMaterial; var eye: ShaderMaterial; var mouth: ShaderMaterial; var tongue: ShaderMaterial; var strap: ShaderMaterial; var vest: ShaderMaterial; var scarf: ShaderMaterial
var coat_cloth: ShaderMaterial; var hat: ShaderMaterial; var pants: ShaderMaterial; var leather: ShaderMaterial; var boots: ShaderMaterial; var skin: ShaderMaterial; var hair: ShaderMaterial
var gold: ShaderMaterial; var plinth: ShaderMaterial
var fur: ShaderMaterial; var animal: ShaderMaterial; var bark: ShaderMaterial; var stone: ShaderMaterial; var curb: ShaderMaterial; var bin: ShaderMaterial; var lamp: ShaderMaterial; var leash: ShaderMaterial; var ivory: ShaderMaterial; var tiles: ShaderMaterial
var path: ShaderMaterial; var ground: ShaderMaterial; var prop: ShaderMaterial; var foot: ShaderMaterial; var below: ShaderMaterial; var tree_leaves: ShaderMaterial; var drift: ShaderMaterial; var glow: ShaderMaterial
## Pictures of each landscape, all loaded beforehand: what is far and what covers the ground. See Landscapes.LOOKS
var far := {}
var soils := {}
var trees := {} ## material of each grove
## What the light of each landscape does to the trees of the others, which are seen from it near the border.
var tints := {
	"autumn": { "autumn": Vector3(1, 1, 1), "snow": Vector3(0.84, 0.92, 1.06), "spring": Vector3(0.98, 1.02, 1.04) },
	"pines": { "autumn": Vector3(1, 0.84, 0.72), "snow": Vector3(1, 1, 1), "spring": Vector3(1.03, 1, 0.94) },
	"spring": { "autumn": Vector3(1.04, 0.88, 0.72), "snow": Vector3(0.86, 0.93, 1.05), "spring": Vector3(1, 1, 1) },
}
var depth: ShaderMaterial; var depth_both: ShaderMaterial; var depth_leaves: ShaderMaterial

static func picture(name: String) -> Texture2D:
	var made := "res://assets/%s.res" % name # see setup/build_colors.gd
	return load(made if ResourceLoader.exists(made) else "res://assets/%s.webp" % name)
static func linear(html: String) -> Vector3:
	var c := Color(html).srgb_to_linear()
	return Vector3(c.r, c.g, c.b)

func _init(p_shadows: Texture2D) -> void:
	shadows = p_shadows
	_mirror = ImageTexture.create_from_image(load("res://assets/mirror.res"))
	var floors: Image = load("res://assets/noise.res")
	var slices: Array[Image] = []
	for i in 64: slices.append(floors.get_region(Rect2i(0, i * 64, 64, 64)))
	_noise.create(Image.FORMAT_RH, 64, 64, 64, false, slices)

	# Noha's coat is grown and baked in Blender: tools/noha.py
	coat = _pbr("#fff", { "rough": 0.58, "maps": "noha", "rim": 0.5 })
	liver = _pbr("#fff", { "rough": 0.68, "maps": "noha", "normal": 0.4, "rim": 0.25 })
	ear = _pbr("#fff", { "rough": 0.85, "maps": "noha", "normal": 0.25, "rim": 0.12, "through": 0.35, "double": true }) # brown all over: any gleam on them reads as white hair
	nose = _pbr("#43261e", { "rough": 0.36, "reflect": 0.6, "glsl": "float c = vn(p * 480.); H = c * .0004; dc *= .75 + .4 * c;" })
	eye = _pbr("#fff", { "rough": 0.10, "reflect": 0.9, "glsl": EYE })
	mouth = _pbr("#3a1216", { "rough": 0.5 })
	tongue = _pbr("#c4545c", { "rough": 0.38, "through": 0.22, "rim": 0.25, "glsl": "float k = vn(p * 620.); H = k * .00012; dc *= (.86 + .22 * vn(p * 45.)) * (.94 + .12 * k); dc = mix(dc * vec3(.55, .42, .45), dc, smoothstep(.10, .20, -(p.z - HEAD.z) / HSC)); RG = .8 + .5 * k;" })
	strap = _pbr("#15161a", { "rough": 0.65, "rim": 0.5 })
	vest = _pbr("#e8560a", { "rough": 0.62, "rim": 0.7, "glsl": "float w = (FINE(sin((p.y + p.z) * 760.) * sin((p.y - p.z) * 760.) * .5 + .5, .005) - .5) * 2.; H = w * .0004; dc *= .75 + .4 * vn(p * 22.);" })
	scarf = _pbr("#c4161f", { "rough": 0.8, "rim": 0.5, "double": true, "glsl": SPOTS })
	coat_cloth = _pbr("#4a5a34", { "rough": 0.92, "glsl": WOOL, "rim": 0.7, "safe": true })
	hat = _pbr("#7a1f1c", { "rough": 0.92, "glsl": WOOL, "rim": 0.9, "safe": true })
	pants = _pbr("#4b3a2c", { "rough": 0.92, "glsl": WOOL, "rim": 0.4, "safe": true })
	leather = _pbr("#6b3d1c", { "rough": 0.5, "glsl": LEATHER, "rim": 0.4, "safe": true })
	boots = _pbr("#4a2a16", { "rough": 0.5, "glsl": LEATHER, "rim": 0.4, "safe": true })
	skin = _pbr("#c98a68", { "rough": 0.55, "glsl": "float n = vn(p * 42.); H = n * .003; dc *= .75 + .45 * n;", "rim": 0.7, "safe": true })
	hair = _pbr("#ddd6cb", { "rough": 0.55, "double": true, "through": 0.35, "safe": true })
	gold = _pbr("#f2b03a", { "rough": 0.27, "reflect": 1.5, "metal": true, "rim": 0.9, "still": true }) # of the statuettes
	plinth = _pbr("#1b1210", { "rough": 0.22, "reflect": 0.9, "rim": 0.5, "still": true })
	fur = _pbr("#fff", { "rough": 0.8, "colors": true, "rim": 1.4, "still": true })
	animal = _pbr("#fff", { "rough": 0.7, "colors": true, "rim": 0.8, "lift": 0.5, "still": true })
	# The path of the high level: its tiles catch the low sun
	tiles = _pbr("#f0dcd2", { "rough": 1.15, "reflect": 0.2, "gleam": "vec3(.15, .09, .04)", "maps": "path", "roughs": true, "under": "rgb", "white": "path", "still": true })
	bark = _pbr("#fff", { "rough": 0.95, "maps": "bark", "reflect": 0.3, "rim": 0.35, "lift": 0.35, "still": true })
	stone = _pbr("#fff", { "rough": 0.9, "white": "top", "lift": 0.45, "still": true, "glsl": "float n = vn(p * 7.) * .5 + vn(p * 18.) * .3 + vn(p * 50.) * .2; H = n * .02; dc = mix(vec3(.13, .12, .105), vec3(.42, .39, .34), n); dc = mix(dc, vec3(.06, .09, .02), smoothstep(.5, .66, vn(p * 3. + 4.)) * .6);" })
	curb = _pbr("#fff", { "matte": true, "white": "all", "still": true, "glsl": "float n = vn(p * 18.) * .6 + vn(p * 50.) * .4; dc = mix(vec3(.15, .14, .12), vec3(.40, .37, .32), n);" })
	bin = _pbr("#1c6b48", { "rough": 0.45, "white": "top", "lift": 0.55, "double": true, "still": true, "glsl": "float n = vn(p * 24.); dc *= .7 + .5 * n;", "rim": 0.6 })
	lamp = _pbr("#1d2420", { "rough": 0.45, "rim": 0.8, "under": "g", "live": "", "still": true })
	leash = _pbr("#15161a", { "rough": 0.7, "double": true, "under": "", "live": "", "still": true })
	ivory = _pbr("#fff", { "rough": 0.42, "colors": true, "under": "", "mirror": false, "still": true, "emissive": "vec3(.13, .075, .022)" })
	_recipes.erase(ivory) # it always looks the same

	path = scenery("path", { "map": picture("path_color"), "relief": picture("path_normal"), "park": _park, "shadows": shadows })
	for name in Landscapes.ROUTE:
		var look: Dictionary = Landscapes.LOOKS[name]
		if not far.has(look.land): far[look.land] = picture(look.land)
		if not soils.has(look.soil): soils[look.soil] = picture(look.soil)
	ground = scenery("soil", { "park": _park })
	prop = scenery("prop", { "map": picture("props"), "park": _park })
	foot = scenery("foot", {})
	below = scenery("foot", { "dark": 0.45 })
	tree_leaves = scenery("plant_frost", { "map": picture("leaf") })
	drift = scenery("plant_drift", { "map": picture("leaf"), "park": _park })
	tints.village = { "village": Vector3.ONE, "autumn": Vector3(1.75, 1.4, 1.05), "snow": Vector3(1.5, 1.4, 1.3), "spring": Vector3(1.7, 1.55, 1.3), "mountain": Vector3(1.7, 1.55, 1.35), "night": Vector3(0.62, 0.70, 0.85) } # its picture is of the blue hour
	var sheets := { "autumn": ["autumn", Vector3(600, 248, 248 / 102.4)], "pines": ["pines", Vector3(512, 512, 2.5)], "spring": ["spring", Vector3(512, 512, 2.5)], "rocks": ["rocks", Vector3(512, 512, 2.5)] }
	for name in Landscapes.ROUTE:
		var kind: String = Landscapes.LOOKS[name].trees
		if kind == "village":
			trees.village = scenery("house", { "map": picture("village"), "reach": World.TREES })
			trees.hedges = scenery("tree", { "map": picture("spring"), "sizes": sheets.spring[1], "reach": World.TREES })
		elif not trees.has(kind): trees[kind] = scenery("tree", { "map": picture(sheets[kind][0]), "sizes": sheets[kind][1], "reach": World.TREES })
	glow = scenery("plain", { "color": Vector3(3.2, 2.1, 1.0) })
	depth = scenery("depth", {})
	depth_both = scenery("depth_both", {})
	depth_leaves = scenery("depth_leaves", { "map": picture("leaf") })

## Those that are not in the table take what is left of the painted light.
func tint(grove: String, landscape: String) -> Vector3: return tints.get(grove, {}).get(landscape, Landscapes.LOOKS[landscape].get("dim", Vector3.ONE))

static var _sceneries := {} # kept, as the meshes are: the shader of the ice would be prepared again for each piece of it
## Chance for shaders/slick.gdshader, worked out once: in red, what it mixes into slow noise; in green and blue, two more for what is scattered.
static var _grains: ImageTexture
static func grains() -> Texture2D:
	if _grains: return _grains
	var i := Image.create_empty(128, 128, false, Image.FORMAT_RGBA8)
	var chance := func(x: int, y: int, a: float, b: float, by: float) -> float: return fposmod(sin(x * a + y * b) * by, 1)
	for y in 128:
		for x in 128: i.set_pixel(x, y, Color(chance.call(x, y, 12.7, 31.1, 437.585), chance.call(x, y, 41.3, 17.9, 311.7), chance.call(x, y, 23.1, 57.7, 311.7)))
	_grains = ImageTexture.create_from_image(i)
	return _grains

## A material of its own with one of the shaders of the scenery.
static func scenery(shader: String, values: Dictionary) -> ShaderMaterial:
	if not _sceneries.has(shader): _sceneries[shader] = load("res://shaders/%s.gdshader" % shader)
	var m := ShaderMaterial.new()
	m.shader = _sceneries[shader]
	for key: String in values: m.set_shader_parameter(key, values[key])
	return m

## o.glsl may edit dc (the colour), H (relief in metres) and RG (roughness factor). o.rim: warm edge light. o.through: light through thin parts.
## o.under: shadows of the park that fall on it, out of 'rgb'. o.live: 'full' or 'quick', shadows of what moves. o.fill: light from the sky, for matte materials that used to reflect it.
## o.lift: light from the side of the player, for obstacles, whose visible side never gets the sun. o.safe: it glows while nothing can hurt him. o.gleam: the most sunlight it can mirror.
## o.white: where snow settles on it: 'top', 'path', or 'all', with some on its sides too. o.still: it has no bones.
func _pbr(color: String, o: Dictionary) -> ShaderMaterial:
	var on: Array[String] = []
	var matte: bool = o.get("matte", false)
	var glsl: String = o.get("glsl", "")
	var under: String = o.get("under", "rg")
	var live: String = o.get("live", "full")
	var white: String = o.get("white", "")
	if matte: on.append("MATTE")
	elif o.get("mirror", true): on.append("MIRROR")
	if o.has("maps"):
		on.append("MAP")
		if o.get("normal", 1.0) > 0: on.append("RELIEF")
		if o.get("roughs", false) and not matte: on.append("ROUGHS")
	if o.get("colors", false): on.append("COLORS")
	if o.get("double", false): on.append("DOUBLE")
	if not o.get("still", false): on.append("REST")
	if glsl:
		on.append("PATTERN")
		if "H =" in glsl and not o.has("fill"): on.append("BUMP")
	if white == "path": on.append("LIES_PATH")
	elif white: on.append("LIES")
	if white == "all": on.append("LIES_ALL")
	if under:
		var parts: Array[String] = []
		for c in under: parts.append("t." + c)
		on.append("UNDER " + " * ".join(parts))
		if under == "rgb": on.append("SKY_COVERED")
	if live: on.append("LIVE " + ("true" if live == "quick" else "false"))
	for key: String in ["rim", "through", "fill", "lift"]:
		if o.get(key, 0.0) > 0: on.append("%s %.4f" % [key.to_upper(), o[key]])
	if o.get("safe", false): on.append("SAFE")
	if o.get("metal", false) and not matte: on.append("METAL")
	for key: String in ["gleam", "emissive"]:
		if o.get(key, ""): on.append("%s %s" % [key.to_upper(), o[key]])
	var code := "shader_type spatial;\nrender_mode unshaded, fog_disabled, %s;\n" % ("cull_disabled" if o.get("double", false) else "cull_back")
	for name in on: code += "#define %s\n" % name
	code += "#include \"res://shaders/common.gdshaderinc\"\n"
	if glsl: code += "#include \"res://shaders/pattern.gdshaderinc\"\nvoid pattern(vec3 p, float PX, inout vec3 dc, inout float H, inout float RG) {\n\t%s\n}\n" % glsl
	code += "#include \"res://shaders/pbr.gdshaderinc\"\n"
	if not _shaders.has(code):
		var s := Shader.new()
		s.code = code
		_shaders[code] = s
	var m := ShaderMaterial.new()
	m.shader = _shaders[code]
	m.set_shader_parameter("color", linear(color))
	if not matte:
		m.set_shader_parameter("rough", o.get("rough", 0.8))
		m.set_shader_parameter("reflect_much", o.get("reflect", 0.5))
		if "MIRROR" in on: m.set_shader_parameter("mirror", _mirror)
	if "MAP" in on: m.set_shader_parameter("map", picture(o.maps + "_color"))
	if "RELIEF" in on:
		m.set_shader_parameter("relief", picture(o.maps + "_normal"))
		m.set_shader_parameter("relief_much", o.get("normal", 1.0))
	if "ROUGHS" in on: m.set_shader_parameter("roughs", picture(o.maps + "_rough"))
	if glsl: m.set_shader_parameter("noise_map", _noise)
	if under: m.set_shader_parameter("park", _park)
	if live: m.set_shader_parameter("shadows", shadows)
	for key: String in o.get("set", {}): m.set_shader_parameter(key, o.set[key])
	_recipes[m] = [color, o]
	return m

## What a breed is made of: its coat, head, ears, nose, eyes and tongue, and the locks of those who have them. Made the first time it is asked for.
func furs(breed: String) -> Dictionary:
	if _furs.has(breed): return _furs[breed]
	if breed == "noha": _furs.noha = { "coat": coat, "liver": liver, "ear": ear, "nose": nose, "eye": eye, "tongue": tongue }
	else:
		var head: Dictionary = (load("res://assets/rigs.json") as JSON).data[breed + "_head"]
		var at := { "set": { "HEAD": Vector3(head.at[0], head.at[1], head.at[2]), "HSC": head.scale, "EYES": Vector3(head.eyes[0], head.eyes[1], head.eyes[2]) } }
		var f := {}
		for part: String in ["coat", "liver", "ear", "nose", "eye", "tongue"]:
			var was: Array = _recipes[get(part)] # the same recipes, so no other shader has to be prepared
			f[part] = _pbr({ "nose": "#33242a", "eye": "#4c3b35" }.get(part, was[0]), was[1].merged(at, true).merged({ "maps": breed } if was[1].has("maps") else {}, true).merged({ "reflect": 0.3, "normal": 0.6, "rim": 0.35 } if part == "coat" else {}, true)) # sleek and dark
		f.locks = _pbr("#fff", { "rough": 0.85, "reflect": 0.3, "colors": true, "double": true, "rim": 0.12, "through": 0.12 })
		_furs[breed] = f
	return _furs[breed]

## Changes the colour of something, in all its versions.
func dye(m: ShaderMaterial, color: String) -> void:
	for v: ShaderMaterial in [m, matte(m), light(m)]: v.set_shader_parameter("color", linear(color))

## Light from the side of the player on the dog: she turns back with the sun behind her, and her brown would look black. much: from 0 to 1.
func light_her(much: float, breed := "noha") -> void:
	if much == _lit.get(breed, 0.0): return
	_lit[breed] = much
	var f := furs(breed)
	var parts := [[f.liver, 1.1], [f.ear, 1.1], [f.coat, 0.65 if breed == "noha" else 1.1]] # her head was the darkest; the others are of one grey
	if f.has("locks"): parts.append([f.locks, 1.1])
	for part: Array in parts:
		for m: ShaderMaterial in [part[0], matte(part[0]), light(part[0])]: m.set_shader_parameter("color", Vector3.ONE * (1 + part[1] * much))

## Cheaper version of a material: matte, in plain colours or with the colour texture alone.
func light(m: ShaderMaterial) -> ShaderMaterial:
	return _version("light", m, { "matte": true, "live": "", "fill": 0.3, "glsl": "", "normal": 0.0, "mirror": false })

## For the medium level: the same colours, pattern and relief textures without mirroring the sky, which phones pay for in every pixel. What has no recipe stays as it is.
func matte(m: ShaderMaterial) -> ShaderMaterial:
	if not _recipes.has(m) or _recipes[m][1].get("matte", false): return m
	var o: Dictionary = _recipes[m][1]
	return _version("matte", m, { "matte": true, "gleam": "", "fill": 0.18, "glsl": WOOL_FAR if o.get("glsl", "") == WOOL else o.get("glsl", ""), "live": "quick" if o.get("live", "full") else "" })

func _version(name: String, m: ShaderMaterial, changes: Dictionary) -> ShaderMaterial:
	var known: Dictionary = _versions[name]
	if not known.has(m): known[m] = _pbr(_recipes[m][0], _recipes[m][1].merged(changes, true))
	return known[m]
