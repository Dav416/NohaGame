extends Node3D
## The game: joins the rules with what is seen and heard. See prototipo/src/main.js.
## For tests, after `--`: --at=seconds [--dist=metres] [--route=landscape,landscape...] [--seed=n] [--quality=low|medium|high] [--tear=seconds] [--danger=type,look,lanes,side,seconds left, as in fall,falling,01,-1,0.5] [--cam=x,y,z,...] [--ui] [--lesson=step, and stops at the last moment of it] [--touch] [--treats=n] [--do=settings|modes|hall|badge|shop|pause|end|triumph|pull] [--good=what is chosen in the store] [--mine, for the collection] [--wear=loki,blue,scarf,fox] [--record=metres] [--fonts=folder] [--shot=file.png] [--dpr=n]

const LEAD := 2.3 # metres between the walker and the dog
const GREETING := Vector3(0.62, -0.62, 2.6) # where the camera of the menu looks: almost straight at her face, and down on her
const LOOKING_BACK := Vector3(1.35, -0.1, 2.6) # and the one of the end
const GROUND := 0.1 # metres: a portrait whose camera would be lower than this is taken from LOW instead, looking further down
const LOW := 0.3
const BESIDE := 2.7 # metres from the middle of the path, at most: the lamps stand at 3.05, and would come in between
const SHOWN := Vector3(1.25, -0.62, 1.9) # the one of the store, more from her side
const ANIMALS := { "squirrel": AABB(Vector3(-0.15, 0, -0.30), Vector3(0.3, 0.44, 0.86)), "fox": AABB(Vector3(-0.17, 0, -0.82), Vector3(0.34, 1.0, 1.85)), "gold_loki": AABB(Vector3(-0.3, 0, -0.95), Vector3(0.6, 1.1, 1.77)) } # what the store frames of each animal, and of each statuette
const BUDGET := 10.0 # ms to draw a frame: 60 a second need 16.7, but a run adds obstacles, and phones slow down when they get hot
const ENOUGH := 16.7 # medium is worth it even without that margin
const KINDS := { "easy": ["Modo libre, fácil", "Para relajarse: va despacio. Solo da croquetas, la mitad que en Normal."], "free": ["Modo libre, normal", "Sin final y tranquilo. Se complica poco a poco."], "hard": ["Modo libre, difícil", "Más rápido y con menos respiro."], "competitive": ["Modo competitivo", "Sin final. Se acelera el doble de rápido."] }
const TITLE := "¡Vamos, Noha!" # of the game. At the end of a walk, the panel says the name of the dog instead
const RECORD := "¡Nuevo récord!"
const KEYS := { KEY_LEFT: "left", KEY_A: "left", KEY_RIGHT: "right", KEY_D: "right", KEY_UP: "jump", KEY_W: "jump", KEY_SPACE: "jump", KEY_DOWN: "duck", KEY_S: "duck" }

var args := {}
var store := Store.new()
var records: Records
var rewards: Rewards
var _prize: Rewards.Run = null # what the run of now has given
var _feat := "" # the achievement that can still be won in it
var stage: Stage
var mat: Materials
var world: World
var noha: Noha ## the dog of now, of any breed
var _dogs := {} # breed: Noha. Only those that have been chosen
var _statues := {} # its name in Goods: node
var gnome: Gnome
var game: Rules
var ui: Screens
var sound: GameSound
var camera: Camera3D

var mode := "loading"
var kind := "free"
var calm := false
var fixed := false # for tests: the picture never adapts
var preset := ""
var quality: Quality = null
var _look := "normal"
var _sharp := 1.0
var _measuring := false
var _dpr := 1.0
var _runs := 0
var _record := 0 # the one to beat in this run: it stays put while a new one grows
var _beaten := false
var _party := 0.0 # until then nothing else is announced
var _dog_x := 0.0
var _dog_dx := 0.0
var _end_t := 0.0
var _fall: Ending.Slide = null
var _shake := 0.0
var _last_x := 0.0
var _clock := 0.0
var _step_side := 0.0
var _press := {}
var _jumped := {}
var _kick := 0.0
var _hands_off := false
var _pull_dir := 1
var _jolt := 0.0
var _burst := 0.0
var _extra := 0.0
var _prey_x := 0.6
var _flight := Flight.new()
var _looked := "" # the animal that the store shows instead of her
var _snap := true
var _cam := Vector3.ZERO
var _aim := Vector3.ZERO
var _swipes := Swipes.new()
var _slow := 1.0 # the time of the tutorial
var _taught := -1.0 # seconds that the last words of the tutorial stay
var _last := 0
var _owed := 0.0
var _pace := 16.7
var _hidden := false
var _meter: Meter # none in the builds that are published

func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var p := a.trim_prefix("--").split("=", true, 1)
		args[p[0]] = p[1] if p.size() > 1 else ""
	if args.has("route"): Landscapes.ROUTE.assign(String(args.route).split(","))
	get_tree().quit_on_go_back = false
	set_process(false)
	fixed = args.has("fixed") or args.has("at")
	if args.has("fonts"):
		var files := { 500: "seguisb", 600: "seguisb", 700: "segoeuib", 800: "seguibl", 900: "seguibl" }
		for w: int in files: Look.test_fonts[w] = "%s/%s.ttf" % [args.fonts, files[w]]
	if not args.has("at"): store.give_back()
	records = Records.new(store.read("noha-records"))
	rewards = Rewards.new("" if args.has("at") else store.read("noha-rewards"))
	rewards.treats += int(args.get("treats", 0))
	if Meter.wanted(args):
		for id: String in Goods.on("breed"): rewards._owned[id] = true # lent, to measure each one
	if args.has("wear"):
		for id in String(args.wear).split(","):
			rewards._owned[id] = true
			rewards.wear(id)
	if args.has("at"):
		records = Records.new()
		records.beat("free", int(args.get("record", 0)))
	var late := false # there were records before there were medals
	for k: String in KINDS: late = rewards.catch_up(k, records.best(k)) or late
	if late and not args.has("at"): store.write("noha-rewards", rewards.save())
	for k: String in [args.get("mode", ""), "free" if args.has("at") else "", store.read("noha-mode"), "free"]:
		if KINDS.has(k):
			kind = k
			break
	preset = args.get("quality", "")
	if not Quality.PRESETS.has(preset): preset = ""
	if preset == "" and Quality.PRESETS.has(store.read("noha-quality")): preset = store.read("noha-quality")

	sound = GameSound.new()
	add_child(sound)
	ui = Screens.new(sound, store)
	calm = ui.calm
	ui.rewards = rewards
	ui.records = records
	ui.about = _about
	if args.has("touch"): ui.coach.touch = true
	add_child(ui)
	if Meter.wanted(args):
		_meter = Meter.new()
		ui.add_child(_meter)
	_connect()
	stage = Stage.new()
	add_child(stage)
	camera = stage.camera
	get_viewport().size_changed.connect(_resize)
	_resize()
	await get_tree().process_frame
	_load()

