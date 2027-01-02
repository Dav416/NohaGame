extends SceneTree
## Plays with a finger, from the menu to the end of a run: every button, the settings, what is remembered and the back button. In five parts, to make each one short. It needs a window: without one nothing is drawn, and the load waits for that.
##   godot --path app --resolution 393x800 -s res://tests/touch.gd -- --seed=7 --fixed --quality=low --dpr=1 --part=menu     (or --part=run, or --part=lesson, or --part=shop, or --part=feats)
## The memory of this computer's game is put back at the end.

var _main: Node3D
var _ui: Screens
var _bad := 0
const KEPT := Store.FILE + ".kept"

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	# On the disk, so that nothing is lost if this is stopped halfway: the next time it is still there
	if FileAccess.file_exists(Store.FILE) and not FileAccess.file_exists(KEPT): DirAccess.rename_absolute(Store.FILE, KEPT)
	DirAccess.remove_absolute(Store.FILE)
	var run := "--part=run" in OS.get_cmdline_user_args()
	var lesson := "--part=lesson" in OS.get_cmdline_user_args()
	if run: Store.new().write("noha-guide", "1")
	elif "--part=feats" in OS.get_cmdline_user_args(): Store.new().write("noha-guide", "1")
	elif "--part=shop" in OS.get_cmdline_user_args():
		Store.new().write("noha-guide", "1")
		Store.new().write("noha-rewards", "{\"treats\":10500}")
	elif not lesson: Store.new().write("noha-muted", "1")
	root.size = Vector2i(393, 800)
	_main = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(_main)
	for i in 400:
		await process_frame
		await _wait(0.1)
		if _main.is_processing() and _main.mode == "menu" and _main.ui._ready_now: break
	_ui = _main.ui
	await _wait(0.2)
	if not _ui._ready_now: _is("the game loads", false)
	elif run: await _play()
	elif lesson: await _learn()
	elif "--part=shop" in OS.get_cmdline_user_args(): await _buy()
	elif "--part=feats" in OS.get_cmdline_user_args(): await _win()
	else: await _menu()
	_main.queue_free()
	DirAccess.remove_absolute(Store.FILE)
	if FileAccess.file_exists(KEPT): DirAccess.rename_absolute(KEPT, Store.FILE)
	print("PASS" if _bad == 0 else "FAIL %d" % _bad)
	quit(_bad)

