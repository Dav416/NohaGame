extends SceneTree
## The pictures with colours, with their smaller copies averaged as light, the way the prototype sees them. Those Godot makes on its own come out darker.
##   godot --headless --path app -s res://setup/build_colors.gd                  all, or those named after `--`

const NAMES: Array[String] = ["path_color", "bark_color", "noha_color", "loki_color", "fallen", "meadow", "scree", "leaf", "props"]

func _init() -> void:
	var from := ProjectSettings.globalize_path("res://") + "../prototipo/assets/"
	PortableCompressedTexture2D.set_keep_all_compressed_buffers(true) # or they are saved empty
	var names := OS.get_cmdline_user_args() if OS.get_cmdline_user_args() else PackedStringArray(NAMES)
	var jobs: Array[Thread] = []
	for dog: String in ["noha", "loki"]:
		if dog + "_color" in names and not FileAccess.file_exists("res://build/%s/%s_color.webp" % [dog, dog]):
			push_error("%s is missing: run app/tools/%s/%s.sh first" % [dog, dog, dog])
			quit(1)
			return
	for name in names:
		var t := Thread.new()
		t.start(_smaller.bind(Image.load_from_file((ProjectSettings.globalize_path("res://build/%s/" % name.trim_suffix("_color")) if name in ["noha_color", "loki_color"] else from) + name + ".webp")))
		jobs.append(t)
	for i in names.size():
		var texture := PortableCompressedTexture2D.new()
		texture.create_from_image(jobs[i].wait_to_finish(), PortableCompressedTexture2D.COMPRESSION_MODE_LOSSLESS)
		if ResourceSaver.save(texture, "res://assets/%s.res" % names[i]) != OK: push_error(names[i])
	print("BUILT")
	quit()

static func _smaller(whole: Image) -> Image:
	var alpha := whole.detect_alpha() != Image.ALPHA_NONE
	whole.convert(Image.FORMAT_RGBA8 if alpha else Image.FORMAT_RGB8)
	var parts := 4 if alpha else 3
	var light := PackedFloat32Array()
	for i in 256: light.append(Color8(i, 0, 0).srgb_to_linear().r)
	var bytes := whole.get_data()
	var values := PackedFloat32Array()
	values.resize(bytes.size())
	for i in bytes.size(): values[i] = bytes[i] / 255.0 if i % parts == 3 else light[bytes[i]]
	var linear := Image.create_from_data(whole.get_width(), whole.get_height(), false, Image.FORMAT_RGBAF if alpha else Image.FORMAT_RGBF, values.to_byte_array())
	linear.generate_mipmaps()
	var all := linear.get_data().to_float32_array()
	var from := bytes.size()
	bytes.resize(all.size())
	for i in range(from, all.size()): bytes[i] = roundi(255 * (all[i] if i % parts == 3 else Color(all[i], 0, 0).linear_to_srgb().r))
	return Image.create_from_data(whole.get_width(), whole.get_height(), true, whole.get_format(), bytes)