func _connect() -> void:
	ui.gone.connect(_go)
	ui.left.connect(_leave)
	ui.lesson_asked.connect(_teach)
	ui.coach.skipped.connect(_graduate)
	ui.paused.connect(_pause)
	ui.again_asked.connect(_again)
	ui.settings_closed.connect(_listen)
	ui.mode_chosen.connect(func(k: String) -> void:
		kind = k
		store.write("noha-mode", k)
		ui.say(_about(), "¡A pasear!")
		world.sew(records.best(kind)))
	ui.quality_chosen.connect(func(k: String) -> void:
		preset = k
		store.write("noha-quality", k)
		_calibrate())
	ui.shop_asked.connect(func() -> void:
		if mode == "end": _leave()
		ui.gift(null, rewards) # back from the store he may have another dog and less kibble: what the last walk said would be wrong
		ui.panel(TITLE, _about(), "¡A pasear!", mode)
		ui.open_shop())
	ui.shop.tried.connect(func(look: Dictionary, instead: String) -> void:
		_looked = instead
		_put_on(look))
	ui.shop.traded.connect(func(bought: bool) -> void:
		if not args.has("at"): store.write("noha-rewards", rewards.save())
		if not bought: return
		sound.treat()
		_vibrate([40]))
	ui.defaults_asked.connect(func() -> void:
		store.forget("noha-quality")
		preset = ""
		if not fixed: _calibrate())

func _load() -> void:
	mat = Materials.new(stage.shade.get_texture())
	var first := not fixed and store.read("noha-ready") != _machine()
	ui.loading(0.05, first)
	await get_tree().process_frame
	var rigs: Dictionary = (load("res://assets/rigs.json") as JSON).data
	ui.loading(0.1, first)
	await get_tree().process_frame
	world = World.new(stage, mat)
	add_child(world)
	_bring(rewards.worn("breed"))
	gnome = Gnome.new(rigs.gnome, mat)
	add_child(gnome)
	stage.dress(world, world.floor)
	_put_on(_worn()) # so that the animal is made now
	ui.loading(0.2, first)
	game = Rules.new("free", 5)
	_flight = Flight.new()
	mode = "menu"
	stage.scale = float(args.fixed) if args.get("fixed", "").is_valid_float() else 1.0
	world.quality(1 if fixed else 3)
	_resize()
	_tick(0.001)
	if not args.has("at"): await _warm_up(first)
	_put_on(_worn())
	if fixed:
		quality = Quality.new(0, 1)
		if preset: _apply(Quality.PRESETS[preset][0].merged({ "scale": stage.scale }, true))
	elif first or not _recall():
		await _calibrate()
		store.write("noha-ready", _machine())
	_snap = true
	_tick(0.001)
	ui.kind = kind
	ui.panel(TITLE, _about(), "¡A pasear!", "menu")
	world.sew(records.best(kind))
	ui.ready_to_play(not fixed)
	if args.has("at"):
		_freeze()
		return
	if args.has("demo"): _start()
	_last = Time.get_ticks_usec()
	set_process(true)

## shelf: what goes on it. See Goods.
func _put_on(look: Dictionary) -> void:
	mat.dye(mat.vest, Goods.LIST[look.harness].color)
	mat.dye(mat.strap, Goods.trim(look.harness))
	_bring(look.breed)
	noha.scarf(look.clothes == "scarf")
	world.hunt(look.prey)
func _worn() -> Dictionary:
	var look := {}
	for shelf: String in Goods.SHELVES: look[shelf] = rewards.worn(shelf)
	return look

## The dog that is walked. Each breed is made the first time it is wanted, for its pictures are big.
func _bring(breed: String) -> void:
	if noha and noha.breed == breed: return
	var before := noha
	var fresh := not _dogs.has(breed)
	if fresh:
		_dogs[breed] = Noha.new((load("res://assets/rigs.json") as JSON).data[Noha.BREEDS[breed].parts], mat, breed)
		add_child(_dogs[breed])
	noha = _dogs[breed]
	for d: Noha in _dogs.values(): d.visible = d == noha
	ui.dog = breed
	ui.coach.dog = [Goods.LIST[breed].name, "o" if Goods.LIST[breed].him else "a"]
	sound.voice = noha.how.voice
	if before == null: return
	noha.update(0.001, 0, Vector2(_dog_x, -game.dist - LEAD), 0, 0, 0.45, -0.2)
	if fresh: # drawn in all its versions, out of sight, or the next walk would stop to prepare them
		for v: String in Character.VERSIONS:
			noha.wear(v)
			stage.frame()
			RenderingServer.force_draw(false)
	_dress()