func _menu() -> void:
	_is("starts in the menu", _main.mode == "menu" and _ui._panel.visible)
	for wide: Vector2i in [Vector2i(800, 360), Vector2i(320, 640), Vector2i(393, 800)]:
		root.size = wide
		await _wait(0.3)
		var seen := _ui._more.filter(func(t: Look.Tap) -> bool: return t.visible)
		var fits := seen.size() == 4 and seen.all(func(t: Look.Tap) -> bool: return t.icon != null and t.accessibility_name != "" and minf(t.size.x, t.size.y) >= 44 and t.words.across(t.words.text) <= t.size.x and t.position.y == seen[0].position.y and t.position.y >= _ui._go.position.y + _ui._go.size.y and _ui.get_global_rect().grow(0.5).encloses(t.get_global_rect()))
		_is("its places are pictures in one row, with room for a finger, in %d x %d" % [wide.x, wide.y], fits)
	var safe := true # Godot reads one frame past the end of a loop, and Android closes the app for it
	for p: AudioStreamPlayer in _main.sound._loops.values():
		var s: AudioStreamWAV = p.stream
		safe = safe and s.loop_mode == AudioStreamWAV.LOOP_FORWARD and s.data.size() / 2 > s.loop_end
	_is("every sound that repeats has something after its end", safe)
	_is("silence is remembered, and its volumes look off", not _main.sound.on and not _ui._switch.on and _ui._volumes.modulate.a < 0.5)
	_ui.set_sound(true)
	_is("the menu says only the name of the game, drawn, and the mode", _ui._logo.visible and not _ui._title.visible and not _ui._text.visible and _ui._pick.words.text == "Libre · Normal" and _ui._purse.visible and _ui._purse.words.text == "0")
	await _tap(_ui._pick)
	_is("the mode opens its page", _ui.choosing())
	_is("where the two are seen, side by side", _ui._modes._options.values().all(func(t: Look.Tap) -> bool: return t.icon != null))
	await _tap(_ui._modes, Vector2(0.75, 0.5))
	_is("the other mode is chosen and remembered", _main.kind == "competitive" and _main.store.read("noha-mode") == "competitive")
	_is("the panel tells about it", _ui.choosing() and _ui._text.text.contains("Se acelera") and _ui._pick.words.text == "Competitivo")
	_is("it has no levels", not _ui._levels.visible)
	await _tap(_ui._modes, Vector2(0.15, 0.5))
	_is("the free mode has three, and starts in the normal one", _main.kind == "free" and _ui._levels.visible and _ui._levels.value == "free")
	for wide: Vector2i in [Vector2i(800, 360), Vector2i(320, 640), Vector2i(393, 800)]:
		root.size = wide
		await _wait(0.3)
		var all := [_ui._modes, _ui._levels, _ui._out] + _ui._modes._options.values() + _ui._levels._options.values()
		_is("everything fits in its page in %d x %d" % [wide.x, wide.y], all.all(func(o: Control) -> bool: return _ui.get_global_rect().grow(0.5).encloses(o.get_global_rect())) and _ui._choice.body.custom_minimum_size.y <= _ui._choice.scroll.size.y + 0.5 and _ui._modes._options.values().all(func(t: Look.Tap) -> bool: return t.words.across(t.words.text) <= t.size.x))
	await _tap(_ui._levels, Vector2(0.9, 0.5))
	_is("a level is chosen and remembered", _main.kind == "hard" and _main.store.read("noha-mode") == "hard" and _ui._text.text.contains("menos respiro"))
	await _tap(_ui._modes, Vector2(0.75, 0.5))
	await _tap(_ui._modes, Vector2(0.15, 0.5))
	_is("it is still there after looking at the other mode", _main.kind == "hard")
	await _tap(_ui._levels, Vector2(0.1, 0.5))
	_is("the easy one tells what it gives", _main.kind == "easy" and _ui._text.text.contains("Solo da croquetas"))
	await _tap(_ui._modes, Vector2(0.75, 0.5))
	_back()
	_is("the back button closes its page, not the game", not _ui.choosing() and _main.mode == "menu" and _main.kind == "competitive")
	await _tap(_ui._pick)
	_finger(Vector2(200, 60), true)
	_finger(Vector2(200, 60), false)
	await _wait(0.1)
	_is("and so does touching outside", not _ui.choosing() and _main.mode == "menu")
	await _tap(_ui._more[0])
	_is("how to play is a walk that teaches", _main.mode == "play" and _main.game is Lesson and _ui.coach.visible)
	_back()
	await _tap(_ui._more[2])
	_is("and can be left, back to the name of the game", _main.mode == "menu" and not _ui.coach.visible and _ui._title.text == "¡Vamos, Noha!")
	await _tap(_ui._purse)
	_is("the kibble leads to the store", _ui.shop.visible and not _ui._purse.visible)
	_back()
	await _tap(_ui._pick)
	await _tap(_ui._out)
	_is("a walk starts from the page of the modes", not _ui.choosing() and _main.mode == "play" and not _ui._purse.visible)
	_back()
	await _tap(_ui._more[2])
	await _tap(_ui._more[3])
	_is("the hall opens, with nothing won", _ui.hall_open() and not _ui._hall._blocks.free[2][0].won and _ui._hall._have.text.contains(" 0 "))
	await _tap(_ui._hall._blocks.free[2][8])
	_is("a trophy is seen up close, with what it gives", _ui._hall._near.visible and _ui._hall._near_words[0].text == "Trofeo de 7500 m" and _ui._hall._near_words[1].text.contains("1500 croquetas") and not _ui._hall._near_words[1].text.contains("difícil"))
	_back()
	var rare: Array = _ui._hall._rare[2]
	_ui._hall._look_at(rare[0], "")
	_is("the Phoenix tells its three goals and what it gives", _ui._hall._near_words[0].text == "Trofeo Fénix" and _ui._hall._near_words[1].text == Goods.asks("phoenix"))
	_ui._hall._look_at(rare[1], "")
	_is("the surprise keeps its name, and tells how it is won", _ui._hall._near_words[0].text == "Logro sorpresa" and not (_ui._hall._near_words[1].text + rare[1].accessibility_name).contains("Aurora") and _ui._hall._near_words[1].text.contains("sin perder vida"))
	_is("the Phoenix is larger than the others", rare[0].size.y > _ui._hall._blocks.free[2][0].size.y + 40)
	_back()
	_is("the back button puts it away first", not _ui._hall._near.visible and _ui.hall_open())
	_back()
	_is("and the back button closes it, not the game", not _ui.hall_open() and _main.mode == "menu")
	await _tap(_ui._more[1])
	_is("the settings open", _ui.settings_open())
	var slide: Control = _ui._rows["music"][1]
	await _drag(slide, Vector2(0.65, 0.5), Vector2(0.2, 0.5))
	var v: float = _ui._mixer.volume("music")
	_is("a slider follows the finger (%d%%)" % v, v > 5 and v < 50)
	_is("and is remembered", Mixer.new(_main.store.read("noha-sound")).volume("music") == v)
	await _tap(_ui._rows["music"][3])
	_is("one sound is muted", _ui._mixer.gain("music") == 0)
	await _tap(_ui._heads[0][1])
	_is("a whole section is muted", _ui._mixer.gain("barks") == 0 and _ui._mixer.gain("panting") == 0)
	await _tap(_ui._heads[0][1])
	_is("and heard again", _ui._mixer.gain("barks") > 0 and _ui._mixer.gain("panting") > 0)
	await _tap(_ui._switch, Vector2(0.9, 0.5))
	_is("all the sound is off", not _main.sound.on and _main.store.read("noha-muted") == "1")
	await _tap(_ui._defaults)
	_is("the defaults come back", _main.sound.on and _ui._mixer.volume("music") == 100 and _ui._mixer.gain("music") > 0 and _main.store.read("noha-muted") == "")
	_back()
	_is("the back button closes the settings, not the game", not _ui.settings_open() and _main.mode == "menu")
	var before := _ui.humming
	await _tap(_ui._tune)
	var middle := _ui.humming
	await _tap(_ui._tune)
	_is("the speaker of the menu turns the music off and on", middle != before and _ui.humming == before)

