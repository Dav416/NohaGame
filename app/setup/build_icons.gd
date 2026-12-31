extends SceneTree
## The icon of the app: the coin of the game over its dark brown.
##   godot --headless --path app -s res://setup/build_icons.gd

const OUT := "res://assets/icon/"
const BACK := Color("#2b1d14")

func _init() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT))
	_make("main", 192, 176, Color.TRANSPARENT)
	_make("front", 432, 264, Color.TRANSPARENT) # phones cut the icon in any shape, but never inside this circle
	_make("back", 432, 0, BACK)
	quit()

func _make(name: String, size: int, coin: int, back: Color) -> void:
	var out := Image.create_empty(size, size, false, Image.FORMAT_RGBA8)
	out.fill(back)
	if coin:
		var i := Image.load_from_file("res://assets/ui/coin.png")
		i.convert(Image.FORMAT_RGBA8)
		i.resize(coin, coin, Image.INTERPOLATE_LANCZOS)
		out.blend_rect(i, Rect2i(0, 0, coin, coin), Vector2i.ONE * ((size - coin) / 2))
	out.save_png(OUT + name + ".png")