## A frozen moment, to compare it with the same one of the prototype.
func _freeze() -> void:
	var at := float(args.at)
	if args.has("lesson"):
		_teach()
		for i in 6000:
			_tick(1 / 60.0, true)
			if game.asks() == args.lesson and (game.slow() < 1 or args.lesson in ["left", "right"]): break
		at = 0
	elif at > 0:
		_start()
		if args.has("dist"): game.dist = float(args.dist)
	var t := 0.0
	while not args.has("lesson") and t < maxf(at, 4.0 if args.has("ui") else 0.5): # with the screens, the time the camera of the menu takes to settle
		_tick(1 / 60.0, true)
		if mode == "end": mode = "play"
		t += 1 / 60.0
	if args.has("tear"):
		_hands_off = true
		game.rows.clear()
		game.lane = 1
		game.x = 0
		game.y = 0
		game.yank = Rules.Yank.new()
		game.yank.limit = 0.5
		game.yank.row = Rules.Row.new()
		for long: float in [0.5, float(args.tear)]: # added up as the prototype does, to give the same number of ticks
			t = 0
			while t < long:
				_tick(1 / 60.0, true)
				t += 1 / 60.0
	if args.has("danger"):
		var d := String(args.danger).split(",")
		_hands_off = true
		game.rows.clear()
		game.next_row_at = 1e9
		game.lane = 1
		game.stumble = 0
		game.yank = null
		var row := game.put_danger(game.dist + game.speed * 2.2, d[0], d[1], Array(d[2].split("")).map(func(l: String) -> int: return int(l)), int(d[3]))
		while row.z - game.dist > game.speed * float(d[4]): _tick(1 / 60.0, true)
	if args.has("cam"):
		var c := Array(String(args.cam).split(",")).map(func(v: String) -> float: return float(v))
		var d := noha.position
		camera.look_at_from_position(Vector3(d.x + c[0], c[1], d.z + c[2]), Vector3(d.x + (c[3] if c.size() > 3 else 0.0), c[4] if c.size() > 4 else 0.8, d.z + (c[5] if c.size() > 5 else 0.0)))
		camera.fov = c[6] if c.size() > 6 else 40.0
		stage.frame()
	if not args.has("ui"): ui.visible = false
	match args.get("do", ""):
		"settings": ui._open_settings()
		"modes": ui.open_modes()
		"shop":
			ui.shop_asked.emit()
			if args.has("mine"): ui.shop._views.value = "mine"
			if args.has("good"):
				ui.shop._open_shelf(Goods.LIST[args.good].shelf)
				ui.shop._choose(args.good)
			for i in 240: _tick(1 / 60.0)
		"hall": ui.open_hall()
		"badge":
			ui.open_hall()
			ui._hall._blocks.free[2][int(args.get("badge", 0))].tapped.emit()
		"pause": _pause()
		"again":
			_pause()
			ui._ask_again()
		"end": # falls, and the panel has time to come and settle
			if mode == "menu": _start()
			while mode != "end": _tick(1 / 60.0)
			for i in 180: _tick(1 / 60.0)
		"pull":
			game.hp = 3
			game.pieces = 2
			game.bone_from = 0
			_tick(1 / 60.0)
			ui.tug(-1)
		"triumph":
			for i in 6000: # needs --record and to be playing
				if _beaten: break
				_tick(1 / 60.0, true)
			for i in 30: _tick(1 / 60.0, true)
	if args.has("ui"): await get_tree().create_timer(0.6).timeout # what moves by itself
	print("READY hp %d phase %s dist %.1f" % [game.hp, game.phase, game.dist])
	for i in 4: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	if args.has("shot"):
		get_viewport().get_texture().get_image().save_png(args.shot)
		if args.has("shade"): stage.shade.get_texture().get_image().save_png(args.shade)
		get_tree().quit()

# ---------- quality: chosen while loading, see Quality. The characters use every pixel of the screen until the last steps

func _resize() -> void:
	var window := get_window()
	_dpr = float(args.dpr) if args.has("dpr") else maxf(1, DisplayServer.screen_get_dpi() / 160.0) if OS.has_feature("mobile") else DisplayServer.screen_get_scale()
	window.content_scale_factor = _dpr
	var ratio := minf(_dpr, 2) * _sharp
	get_viewport().scaling_3d_scale = ratio / _dpr
	stage.resize(Vector2i((Vector2(window.size) / _dpr * ratio).floor()))
	ui.arrange(Vector2(window.size) / _dpr, _dpr)
	if ui._ready_now: ui.prepare(RECORD) # turned on its side, the letters have another size

## The simpler characters are only for the run: in the menu and after a fall the camera comes close.
## In medium the gnome stays simple after a fall: she is the one seen up close, and the two at once are too much for a phone.
func _dress() -> void:
	var near := (mode == "menu" or game.phase == "lost") and not _measuring
	var run: String = { "light": "light", "normal": "matte", "rich": "run" }[_look]
	noha.wear("full" if near else run)
	gnome.wear("full" if near and (mode == "menu" or _look != "normal") else run)

func _apply(s: Dictionary) -> void:
	world.quality(s.detail, s.look == "rich")
	world.scenery(game.dist)
	_look = s.look
	stage.look(s.look)
	_dress()
	stage.scale = s.scale
	if s.sharp == _sharp: stage.set_scale(s.scale)
	else:
		_sharp = s.sharp
		_resize()

## Draws the view of a run for a moment and returns what a frame takes.
func _cost(ms: float) -> float:
	stage.frame()
	await get_tree().process_frame
	await get_tree().process_frame
	return Quality.drawing_time(func() -> void: RenderingServer.force_draw(false), func() -> void: get_viewport().get_texture().get_image(), ms)

func _measure(s: Dictionary) -> float:
	var fresh: bool = stage.style != s.look
	_apply(s)
	if fresh: await _cost(0) # a new look is prepared before timing it
	var took: float = await _cost(150)
	if args.has("log"): print("COST %s %s %.1f ms" % [s.look, s.scale, took])
	return took

## Finds the best step of the chosen level, or first the best level when nobody has chosen one.
func _calibrate() -> void:
	_measuring = true
	stage.keep(false)
	ui.busy(true)
	var fov := camera.fov
	var moved := mode == "menu"
	if moved:
		camera.fov = 78 if stage.aspect() < 1 else 60
		camera.look_at_from_position(Vector3(0.2, 2, 3), Vector3(0, 0.85, -3.4))
		stage.speed = 0.03
	await _cost(250) # graphics cards idle slowly: wake it up first
	if preset == "": preset = await Quality.recommend(_measure, BUDGET, ENOUGH)
	var chosen: int = await Quality.choose(Quality.PRESETS[preset], _measure, BUDGET)
	if moved:
		camera.fov = fov
		_snap = true
	quality = Quality.new(chosen, Quality.PRESETS[preset].size())
	_measuring = false
	_apply(Quality.PRESETS[preset][chosen])
	_note()
	ui.busy(false)
	ui.show_quality(preset)
	_last = Time.get_ticks_usec()