## How many drawings of letters there are, of every size and thickness.
func _letters() -> int:
	var server := TextServerManager.get_primary_interface()
	var n := 0
	for f: RID in Look.font(800).get_rids():
		for s: Vector2i in server.font_get_size_cache_list(f): n += server.font_get_glyph_list(f, s).size()
	return n

## The first time: every gesture of the tutorial, made with a finger when the time slows down.
func _learn() -> void:
	await _tap(_ui._go)
	_is("the first walk teaches", _main.game is Lesson and _ui.coach.visible and not _ui._metres.visible)
	var asked: Array[String] = []
	var from := Time.get_ticks_msec()
	while _main.game is Lesson and Time.get_ticks_msec() - from < 80000:
		await process_frame
		if not _main.game is Lesson: break
		var l: Lesson = _main.game
		var what := l.asks()
		if what == "": continue
		if asked.is_empty() or asked[-1] != what:
			asked.append(what)
			if what == "jump":
				_main._pause()
				_is("the pause hides the words", _main.mode == "pause" and not _ui.coach.visible and _ui._text.text == "Tutorial")
				_is("and the tutorial can start again too", _ui._again.visible)
				await _tap(_ui._go)
				_is("and they come back", _main.mode == "play" and _ui.coach.visible)
		if what in ["left", "right"] or l.slow() < 1:
			await _swipe(Vector2(200, 480), { "jump": Vector2(3, -90), "duck": Vector2(3, 90) }.get(what, Vector2(90 * l.way(), 4)))
	_is("it taught everything", asked.size() == Lesson.STEPS.size())
	_is("and then the real walk starts, from 0 m", _main.mode == "play" and not _main.game is Lesson and _main.game.dist < 20 and _ui._metres.visible and not _ui.coach.visible)
	_is("it is remembered", _main.store.read("noha-guide") == "1")
	_is("and gave no metres and no kibble", _main.records.best("free") == 0 and _main.rewards.treats == 0)
	_back()
	await _tap(_ui._more[2])
	await _tap(_ui._go)
	_is("the next walk is a usual one", not _main.game is Lesson)
	_back()
	await _tap(_ui._more[2])
	await _tap(_ui._more[0])
	await _tap(_ui.coach._skip)
	_is("the tutorial can be skipped", _main.mode == "play" and not _main.game is Lesson)

