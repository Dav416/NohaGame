extends SceneTree
## Turns the models of the prototype, and what app/tools/bake.html took from it, into resources of Godot. After changing any of them:
## Noha has a face of her own in the app: tools/noha/noha.sh makes it, and `-- noha` takes only her.
##   node app/tools/studio.mjs app/tools/bake.html app/build/bake && godot --headless --path app -s res://setup/build_assets.gd

const OUT := "res://assets/meshes/"
const COMPS := { "position": 3, "normal": 3, "color": 3, "uv": 2, "skinIndex": 4, "skinWeight": 4 }

func _init() -> void:
	var here := ProjectSettings.globalize_path("res://")
	var models := here + "../prototipo/assets/"
	var bake := here + "build/bake/"
	var rigs := {}
	var only := "noha" in OS.get_cmdline_user_args()
	if only: rigs = JSON.parse_string(FileAccess.get_file_as_string("res://assets/rigs.json"))
	if not FileAccess.file_exists(here + "build/noha/noha.json"):
		push_error("Noha is missing: run app/tools/noha/noha.sh first")
		quit(1)
		return
	for pack: String in ["noha"] if only else ["park", "props", "noha", "gnome"]:
		var from := here + "build/noha/" if pack == "noha" else models
		var about: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(from + pack + ".json"))
		var bin := FileAccess.get_file_as_bytes(from + pack + ".bin")
		rigs.merge(about.get("skeletons", {}), true)
		if about.has("headAt"): rigs.head_at = about.headAt; rigs.head_scale = about.headScale
		for part: String in about.parts:
			if not part.begins_with("trunk") and part not in ["leaves0", "leaves1"]: _mesh(part, about.parts[part], bin) # those only cast shadows, already worked out
	if only:
		_rigs(rigs)
		print("BUILT")
		quit()
		return
	var made: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(bake + "made.json"))
	var shapes := FileAccess.get_file_as_bytes(bake + "made.bin")
	for part: String in made.parts: _mesh(part, made.parts[part], shapes)
	_rigs(rigs)

	# Shadows of the park: four pictures in one, so it has to be kept without losses. The first row is the start of the loop
	var shade := Image.create_from_data(made.shade[0], made.shade[1], false, Image.FORMAT_RGBA8, _unzip(bake + "shade.bin"))
	shade.save_png("res://assets/shade.png")
	var mirror := Image.create_from_data(made.mirror[0], made.mirror[1], false, Image.FORMAT_RGBAH, _unzip(bake + "mirror.bin"))
	mirror.convert(Image.FORMAT_RGBE9995)
	ResourceSaver.save(mirror, "res://assets/mirror.res", ResourceSaver.FLAG_COMPRESS)

	# Random values on a 64-cell grid that repeats
	const N := 64
	var s := 12345
	var data := PackedByteArray()
	data.resize(N * N * N * 2)
	for i in N * N * N:
		s = (s * 48271) % 2147483647
		data.encode_half(i * 2, s / 2147483647.0)
	ResourceSaver.save(Image.create_from_data(N, N * N, false, Image.FORMAT_RH, data), "res://assets/noise.res", ResourceSaver.FLAG_COMPRESS) # its floors, one after the other

	for file in DirAccess.get_files_at(bake):
		if file.ends_with(".png") and not file.begins_with("ui_heart"): # the hearts are made by build_hearts.gd
			DirAccess.copy_absolute(bake + file, here + "assets/ui/" + file.trim_prefix("ui_"))
	print("BUILT")
	quit()

func _rigs(rigs: Dictionary) -> void:
	var f := FileAccess.open("res://assets/rigs.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(rigs)); f.close()

func _unzip(path: String) -> PackedByteArray: return FileAccess.get_file_as_bytes(path).decompress_dynamic(-1, FileAccess.COMPRESSION_GZIP)

## Small whole numbers stand for fractions: see tools/pack.mjs
func _read(bin: PackedByteArray, part: Array, whole: bool) -> PackedFloat32Array:
	var from: int = part[1]
	var n: int = part[2]
	if part[0] == "Float32Array": return bin.slice(from, from + n * 4).to_float32_array()
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		match part[0]:
			"Uint8Array": out[i] = bin[from + i] / (1.0 if whole else 255.0)
			"Int8Array": out[i] = maxf(-1, bin.decode_s8(from + i) / 127.0)
			"Uint16Array": out[i] = bin.decode_u16(from + i * 2) / 65535.0
	return out

func _mesh(name: String, part: Dictionary, bin: PackedByteArray) -> void:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var flags := 0
	var p := _read(bin, part.position, false)
	var count := p.size() / 3
	var vectors := func(v: PackedFloat32Array, step: int) -> PackedVector3Array:
		var out := PackedVector3Array()
		out.resize(count)
		for i in count: out[i] = Vector3(v[i * step], v[i * step + 1], v[i * step + 2])
		return out
	a[Mesh.ARRAY_VERTEX] = vectors.call(p, 3)
	if part.has("normal"):
		a[Mesh.ARRAY_NORMAL] = vectors.call(_read(bin, part.normal, false), 4 if part.normal[0] == "Int8Array" else 3)
	if part.has("uv"):
		var v := _read(bin, part.uv, false)
		var uv := PackedVector2Array()
		uv.resize(count)
		for i in count: uv[i] = Vector2(v[i * 2], v[i * 2 + 1])
		a[Mesh.ARRAY_TEX_UV] = uv
	if part.has("skinIndex"): # patterns stick to the place each point has at rest
		a[Mesh.ARRAY_CUSTOM0] = p
		flags |= Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
		a[Mesh.ARRAY_BONES] = PackedInt32Array(Array(_read(bin, part.skinIndex, true)))
		a[Mesh.ARRAY_WEIGHTS] = _read(bin, part.skinWeight, false)
	if part.has("color"): # brighter than what the colours of Godot can hold
		a[Mesh.ARRAY_CUSTOM1] = _read(bin, part.color, false)
		flags |= Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
	# three.js counts the corners of the visible side the other way round
	var index := PackedInt32Array()
	if part.has("index"):
		for i: int in part.index[2]: index.append(bin.decode_u16(int(part.index[1]) + i * 2))
	else:
		for i in count: index.append(i)
	for i in range(0, index.size(), 3):
		var k := index[i + 1]
		index[i + 1] = index[i + 2]
		index[i + 2] = k
	a[Mesh.ARRAY_INDEX] = index
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, flags)
	m.resource_name = name
	ResourceSaver.save(m, OUT + name + ".res", ResourceSaver.FLAG_COMPRESS)