## This version of the game on this graphics chip. While it is the same, what was prepared and measured the first time still holds: Godot keeps the shaders on the disk.
func _machine() -> String: return "%s %s %s" % [ProjectSettings.get_setting("application/config/version"), RenderingServer.get_video_adapter_name(), RenderingServer.get_video_adapter_api_version()]
## Remembers the step of the level, so that the next time it starts there without measuring.
func _note() -> void:
	if not fixed and not args.has("quality"): store.write("noha-step", "%s %d" % [preset, quality.step])
## Goes back to that step. False when there is none for the level the player wants.
func _recall() -> bool:
	var p := store.read("noha-step").split(" ")
	if p.size() != 2 or not Quality.PRESETS.has(p[0]) or not p[1].is_valid_int() or preset not in ["", p[0]]: return false
	preset = p[0]
	quality = Quality.new(clampi(int(p[1]), 0, Quality.PRESETS[preset].size() - 1), Quality.PRESETS[preset].size())
	_apply(Quality.PRESETS[preset][quality.step])
	ui.show_quality(preset)
	return true

## Draws one of everything once, so nothing has to be prepared in the middle of a run.
func _warm_up(first: bool) -> void:
	noha.scarf(true) # he may buy it later
	var back := world.warm_up(camera.global_position - camera.global_basis.z * 6)
	var all := World.THINGS + 2.0 * Character.VERSIONS.size() # each one is a shader or a few
	for i in World.THINGS:
		back.call("next")
		ui.loading(0.2 + 0.75 * i / all, first)
		await RenderingServer.frame_post_draw
	var done := World.THINGS
	for rich: bool in [true, false]:
		back.call(rich)
		for i in Character.VERSIONS.size():
			var v: String = Character.VERSIONS[i]
			world.scenery(((done - World.THINGS) % Landscapes.ROUTE.size() + 1) * Landscapes.EVERY) # in the middle of each change, with the pictures of both landscapes: every one of them, see tests/warm.gd
			noha.wear(v)
			gnome.wear(v)
			ui.loading(0.2 + 0.75 * done / all, first)
			done += 1
			await RenderingServer.frame_post_draw
	back.call(null)
	_dress()
	await ui.prepare(RECORD)

## How the run is going on this phone, for trial builds.
func _measured(ms: float) -> void:
	if mode == "play" and not _hidden and not stage.kept: _meter.frame(ms, game, game.t)
	elif mode in ["menu", "end"]: _meter.rest(ms)
	var show := mode in ["pause", "end"]
	if show and not _meter.visible: _meter.text = _meter.report("%s %s, %s, escala %d %%, %d m" % [ProjectSettings.get_setting("application/config/version", ""), Goods.LIST[noha.breed].name, preset, roundi(stage.scale * 100), floori(game.dist)])
	_meter.visible = show

func _tune(ms: float) -> void:
	if quality == null or mode != "play" or _hidden or stage.kept: return # a picture says nothing about the run
	var before := quality.seconds
	if quality.frame(ms) and not fixed:
		_apply(Quality.PRESETS[preset][quality.step])
		_note() # now, for the player may close the game before another run
	if quality.seconds == before or not args.has("log"): return
	print("FPS %d scenery %d%% %s %d" % [roundi(1000 / quality.average), roundi(stage.scale * 100), preset, floori(game.dist)])

# ---------- modes and records

func _about() -> String:
	var best := records.best(kind)
	return KINDS[kind][1] + (" Tu récord: %d m." % best if best else "")
## The walk before the chase does not count: anyone could leave there.
func _broke() -> bool: return not game is Lesson and game.phase != "walk" and floori(game.dist) > _record
## Called also when pausing or leaving, so closing the game does not lose the record.
func _keep() -> void:
	if not args.has("demo") and not args.has("at") and _broke() and records.beat(game.mode, game.dist): store.write("noha-records", records.save())
	if _prize and not args.has("demo") and game.phase != "walk" and _prize.reach(game.dist) and not args.has("at"): store.write("noha-rewards", rewards.save())
## The panel after a run, with the coin and in gold when it was the furthest.
func _finish(title: String, text: String, button: String) -> void:
	var metres := floori(game.dist)
	world.sew(records.best(kind)) # while he reads the panel, and not on setting out
	ui.gift(_prize, rewards)
	if _broke(): ui.panel(RECORD, "Llegaste a %d m. %s" % [metres, "Superaste tu récord de %d m." % _record if _record else "Es tu primer récord."], button, mode, true)
	else: ui.panel(title, text, button, mode)

func _overtake() -> void:
	if not _record or _beaten or game.dist <= _record or _clock < _party: return # one party at a time
	_beaten = true
	_shake = 0.6
	_kick = 1
	sound.cheer()
	sound.bark(_dog_x * 0.3, 2)
	_vibrate([50, 60, 120])
	world.celebrate(game.speed, game.dist)
	_party = _clock + 2.6
	ui.triumph(RECORD)

## An achievement, if it has just been done: it is celebrated there and then, and kept at once.
func _dare() -> void:
	if _prize == null or args.has("demo") or game.phase == "walk": return
	if _feat: ui.daring(minf(1, game.dist / Feats.goal(_feat, kind)), Feats.stands(_feat, game.hits))
	var won := _prize.dare(game.dist, game.hits)
	if won.is_empty(): return
	if not args.has("at"): store.write("noha-rewards", rewards.save())
	_sign(Feats.pending(kind, rewards)) # only one sign: it passes to the next
	_shake = 0.6
	_kick = 1
	sound.cheer()
	_vibrate([50, 60, 120])
	world.celebrate(game.speed, game.dist)
	_party = _clock + 2.6
	var g: Dictionary = Goods.LIST[won[0]]
	ui.triumph("¡Estatuilla dorada!" if g.shelf == "statue" else "¡Trofeo %s!" % g.name if g.shelf == "hall" else "¡%s es %s!" % [g.name, "tuyo" if g.him else "tuya"], Goods.picture(won[-1]))