func _play() -> void:
	_main.sound.start()
	var heard := _barks()
	await _tap(_ui._go)
	_is("she barks for joy on setting out", _barks() - heard == 2)
	_is("goes out for a walk", _main.mode == "play" and _ui._hud.visible and not _ui._panel.visible)
	var made := _letters()
	for said in Screens.SAID.split("! "):
		_ui.call_out(said.trim_suffix("!") + "!")
		await process_frame
	_ui.triumph(_main.RECORD)
	for i in 3: await process_frame
	_is("no letter is made in the middle of a run (%d more)" % (_letters() - made), _letters() == made)
	_ui.quiet()
	_ui._triumph.visible = false
	await _wait(4.5)
	var lane: int = _main.game.lane
	await _swipe(Vector2(200, 500), Vector2(-90 if lane > 0 else 90, 4))
	_is("a swipe changes lane", _main.game.lane != lane)
	await _swipe(Vector2(200, 500), Vector2(3, -90))
	_is("a swipe up jumps", _main.game.y > 0 or _main.game.vy != 0)
	await _tap(_ui._pause_button)
	var dist: float = _main.game.dist
	_is("no trophies in the pause, where there is no room", not _ui._more[3].visible)
	_is("the pause opens", _main.mode == "pause" and _ui._panel.visible and _ui._more[2].visible and not _ui._pick.visible)
	await _wait(0.4)
	_is("and time stops", _main.game.dist == dist)
	heard = _barks()
	await _tap(_ui._go)
	_is("she does not bark for going on", _barks() - heard == 1)
	await _wait(0.3)
	_is("and goes on", _main.mode == "play" and _main.game.dist > dist)
	_back()
	_is("the back button pauses", _main.mode == "pause")
	_main._leave()
	_main._start()
	_main._record = 100
	_main.records.all[_main.kind] = 100
	var had: int = _main.rewards.treats
	var medals: Dictionary = _main.rewards._won.duplicate()
	while _main.game.phase == "walk": _main._tick(1 / 60.0)
	_main.game._take_hit()
	_main.game.dist = 260 # with a record, and a medal
	_main._pause()
	_is("the pause keeps what there is, in case the game is closed", _main.rewards.treats > had and _main.records.best(_main.kind) == 260)
	var level: String = _main.kind
	_is("the pause can start the walk again, apart from going on and leaving", _ui._again.visible and not _ui._again.get_global_rect().intersects(_ui._go.get_global_rect()) and not _ui._again.get_global_rect().intersects(_ui._more[2].get_global_rect()))
	_is("as a picture in the row of the others: only going on is a button with words", _ui._again.icon != null and _ui._again.position.y == _ui._more[1].position.y and not _ui._again.get_global_rect().intersects(_ui._more[1].get_global_rect()) and _ui._again.words.across("Sí, reiniciar") <= _ui._again.size.x)
	var place: Rect2 = _ui._go.get_global_rect()
	var halted: float = _main.game.dist
	await _tap(_ui._again)
	_is("the answer is a button as large as the other, below it", _ui._again.box != null and _ui._again.size.is_equal_approx(_ui._go.size) and _ui._again.position.y >= _ui._go.position.y + _ui._go.size.y and _ui._again.words.across("Sí, reiniciar") + 50 <= _ui._again.size.x)
	_is("it asks first, with going back where going on was", _main.mode == "pause" and _ui._title.text == "¿Reiniciar?" and _ui._go.words.text == "Volver" and _ui._go.get_global_rect().is_equal_approx(place) and not _ui._more[2].visible)
	await _tap(_ui._again)
	_is("two quick touches do not answer", _main.mode == "pause" and _main.game.dist == halted)
	_back()
	_is("the back button returns to the pause", _main.mode == "pause" and _ui._title.text == "Pausa" and _ui._more[2].visible and _ui._again.words.text == "Reiniciar")
	await _tap(_ui._again)
	await _tap(_ui._go)
	_is("so does the big button, with everything as it was", _main.mode == "pause" and _ui._title.text == "Pausa" and _ui._go.words.text == "Seguir" and _ui._more[1].visible and _ui._more[2].visible and _ui._again.icon != null and _ui._again.box == null and _ui._again.position.y == _ui._more[1].position.y)
	await _tap(_ui._go)
	_is("touching it twice does not go on with the walk", _main.mode == "pause")
	await _wait(0.6)
	await _tap(_ui._go)
	_is("touched by mistake, the walk goes on", _main.mode == "play" and _main.game.dist >= halted and _main.game.hp < 6)
	_main._pause()
	_is("and the next pause is the usual one", _ui._title.text == "Pausa" and _ui._again.words.text == "Reiniciar")
	await _tap(_ui._again)
	await _wait(0.6)
	await _tap(_ui._again)
	_is("from 0 m, with every heart and at the same level", _main.mode == "play" and _main.game.dist < 20 and _main.game.hp == 6 and _main.kind == level and _main.game.mode == level and not _ui._panel.visible and _ui._hud.visible)
	_is("with sound", not _main.sound.paused)
	var disk := Rewards.new(_main.store.read("noha-rewards"))
	_is("without the kibble, the medals nor the record of the walk he gives up, here and on the disk", _main.rewards.treats == had and disk.treats == had and _main.rewards._won == medals and disk._won == medals and _main.records.best(level) == 100 and Records.new(_main.store.read("noha-records")).best(level) == 100 and _main._record == 100)
	_back()
	await _tap(_ui._more[2])
	_is("leaves to the menu", _main.mode == "menu" and not _ui._hud.visible)
	await _tap(_ui._go)
	var sliding := false # he is seen while she drags him
	var from := Transform3D()
	var stirred := 0
	var edge := 1.0
	for i in 6000: # nobody helps him: he falls
		_main._tick(1 / 60.0)
		if _main.game.phase == "lost" and not _main.stage.kept: sliding = _main.gnome.visible
		if _main.mode == "end": break
		if not _main.stage.kept: continue
		var nose: Vector3 = _main.noha.place("head", Vector3(0, _main.noha.rest["head"].y, -1.05))
		edge = minf(edge, _main.camera.unproject_position(nose).x / _main.camera.get_viewport().get_visible_rect().size.x)
		if from == Transform3D(): from = _main.camera.global_transform
		elif not from.is_equal_approx(_main.camera.global_transform): stirred += 1
	_is("the camera cuts to her and stays still, so that what is behind is a picture", from != Transform3D() and stirred == 0)
	_is("her nose never leaves the screen while she turns (%.2f)" % edge, edge > 0.02)
	_is("with every pixel of the screen, drawn once", _main.stage.kept and _main.stage.scenery.size == _main.stage._size and _main.stage.scenery.render_target_update_mode == SubViewport.UPDATE_ONCE)
	_is("the gnome is only seen while she drags him", sliding and not _main.gnome.visible and _main.noha.visible)
	await _wait(0.2)
	_is("falls, and the panel comes", _main.mode == "end" and _ui._panel.visible and _ui._record)
	_is("no starting again there: the big button does it", not _ui._again.visible)
	_is("and nothing of the walk stays over the dog: hearts, metres, bar nor pause", not _ui._hud.visible)
	_is("after the fall both have all their detail", _wears(_main.noha, "full") and _wears(_main.gnome, "full"))
	var look: String = _main._look
	_main._look = "normal"
	_main._dress()
	_is("and in medium only Noha, who is the one seen up close", _wears(_main.noha, "full") and _wears(_main.gnome, "matte"))
	_main._look = look
	_main._dress()
	var framed := ""
	var was: Noha = _main.noha
	for breed: String in Noha.BREEDS: # with a record and its medals the panel leaves less room, and the camera went under the ground to fit her in it
		if _main._dogs.has(breed): _main.noha = _main._dogs[breed]
		else: _main.noha = Noha.new((load("res://assets/rigs.json") as JSON).data[Noha.BREEDS[breed].parts], _main.mat, breed)
		for top: float in [0.58, 0.5, 0.42, 0.33, 0.25, 0.2]: # where the panel starts, from the top of the screen
			for x: float in Rules.LANES:
				var seen: Array[Vector3] = _main._portrait(x, 0, -1, _main.LOOKING_BACK, _main.noha.how.seen, { "left": -0.9, "right": 0.9, "bottom": 1 - 2 * top, "top": 0.9 })
				if seen[0].y < 0.1 or absf(seen[0].x) > 2.71: framed += " %s %.2f: %.2f m high, %.2f aside" % [breed, top, seen[0].y, seen[0].x]
		if not _main._dogs.has(breed): _main.noha.free()
	_main.noha = was
	_is("the camera of the end never goes under the ground, nor out of the path" + framed, framed == "" and _main.camera.global_position.y >= 0.1)
	_is("the record is remembered", Records.new(_main.store.read("noha-records")).best("free") == floori(_main.game.dist))
	var kept := Rewards.new(_main.store.read("noha-rewards"))
	_is("the big letters say the record, in gold and in one line", _ui._title.text == "¡Nuevo récord!" and _ui._title.gold and _ui._title._lines.size() == 1 and _ui._title.across(_ui._title.text) <= _ui.size.x and _ui._text.text.begins_with("Llegaste a"))
	_is("and not the name of the dog, nor a second coin over her", _ui._title.visible and not _ui._logo.visible and not _ui._triumph.visible)
	_ui.panel(Goods.LIST[_main.noha.breed].name, "", "Intentar otra vez", "end")
	_is("without a record it is who was walked, in a drawing like that of the menu", _ui._logo.visible and _ui._drawn == "name_" + _main.noha.breed and not _ui._title.visible)
	_ui.panel("¡Nuevo récord!", "Llegaste a %d m." % floori(_main.game.dist), "Intentar otra vez", "end", true)
	_is("no number is apart from its metres", Array(_ui._text._lines).all(func(l: String) -> bool: return not l.begins_with("m.")))
	_is("the kibble of the run is shown and remembered", _ui._gift.visible and kept.treats == _main.rewards.treats and kept.treats >= _main._prize.earned() and _main._prize.metres_pay == floori(_main.game.dist / 10))
	_is("and its medals", kept.has("free", 250) == (_main.game.dist >= 250) and _ui._gift_won.size() == _main._prize.won.size())
	_is("everything fits in the panel", _ui._go.position.y > _ui._gift.position.y + _ui._gift.size.y)
	var lots := Rewards.new("") # as many prizes as a walk can give, with a record
	var run := lots.run("hard")
	run.reach(15000)
	run.dare(2000, 0)
	var usual := root.size
	for wide: Vector2i in [Vector2i(800, 360), Vector2i(640, 360), Vector2i(360, 640), Vector2i(393, 800)]:
		root.size = wide
		await _wait(0.3)
		_ui.triumph("¡Loki es tuyo!", Goods.picture("loki"))
		_ui.gift(run, lots)
		_ui.panel("¡Nuevo récord!", "Llegaste a 15000 m. Superaste tu récord de 14000 m.", "Intentar otra vez", "end", true)
		await _wait(0.1)
		var last: Rect2 = _ui._more[0].get_global_rect()
		_is("with every prize nothing is cut nor over the dog, at %s (from %d to %d of %d)" % [wide, _ui._title.get_global_rect().position.y, last.end.y, _ui.size.y], last.end.y <= _ui.size.y and _ui._title.get_global_rect().position.y >= 0 and not _ui._triumph.visible)
	root.size = usual
	await _wait(0.3)
	_ui.gift(_main._prize, _main.rewards)
	_ui.panel("¡Nuevo récord!", "Llegaste a %d m." % floori(_main.game.dist), "Intentar otra vez", "end", true)
	await _wait(0.1)
	await _tap(_ui._go)
	_is("another try, now with something to beat", _main.mode == "play" and _ui._hud.visible and _ui._bar.visible and _main.game.hp == 6)
	_main._tick(1 / 60.0)
	_is("with the gnome back and the scenery alive", _main.gnome.visible and not _main.stage.kept and _main.stage.scenery.render_target_update_mode == SubViewport.UPDATE_ALWAYS)
	for i in 6000: # and falls again
		_main._tick(1 / 60.0)
		if _main.mode == "end": break
	await _wait(0.2)
	_back()
	_is("the back button leaves from there too", _main.mode == "menu")
	_main._tick(1 / 60.0)
	_is("and the menu has both of them and a living scenery", _main.gnome.visible and not _main.stage.kept)
	_ui.calm = true # for whoever asked for less motion
	_ui.call_out("¡Una ardilla!")
	await _wait(1.6)
	_is("a call goes away without motion too", not _ui._call.visible)
	_ui.calm = false