## The achievement that the sign of the walk shows, or "" for none.
func _sign(feat: String) -> void:
	_feat = feat
	ui.dare(feat, Feats.missing(feat, kind, rewards)[-1] if feat else "", Feats.short(feat, kind) if feat else "")

## Milliseconds buzzing and quiet, in turns.
func _vibrate(pattern: Array) -> void:
	for i in pattern.size():
		if i % 2 == 0: Input.vibrate_handheld(pattern[i])
		if i < pattern.size() - 1: await get_tree().create_timer(pattern[i] / 1000.0).timeout

## Bits that fly off what she has just caught.
func _crumbs(n: int) -> void:
	for i in n: world.puff(game.x + (randf() - 0.5) * 0.6, 0.5 + randf() * 0.6, -game.dist - 0.4, 0.3, 1.8)
func _call(text: String) -> void:
	if _clock >= _party: ui.call_out(text)

func _start() -> void: _set_out(false)

## The first walk teaches how to play, and so does "Cómo jugar". Its metres are not kept, and nobody can fall.
func _teach() -> void:
	sound.start()
	_set_out(true)

## Done, or skipped: the real walk.
func _graduate() -> void:
	store.write("noha-guide", "1")
	_start()

func _learn() -> void:
	var l: Lesson = game
	ui.coach.way = l.way()
	for e in game.events:
		match e:
			"asked":
				ui.coach.ask(l.asks(), l.step_now)
				ui.hearts(game.hp) # the bone needs that half is missing
			"good":
				ui.coach.rest(true)
				if l.step_now not in [5, 6]: # those already say something of their own
					_call("¡Eso es!")
					sound.treat(1)
			"again":
				ui.coach.rest(false)
				_call("¡Otra vez!")
			"taught":
				ui.coach.bye()
				_taught = 2.6

func _set_out(lesson: bool) -> void:
	if quality and quality.rest() and not fixed: _apply(Quality.PRESETS[preset][quality.step])
	if quality: _note()
	_runs += 1
	_slow = 1
	_taught = -1
	if lesson: game = Lesson.new()
	else: game = Rules.new(kind, int(args.seed) if args.has("seed") else 1 + (int(Time.get_unix_time_from_system() * 1000) + _runs * 7919) % 100000, true)
	_flight = Flight.new()
	_record = 0 if lesson else int(args.get("record", 0)) if args.has("at") else records.best(kind)
	_beaten = false
	_prize = null if lesson else rewards.run(kind)
	world.mark(_record)
	world.reset()
	_clear()
	if _meter: _meter.clear()
	mode = "play"
	_party = 0
	ui.play(_record > 0, lesson)
	_sign("" if lesson else Feats.pending(kind, rewards))
	ui.hearts(game.hp)
	_dress()

func _clear() -> void:
	_jumped.clear()
	_dog_x = 0
	_end_t = 0
	_last_x = 0
	_press = {}
	gnome.fallen = 0
	_snap = true

## From the pause back to the start. The pause has already kept the record.
func _leave() -> void:
	mode = "menu"
	_finish(TITLE, _about(), "¡A pasear!")
	game = Rules.new("free", 5)
	_flight = Flight.new()
	world.reset()
	world.mark(0)
	_clear()
	_dog_dx = 0
	ui.menu()
	_dress()
	_listen()

func _go() -> void:
	sound.start()
	if mode == "pause":
		mode = "play"
		ui.hide_panel()
		ui.coach.visible = game is Lesson
		return
	sound.bark(0, 2) # she has seen the leash
	if store.read("noha-guide") == "" and not args.has("demo"): _teach()
	else: _start()

## The same walk from 0 m, without going through the menu: an achievement may be lost already. What the pause has kept of this one, the record and the kibble, goes back.
func _again() -> void:
	if mode != "pause": return
	if _prize and not args.has("demo"):
		_prize.undo()
		records.all[game.mode] = mini(_record, records.best(game.mode))
		if not args.has("at"):
			store.write("noha-rewards", rewards.save())
			store.write("noha-records", records.save())
	sound.start()
	_set_out(game is Lesson)

func _pause() -> void:
	if mode != "play" or game.phase == "lost": return
	mode = "pause"
	_keep()
	ui.gift(null, rewards)
	sound.pause(true)
	_swipes.clear()
	ui.coach.visible = false
	if game is Lesson: ui.panel("Pausa", "Tutorial", "Seguir", mode)
	else: ui.panel("Pausa", "%s · %d m%s" % [KINDS[kind][0], floori(game.dist), " · " + RECORD if _broke() else ""], "Seguir", mode)

## Silence with the game out of sight and in the pause, but not while the settings play their samples.
func _listen() -> void: sound.pause(_hidden or (not ui.settings_open() and mode == "pause"))

func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_RESUMED:
			if ui == null or game == null: return
			_hidden = what == NOTIFICATION_APPLICATION_PAUSED
			if _hidden: _pause()
			_listen()
		NOTIFICATION_WM_GO_BACK_REQUEST:
			if ui == null or ui.close_sheet() or game == null: return
			if mode == "play" and game.phase != "lost": _pause()
			elif mode in ["pause", "end"]: _leave()
			elif mode == "menu": get_tree().quit()

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed and mode == "play": _swipes.down(e.index, e.position)
		elif not e.pressed: _swipes.up(e.index)
	elif e is InputEventScreenDrag:
		if not _swipes.fingers.has(e.index): return
		var action := _swipes.move(e.index, e.position)
		if action and mode == "play": _press[action] = true
	elif e is InputEventKey and e.pressed and not e.echo:
		if ui.settings_open() or ui.hall_open() or ui.shop.visible or ui.choosing():
			if e.keycode == KEY_ESCAPE: ui.close_sheet()
		elif e.keycode in [KEY_P, KEY_ESCAPE]:
			if mode == "pause": _go()
			else: _pause()
		elif e.keycode == KEY_M: ui.set_sound(not sound.on)
		elif mode == "play" and KEYS.has(e.keycode): _press[KEYS[e.keycode]] = true

# ---------- one tick of rules plus acting

func _react() -> void:
	var z := -game.dist
	for e in game.events:
		match e:
			"spotted": _call(Goods.LIST[rewards.worn("prey")].spotted)
			"chase":
				_shake = 0.5
				for i in 10: world.puff(_dog_x, 0.1, z - LEAD + 0.6, 0.4, 1.6)
			"hit":
				sound.crash()
				ui.hearts(game.hp)
				gnome.hit()
				_shake = 1
				world.burst(game.x, 0.4, z - 0.3)
				ui.hurt()
				_vibrate([60])
			"creak":
				var what := _danger("").look
				sound.danger("creak" if what == "falling" else what)
			"animal": sound.danger(_danger("cross").look)
			"thud":
				var tree := _danger("")
				sound.danger("smash" if tree.type == "drop" else "thud")
				_shake = maxf(_shake, 0.45)
				for l: int in tree.lanes:
					for i in 6: world.puff(Rules.LANES[l] + (randf() - 0.5) * 1.3, 0.08, -tree.z + (randf() - 0.5), 0.5, 1.5)
			"slip":
				var on := _danger("", true)
				var d := int(signf(Rules.LANES[game.lane] - game.x))
				if d == 0: d = 1
				sound.danger({ "ice": "slide", "puddle": "splash" }.get(on.look, on.look))
				_call("¡Resbalón!" if on.type == "slip" else "¡Casi te caes!")
				_shake = 0.6
				_jolt = d * 0.6
				_pull_dir = d
				gnome.tear(d)
				_vibrate([50])
				for i in 10: world.puff(game.x + (randf() - 0.5) * 0.7, 0.06, z, 0.3, 1.6)
			"smell": if game.pieces != 1: _call("¡Último trozo!" if game.pieces else "¡Huele un hueso!")
			"piece":
				sound.treat(game.pieces)
				ui.bone(game.bone_state(), game.pieces)
				ui.swell("bone")
				_vibrate([25])
				_crumbs(6)
			"bone":
				ui.hearts(game.hp)
				sound.treat()
				_call("¡Medio corazón!")
				ui.swell("hearts")
				_vibrate([40])
				_crumbs(12)
			"boneLost":
				_call("¡Perdiste un trozo!")
				ui.lose_piece(game.pieces)
			"duck": for i in 4: world.puff(game.x + (i - 1.5) * 0.16, 0.05, z, 0.26, 0.9)
			"land": for i in 6: world.puff(game.x, 0.05, z, 0.3, 1.1)
			"pull", "feint":
				if game.yank == null:
					if e == "feint": ui.tug(0)
					continue
				sound.pull(game.yank.dir)
				if e == "feint":
					_shake = 0.3
					_call("¡Te engañó!")
				ui.tug(game.yank.dir)
			"surge":
				_shake = 0.7
				sound.bark(_dog_x * 0.3, 2)
				_call("¡Acelera!")
				for i in 12: world.puff(_dog_x, 0.1, z - LEAD + 0.5, 0.42, 1.8)
			"gear":
				_kick = 1
				_shake = maxf(_shake, 0.5)
				sound.bark(_dog_x * 0.3)
				_call("¡Más rápido!")
				for i in 12: world.puff(_dog_x, 0.1, z - LEAD + 0.5, 0.42, 1.8)
			"yank":
				ui.tug(0)
				var d := int(signf(Rules.LANES[game.lane] - game.x))
				if d == 0: d = 1
				_shake = 1
				sound.tug(d)
				_jolt = d
				_pull_dir = d
				_dog_dx += d * 6
				gnome.tear(d)
				_call("¡Tirón!")
				_vibrate([90])
				for i in 14: world.puff(game.x + (randf() - 0.5) * 0.5, 0.06, z, 0.4, 1.7)
			"held":
				ui.tug(0)
				_call("¡Lo frenaste!" if Goods.LIST[noha.breed].him else "¡La frenaste!")
			"lost":
				ui.quiet()
				_dress()
				_keep()
				_end_t = 0
				_fall = Ending.Slide.new(game.speed, Ending.drag(game.speed, game.dist, game.rows))

## The nearest danger of a type, or of those that take life when none is given, or the one he has just run into.
func _danger(type: String, hit := false) -> Rules.Row:
	var best: Rules.Row = null
	for r in game.rows:
		if not (r.hit if hit else r.told and (r.type == type or type == "" and r.type in ["fall", "roll", "drop"])): continue
		if r.type in Rules.DANGER_TYPES and (not best or absf(r.z - game.dist) < absf(best.z - game.dist)): best = r
	return best

static func _nearest(x: float) -> int:
	var best := 0
	for k in Rules.LANES.size():
		if absf(Rules.LANES[k] - x) < absf(Rules.LANES[best] - x): best = k
	return best

func _dog_plan(dt: float) -> void:
	var at := game.dist + LEAD
	var want := clampf(game.x + game.yank.dir * 1.7, -1.9, 1.9) if game.yank else game.x + (-1.05 if game.lane == 2 else 1.05) + sin(_clock * 0.9) * 0.22
	if game.stumble > 0 and not game.yank: want = clampf(Rules.LANES[game.lane] + _pull_dir * 0.4, -1.95, 1.95) # still hauling that way
	var gate := game.gate_ahead(at - 0.6)
	var left: float = (gate.z - at) / game.speed if gate else 9.0
	if left < 0.85:
		var near := _nearest(_dog_x)
		if near in gate.lanes: want = Rules.LANES[Rules.open_lane(gate.lanes, near)]
		elif gate.lanes.any(func(l: int) -> bool: return absf(want - Rules.LANES[l]) < 0.95): want = Rules.LANES[near]
		if _nearest(want) in gate.low and not _jumped.has(gate.id) and left < 0.3 and noha.y <= 0:
			_jumped[gate.id] = true
			noha.jump()
		if gate.high and left < 0.3: noha.drop()
	_dog_dx = Character.damp(_dog_dx, clampf((want - _dog_x) * 6, -7, 7), 14, dt)
	_dog_x += _dog_dx * dt