## The store and the collection, from the menu and from the end of a walk.
func _buy() -> void:
	var shop := _ui.shop
	var orange := Materials.linear(Goods.LIST.orange.color)
	var dyed := func(id: String) -> bool: return [_main.mat.vest, _main.mat.matte(_main.mat.vest), _main.mat.light(_main.mat.vest)].all(func(m: ShaderMaterial) -> bool: return m.get_shader_parameter("color") == Materials.linear(Goods.LIST[id].color))
	var straps := func(id: String) -> bool: return [_main.mat.strap, _main.mat.matte(_main.mat.strap), _main.mat.light(_main.mat.strap)].all(func(m: ShaderMaterial) -> bool: return m.get_shader_parameter("color") == Materials.linear(Goods.trim(id)))
	var scarf := func() -> bool: return _main.noha._parts.any(func(p: Array) -> bool: return p[1] == Shapes.get_mesh("dogScarf") and p[0].visible)
	var kept := func() -> Rewards: return Rewards.new(_main.store.read("noha-rewards"))
	_is("before buying she wears her own things", dyed.call("orange") and not scarf.call() and _main.world.prey == _main.world.squirrel)
	await _tap(_ui._more[4])
	_is("the store opens over the menu", shop.visible and not _ui._panel.visible and not _ui._tune.visible and shop._have.text == Rewards.number(10500))
	_is("and sells only what has a price", not shop._tiles.orange.visible and shop._tiles.blue.visible and not shop._tiles.fox.visible)
	await _tap(shop._tiles.green)
	_is("she tries it on before he buys it", dyed.call("green") and not _main.rewards.owns("green") and shop._act.words.text == "Comprar por 800")
	await _tap(shop._tiles.teal)
	_is("the newer ones have straps of another colour", dyed.call("teal") and straps.call("teal") and Goods.trim("teal") != Goods.trim("green"))
	await _tap(shop._tiles.green)
	_is("which go back to black with the others", dyed.call("green") and straps.call("green"))
	for wide: Vector2i in [Vector2i(800, 360), Vector2i(320, 640), Vector2i(393, 800)]:
		root.size = wide
		await _wait(0.3)
		var inside := func(o: Control) -> bool: return shop.get_global_rect().grow(0.5).encloses(o.get_global_rect())
		_is("the whole shelf fits in %d x %d" % [wide.x, wide.y], ([shop._views, shop._shelves, shop._act, shop._done] + Goods.on("harness", true).map(func(id: String) -> Control: return shop._tiles[id])).all(inside))
	await _tap(shop._done)
	_is("leaving without buying takes it off", not shop.visible and _ui._panel.visible and dyed.call("orange") and _main.rewards.treats == 10500)
	await _tap(_ui._more[4])
	await _tap(shop._tiles.violet)
	await _tap(shop._act)
	_is("buying pays, and she keeps it on", _main.rewards.treats == 9700 and dyed.call("violet") and shop._act.words.text == "En uso" and shop._act.disabled)
	_is("it is on the disk at once", kept.call().treats == 9700 and kept.call().worn("harness") == "violet")
	await _tap(shop._act)
	_is("a second tap does not pay again", _main.rewards.treats == 9700)
	await _tap(shop._shelves, Vector2(0.5, 0.5))
	_is("the clothes have a shelf", shop.shelf == "clothes" and scarf.call())
	await _tap(shop._act)
	_is("the scarf is bought", _main.rewards.treats == 7700 and scarf.call() and shop._act.words.text == "Quitar")
	await _tap(shop._act)
	_is("and can be taken off", not scarf.call() and kept.call().worn("clothes") == "" and kept.call().owns("scarf") and shop._act.words.text == "Usar")
	await _tap(shop._act)
	_is("and put on again, for nothing", scarf.call() and _main.rewards.treats == 7700)
	await _tap(shop._shelves, Vector2(0.9, 0.5))
	await _wait(0.1)
	_is("an animal is seen instead of her", shop.shelf == "prey" and _main.world.prey is Creature and _main.world.prey.visible and not _main.noha.visible and not _main.gnome.visible)
	_main.rewards.treats = 7999
	shop._show()
	await _tap(shop._act)
	_is("one piece short it is not sold", shop._act.disabled and shop._act.words.text == "Te faltan 1" and not _main.rewards.owns("fox") and _main.rewards.treats == 7999)
	await _tap(shop._views, Vector2(0.8, 0.5))
	_is("the collection has what is his, with what is missing in the dark", shop._tiles.squirrel.visible and shop._tiles.fox.visible and not shop._tiles.fox._his and not shop._tiles.fox._selling)
	await _tap(shop._tiles.fox)
	await _tap(shop._act)
	_is("and leads to the store", shop._views.value == "shop" and shop.chosen == "fox")
	_main.rewards.treats = 8000
	shop._show()
	await _tap(shop._act)
	_is("with all of it, the fox is his", _main.rewards.treats == 0 and _main.rewards.worn("prey") == "fox")
	_back()
	await _wait(0.1)
	_is("the back button closes the store, not the game", not shop.visible and _main.mode == "menu" and _main.noha.visible and _main.gnome.visible and not _main.world.prey.visible)
	await _tap(_ui._go)
	for i in 600:
		_main._tick(1 / 60.0)
		if _main.game.phase == "chase": break
	_is("and she chases it", _main.world.prey is Creature and _main.world.prey.visible and not _main.world.squirrel.visible and _ui._call.text == "¡Un zorro!")
	_is("with everything on", dyed.call("violet") and scarf.call())
	_main._pause()
	_is("no store in the pause", not _ui._more[4].visible)
	await _tap(_ui._go)
	for i in 9000:
		_main._tick(1 / 60.0)
		if _main.mode == "end": break
	await _wait(0.2)
	var treats: int = _main.rewards.treats
	await _tap(_ui._more[4])
	await _wait(0.1)
	_is("it opens from the end of a walk too", shop.visible and _main.mode == "menu" and not _main.stage.kept and shop._have.text == Rewards.number(treats))
	await _tap(shop._views, Vector2(0.8, 0.5))
	await _tap(shop._tiles.orange)
	await _tap(shop._act)
	await _tap(shop._done)
	_is("coming back from the store is the start, not the end of that walk", _home.call())
	_is("her first harness is worn again", dyed.call("orange") and _main.mat.vest.get_shader_parameter("color") == orange and kept.call().worn("harness") == "orange" and kept.call().owns("violet"))