func _tick(dt: float, by_itself := false) -> void:
	if mode == "play" and game is Lesson:
		_slow = Character.damp(_slow, game.slow(), 16, dt) # it waits for him at the last moment
		if _taught > 0:
			_taught -= dt
			if _taught <= 0: _graduate()
		dt *= _slow
	_clock += dt
	if mode == "play":
		game.step(dt, game.autopilot() if (by_itself or args.has("demo")) and not _hands_off else _press)
		_press = {}
		_react()
		if game is Lesson: _learn()
		_dare()
		_overtake()
	var over := game.phase == "lost"
	var end := Ending.at(_end_t + dt - _fall.stops) if over else {}
	var tired: float = 0.45 if mode == "menu" else end.get("tired", 0.0)
	var speed := 0.0 if mode == "menu" else game.speed
	if over:
		_end_t += dt
		speed = _fall.speed_at(_end_t)
		_extra += speed * dt
	else: _extra = 0
	if not over and mode != "menu": _dog_plan(dt)
	else: _dog_dx = Character.damp(_dog_dx, 0, 6, dt)
	var dist := game.dist + _extra
	var dx := (game.x - _last_x) / dt if dt else 0.0
	_last_x = game.x

	_burst = Character.damp(_burst, 1.0 if game.phase == "chase" and game.surge > 0 else 0.0, 6, dt)
	_kick = maxf(0, _kick - dt / 1.6)
	var turned: float = end.get("turned", 0.0)
	var lead := LEAD + 0.45 * _burst - 0.5 * turned # she stretches the leash when she bolts
	noha.update(dt, 1.1 if turned > 0.02 and turned < 0.98 else speed, Vector2(_dog_x, -dist - lead), _dog_dx, turned, tired, 0.0 if over else -0.2 if mode == "menu" else clampf((_prey_x - _dog_x) * 0.3, -0.5, 0.5)) # in the menu, at whoever is playing
	mat.light_her(turned, noha.breed)
	gnome.update(dt, speed, Vector3(game.x, game.y, -dist), dx, game.duck > 0, game.yank.dir if game.yank else 0, _dog_x, over)
	# Once they stop only she is seen: the gnome is out of the picture, and what is behind her becomes one
	var close: bool = end.get("close", false)
	gnome.visible = not close and _looked == ""
	noha.visible = _looked == ""
	world.show_leash(_looked == "")
	var actors: Array[Vector3] = [Vector3(_dog_x, noha.y, -dist - lead)]
	if not close: actors.append(Vector3(gnome.position.x, game.y, -dist))
	world.update(dt, dist, game.rows, actors)
	_prey(dt, dist, over)
	sound.sing(mode != "menu" or ui.humming or ui.settings_open()) # the settings need it for their sample
	sound.frame(speed, (tired * (0.5 if mode == "end" else 1.0)) if over else 0.0, gnome, noha) # in the menu only the music plays
	world.draw_leash(gnome.hand, noha.ring, 0.26 if (over and speed < 1) or mode == "menu" else 0.16 if game.phase == "walk" else 0.015, _clock)

	if speed > 5:
		_step_side += dt * speed
		if _step_side > 2.6:
			_step_side = 0
			world.puff(_dog_x, 0.05, -dist - lead + 0.4, 0.26)
			if game.y == 0: world.puff(game.x, 0.05, -dist, 0.24)
	_shake = maxf(0, _shake - dt * 2.4)
	_view(dt, dist, speed, close)
	stage.keep(close)
	stage.frame()
	RenderingServer.global_shader_parameter_set("seconds", _clock)
	RenderingServer.global_shader_parameter_set("safe", Framing.blink(0.0 if over else game.safe, calm))
	if mode != "menu":
		ui.progress(minf(1, game.dist / _record) if _record else 0.0)
		ui.bone(game.bone_state(), game.pieces)
		ui.metres(floori(game.dist))
	if mode == "play" and end.get("done", false):
		mode = "end"
		if _broke() and not _beaten: sound.cheer() # the first one, which had no flag to pass
		_finish(Goods.LIST[noha.breed].name, "¡Al suelo! Te arrastró %d m. Tu récord: %d m." % [floori(game.dist), _record], "Intentar otra vez")

func _prey(dt: float, dist: float, over: bool) -> void:
	var s := world.prey
	for id: String in _statues: _statues[id].visible = id == _looked
	if _looked and Goods.LIST[_looked].shelf == "statue":
		s.visible = false
		if not _statues.has(_looked): _statues[_looked] = _cast(_looked)
		_statues[_looked].position = Vector3(0, 0, -dist - LEAD)
		_statues[_looked].rotation.y = sin(_clock * 0.5) * 0.5 # so that the light runs over the gold
		return
	if _looked: # in the store, in her place
		s.visible = true
		if s is Creature: s.pose(_clock, Vector3(0, 0, -dist - LEAD))
		else:
			s.position = Vector3(0, 0, -dist - LEAD)
			s.rotation = Vector3.ZERO
		return
	s.visible = mode != "menu" and not over and (game.phase == "chase" or game.t > Rules.SPOT_TIME - 0.5)
	if not s.visible: return
	var enter := smoothstep(Rules.SPOT_TIME - 0.5, Rules.WALK_TIME, game.t) if game.phase == "walk" else 1.0
	var want := _flight.aim(game, _clock, dt)
	var z := dist + LEAD + 6.5 + 2 * _burst
	var way := _flight.plan(game, z, _prey_x, want, dt)
	z = way.at
	var was := _prey_x
	_prey_x = Character.damp(_prey_x, 3.2 - 2.6 * enter if game.phase == "walk" else way.x, way.rate, dt)
	var hop: float = absf(sin(_clock * 11)) * 0.22 * (1 - way.low) * (1 - way.air) + way.lift
	if s is Creature: s.flee(_clock, Vector3(_prey_x, 0, -z), hop, way)
	else:
		s.position = Vector3(_prey_x, hop, -z)
		s.rotation = Vector3(sin(_clock * 22) * 0.2 * (1 - way.air) + way.pitch, 0, 0) # its nose goes up when it does
	if dt > 0: s.rotation.y = clampf((was - _prey_x) / dt / maxf(game.speed, 1), -0.5, 0.5) # it looks where it goes

## A golden statuette on its base.
func _cast(id: String) -> Node3D:
	var o := Node3D.new()
	add_child(o)
	world._solid(o, id + "Dog", mat.gold)
	world._solid(o, id + "Base", mat.plinth)
	return o

## In the menu and, on a phone, under the panel of the end: all of her head and chest in the room that is left, above the title or, on its side, next to it.
## The higher the panel, the lower the camera has to be to leave her above it: before going under the ground, it looks down instead. And before leaving the path, it looks more from the front.
## x, z: where she stands. way: 1 when she looks ahead, -1 when she looks back. looks: where the camera looks, as if she looked ahead. box: what has to be seen.
func _portrait(x: float, z: float, way: float, looks: Vector3, box: AABB = noha.how.seen, room := ui.room()) -> Array[Vector3]:
	var points: Array[Vector3] = []
	for px: float in [box.position.x, box.end.x]:
		for py: float in [box.position.y, box.end.y if way > 0 else noha.how.top]: # from above, the top of her head needs more room
			for pz: float in [box.position.z, box.end.z]: points.append(Vector3(px, py, pz))
	var stand := func(aside: Vector3) -> Vector3:
		var sideways := aside.cross(Vector3.UP).normalized()
		return Framing.stand_at(points, sideways, sideways.cross(aside), aside, room, camera.fov, stage.aspect())
	var at: Vector3 = stand.call(looks.normalized())
	var lowest := LOW if at.y < GROUND else GROUND
	while (at.y < lowest and looks.y > -4) or (absf(x + way * at.x) > BESIDE and looks.x > 0):
		if at.y < lowest: looks.y -= 0.05
		if absf(x + way * at.x) > BESIDE: looks.x = maxf(0, looks.x - 0.05) # more from the front
		at = stand.call(looks.normalized())
	var aside := looks.normalized()
	var out: Array[Vector3] = []
	for v: Vector3 in [at, at + aside * 3]: out.append(Vector3(x + way * v.x, v.y, z + way * v.z))
	return out

## close: after a fall, in front of her face.
func _view(dt: float, dist: float, speed: float, close: bool) -> void:
	var tall := stage.aspect() < 1
	var fast := minf(1.6, maxf(0, (speed - 4) / 16))
	var rush := maxf(_burst, sin(_kick * PI) * 0.8)
	var phone := tall or ui.size.y <= 480
	var to: Array[Vector3]
	if mode == "menu" and ui.shop.visible: to = _portrait(0, -dist - LEAD, 1, SHOWN, ANIMALS[_looked] if _looked else noha.how.seen)
	elif mode == "menu":
		var all := noha.how.seen as AABB
		if stage.aspect() < 1: all = all.expand(Vector3(all.get_center().x, 0, all.get_center().z)) # upright, down to her paws: see Screens.room()
		to = _portrait(0, -dist - LEAD, 1, GREETING, all)
	elif mode == "end" and phone: to = _portrait(_dog_x, noha.position.z, -1, LOOKING_BACK)
	elif close:
		var face: Vector3 = Vector3(_dog_x, 0, -dist - LEAD) + noha.how.face
		if tall: # far enough for her nose, which goes 1.06 m to the left as she turns, and looking a little to that side to go no further
			var half := tan(deg_to_rad(40 * 1.32) / 2) * stage.aspect() # of what is seen, for each metre away
			to = [face + Vector3(0.32, 0.02, maxf(2.5, 0.86 / half - 0.45)), face + Vector3(-0.2, -0.13, -0.45)]
		else: to = [face + Vector3(0.32, 0.02, 1.75), face + Vector3(0.05, -0.13, 0)]
	else: to = [Vector3(game.x * 0.62 + 0.2, 2.15 - 0.25 * fast + (0.5 if tall else 0.0), -dist + 3.0 + (1.1 if tall else 0.0)), Vector3(game.x * 0.72 + _dog_x * 0.2, 0.85, -dist - 3.4)]
	var free := mode == "menu" or close
	var k := 1 - exp(-9.0 * dt)
	if close: # a cut, and then it stays still: what is behind her is a picture
		_shake = 0
		_jolt = 0
	if _snap or close:
		_cam = to[0]
		_aim = to[1]
		_snap = false
	else:
		var each := Vector3(k, k, k if free else 1.0)
		_cam += (to[0] - _cam) * each
		_aim += (to[1] - _aim) * each
	var at := _cam
	if not calm:
		if _shake > 0: at += Vector3(sin(_clock * 71) * 0.07, sin(_clock * 93) * 0.06, 0) * _shake
		at.y += sin(noha.phase * TAU) * 0.018 * fast # the pull of every stride
	stage.speed = 0.0 if calm else 0.030 * fast + 0.05 * rush
	camera.look_at_from_position(at, _aim)
	_jolt = Character.damp(_jolt, 0, 6, dt)
	if not calm: camera.rotate_object_local(Vector3.BACK, -0.13 * _jolt) # the horizon tips with the pull
	var fov := 40.0 if free else 50 + (0.0 if calm else 15 * fast + 13 * rush)
	var want := minf(82, fov * 1.32) if tall else fov
	if close: camera.fov = want
	elif absf(camera.fov - want) > 0.05: camera.fov = Character.damp(camera.fov, want, 5, dt)

## Real frame times jitter by a few ms, which shows as judder at speed. This spreads the jitter out without losing time.
func _smooth(ms: float) -> float:
	if ms > 100:
		_owed = 0
		return 100
	_pace += (ms - _pace) * 0.1
	_owed += ms
	var out := maxf(0, minf(_owed + 6, _pace + (_owed - _pace) * 0.15))
	_owed -= out
	return out

func _process(_dt: float) -> void:
	var now := Time.get_ticks_usec()
	var ms := (now - _last) / 1000.0
	_last = now
	if _measuring: return
	var dt := _smooth(ms)
	if mode != "pause": _tick(dt / 1000)
	if ms < 400: _tune(ms)
	if _meter: _measured(ms)