## The achievements: the sign of the walk, what they give, and the collection.
func _win() -> void:
	var shop := _ui.shop
	var kept := func() -> Rewards: return Rewards.new(_main.store.read("noha-rewards"))
	var walk := func(mode: String, metres: float) -> void:
		if _main.mode != "menu": _back()
		_main.kind = mode
		_main._start()
		for i in 1200: # until she pulls
			_main._tick(1 / 60.0)
			if _main.game.phase == "chase": break
		_main.game.dist = metres
	walk.call("free", 1300)
	_main._tick(1 / 60.0)
	_is("the normal level has no achievement and no sign", not _ui._feat.visible and not _main.rewards.owns("loki"))
	walk.call("hard", 950)
	_is("the hard one shows what can be won", _ui._feat.visible and _ui._feat_gives == "loki" and _ui._feat_stands)
	_main.game._take_hit()
	_main._tick(1 / 60.0)
	_is("the first blow takes the sign away", not _ui._feat_stands)
	_main.game.hp = 6 # a bone
	_main.game.dist = 1300
	_main._tick(1 / 60.0)
	_is("and a bone does not bring it back", not _main.rewards.owns("loki") and not _ui._feat_stands)
	_main._pause()
	await _tap(_ui._again)
	await _wait(0.6)
	await _tap(_ui._again)
	_is("starting again from the pause does", _ui._feat.visible and _ui._feat_gives == "loki" and _ui._feat_stands and _main.game.mode == "hard" and _main.game.dist < 20)
	walk.call("hard", 1010)
	_main._record = 1011 # passed while Loki is being celebrated
	_main._beaten = false
	_main._tick(1 / 60.0)
	_is("without a blow Loki is won, there and then", _main.rewards.owns("loki") and not _main.rewards.owns("gold_loki") and _main._prize.given == ["loki"])
	_is("it is celebrated, and the sign passes to the surprise, without its name", _ui._triumph_words.text == "¡Loki es tuyo!" and _ui._feat.visible and _ui._feat_gives == "aurora" and _ui._feat_says == "2000 m sin golpes")
	_is("it is on the disk before the walk ends", kept.call().owns("loki"))
	for i in 200: # without falling
		_main.game.hp = 6
		_main._tick(1 / 60.0)
		if _main._beaten: break
	_is("a record passed meanwhile waits, and its confetti falls where he is", _main._beaten and absf(-_main.world._party_from - _main.game.dist) < 2 and _main.game.dist > 1020)
	_is("she goes on walking", _main.noha.breed == "noha" and kept.call().worn("breed") == "noha")
	walk.call("hard", 2010)
	_main._tick(1 / 60.0)
	_is("the Aurora is won, and the sign goes", _ui._triumph_words.text == "¡Trofeo Aurora!" and _ui._triumph_shows == "trophy_aurora" and not _ui._feat.visible and kept.call().owns("aurora"))
	walk.call("free", 18010)
	_main.game._take_hit()
	_main._tick(1 / 60.0)
	_is("the Phoenix is won in the normal level, also with a blow", _ui._triumph_words.text == "¡Trofeo Fénix!" and kept.call().owns("phoenix"))
	_back()
	await _wait(0.1)
	_ui.open_hall()
	await _wait(0.1)
	_is("and both are seen in the hall", _ui._hall._rare[0].text == "Especiales · 2 de 2" and _ui._hall._rare[2][1].title() == "Trofeo Aurora" and kept.call().has("free", 15000))
	_back()
	walk.call("hard", 1300)
	_is("once all is won, the hard one has no sign", not _ui._feat.visible)
	_main.rewards._owned.erase("loki")
	_main.rewards._owned.erase("aurora")
	walk.call("competitive", 1010)
	_is("with nothing won, the sign starts with Loki", _ui._feat_gives == "loki")
	_main._tick(1 / 60.0)
	_is("once he is won, it passes to the statuette", _main._prize.given == ["loki"] and _ui._feat.visible and _ui._feat_gives == "gold_loki" and _ui._feat_stands and not _main.rewards.owns("gold_loki"))
	_main._tick(1 / 60.0)
	_is("with what is done already", absf(_ui._feat_done - 0.81) < 0.01)
	_main.game.safe = 0
	_main.game._take_hit()
	_main.game.dist = 1300
	_main._tick(1 / 60.0)
	_is("and a blow then loses only the statuette", not _ui._feat_stands and _main.rewards.owns("loki") and not _main.rewards.owns("gold_loki"))
	walk.call("competitive", 1260)
	var had: int = _main.rewards.treats
	_is("the competitive one still has the statuette", _ui._feat.visible and _ui._feat_gives == "gold_loki")
	_main._tick(1 / 60.0)
	_is("and it is won", _main.rewards.owns("gold_loki") and _main._prize.given == ["gold_loki"] and _ui._triumph_words.text == "¡Estatuilla dorada!" and kept.call().owns("gold_loki"))
	_is("with its kibble, on the disk too", _main.rewards.treats >= had + 1000 and kept.call().treats >= had + 1000)
	for i in 9000:
		_main._tick(1 / 60.0)
		if _main.mode == "end": break
	await _wait(0.2)
	_is("the end tells it", _ui._gift.visible and _ui._gift_words[1].text.contains("Loki de oro") and _main._prize.earned() >= 1000)
	await _tap(_ui._more[4])
	await _wait(0.1)
	_is("the store does not sell breeds nor statuettes", shop.visible and shop._shelves.only == ["harness", "clothes", "prey"])
	await _tap(shop._views, Vector2(0.8, 0.5))
	_is("the collection has both", shop._shelves.only == ["breed", "harness", "clothes", "prey", "statue"])
	shop._open_shelf("breed")
	await _tap(shop._tiles.loki)
	_is("Loki is seen in her place", _main.noha.breed == "loki" and _main.noha.visible and not _main._dogs.noha.visible and shop._act.words.text == "Usar")
	await _tap(shop._act)
	_is("and chosen", kept.call().worn("breed") == "loki" and shop._act.words.text == "En uso")
	shop._open_shelf("statue")
	await _tap(shop._tiles.gold_loki)
	await _wait(0.1)
	_is("the statuette is seen alone", _main._statues.gold_loki.visible and not _main.noha.visible and not _main.gnome.visible and shop._act.disabled)
	await _tap(shop._done)
	await _wait(0.1)
	_is("and goes away with the store", not _main._statues.gold_loki.visible and _main.noha.visible and _main.noha.breed == "loki")
	_is("with another dog, the end of the walk of the one before is gone", _home.call())
	_main.rewards.wear("scarf")
	walk.call("free", 50)
	_is("Loki is the one who pulls", _main.noha.breed == "loki" and _ui.coach.dog == ["Loki", "o"] and _main.sound.voice > 1)
	_is("with his face on the three coins", ["face", "triumph", "panel"].all(func(use: String) -> bool: return _ui._coin(use) == "coin_%s_loki" % use and Look.picture(_ui._coin(use)).get_size() == Look.picture("coin_" + use).get_size()))
	_main._bring("noha")
	_is("and Noha can come back", _main.noha.breed == "noha" and _main.noha.visible and not _main._dogs.loki.visible)
	_is("with hers on them again", ["face", "triumph", "panel"].all(func(use: String) -> bool: return _ui._coin(use) == "coin_" + use))

## The start, with nothing left of the last walk.
var _home := func() -> bool: return _main.mode == "menu" and _ui._panel.visible and _ui._title.text == _main.TITLE and not _ui._title.gold and not _ui._gift.visible and _ui._text.text == _main._about() and _ui._go.words.text == "¡A pasear!"
## The number of a silent sound played with her barks: it grows by one with each, this one included.
func _barks() -> int: return _main.sound._voices.barks.play_stream(_main.sound._sounds.bark_1_3_0, 0, -80) & 0xffffffff
func _is(what: String, good: bool) -> void:
	print("  ok   " if good else "  BAD  ", what)
	if not good: _bad += 1
func _wears(who: Character, version: String) -> bool: return who._parts.all(func(p: Array) -> bool: return p[0].material_override == p[3][version] and p[0].mesh == (p[1] if version == "full" else p[2]))
func _wait(s: float) -> void: await create_timer(s).timeout
func _back() -> void: _main.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
func _at(o: Control, where: Vector2) -> Vector2: return o.get_global_transform_with_canvas() * (o.size * where)
func _finger(at: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.position = at
	e.pressed = down
	Input.parse_input_event(e)
func _move(from: Vector2, to: Vector2) -> void:
	for i in range(1, 9):
		var e := InputEventScreenDrag.new()
		e.position = from.lerp(to, i / 8.0)
		e.relative = (to - from) / 8
		Input.parse_input_event(e)
		await process_frame
func _tap(o: Control, where := Vector2(0.5, 0.5)) -> void:
	var at := _at(o, where)
	_finger(at, true)
	await process_frame
	await process_frame
	_finger(at, false)
	await process_frame
	await process_frame
func _drag(o: Control, from: Vector2, to: Vector2) -> void:
	_finger(_at(o, from), true)
	await process_frame
	await _move(_at(o, from), _at(o, to))
	_finger(_at(o, to), false)
	await process_frame
func _swipe(from: Vector2, by: Vector2) -> void:
	_finger(from, true)
	await process_frame
	await _move(from, from + by)
	_finger(from + by, false)
	await process_frame
