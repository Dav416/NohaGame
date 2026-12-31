extends SceneTree
## The sounds of what falls, slips or crosses: each one sounds when it happens, at once, over the wind and the music, no louder than a crash, and without crackling.
##   godot --headless --path app -s res://tests/danger_sound.gd

class Spy extends GameSound:
	var heard: Array[String] = []
	func danger(what: String) -> void:
		heard.append(what)
		super(what)

const PIECE := 882 # samples in about 20 ms
var _ear := AudioEffectCapture.new()
var _bad := 0

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	await _when()
	_ear.buffer_length = 9
	AudioServer.add_bus_effect(0, _ear)
	var s := GameSound.new()
	root.add_child(s)
	s.start()
	# What is always there in a run
	s.wind(22)
	s.sing(true)
	await _hear(1.6)
	s._loops.song.play()
	var around := _pieces(await _hear(4))
	around.sort()
	var usual: float = around[around.size() / 2]
	s.sing(false)
	s.wind(0)
	await _hear(1.6)
	var crash := 0.0 # the loudest of the four, not one of them by chance
	for i in 4:
		s._play("crashes", "crash_%d" % i)
		crash = maxf(crash, _pieces(await _hear(1.5)).max())
	print("SOUND the run %.3f, a crash %.3f" % [usual, crash])
	for what: String in ["creak", "thud", "slide", "splash", "barrel", "boulder", "lamppost", "smash"] + Creature.KINDS.keys():
		s.danger(what)
		var p := _pieces(await _hear(1.4))
		var most: float = p.max()
		var first := 0
		while p[first] < most * 0.25: first += 1
		var over := linear_to_db(most / usual)
		_is("%-7s %+5.1f dB over the run, %+5.1f dB against a crash, sounds after %d ms" % [what, over, linear_to_db(most / crash), first * 20], over > 3 and most <= crash * 1.12 and first * 20 <= 140)
	s.wind(22)
	s.sing(true)
	await _hear(1.6)
	for what: String in ["thud", "creak"]: s.danger(what)
	s.crash()
	s.bark(0, 2)
	var top := 0.0
	for x in await _hear(1.2): top = maxf(top, absf(x))
	_is("all at once stay under the limit: %.3f" % top, top < 0.985)
	print("FAIL" if _bad else "PASS")
	quit(1 if _bad else 0)

## Plays each danger in the real game and notes what it asks to sound.
func _when() -> void:
	var main: Node3D = (load("res://main.tscn") as PackedScene).instantiate()
	root.add_child(main)
	for i in 600:
		await process_frame
		if main.is_processing() and main.mode == "menu": break
	main.set_process(false)
	var spy := Spy.new()
	main.add_child(spy)
	main.sound.queue_free()
	main.sound = spy
	main.kind = "competitive"
	main._start()
	for i in 300: main._tick(1 / 60.0, true)
	main._hands_off = true
	for i in Landscapes.ROUTE.size():
		for one: Array in Rules.DANGERS.get(Landscapes.ROUTE[i], []):
			var game: Rules = main.game
			spy.heard.clear()
			game.dist = i * Landscapes.EVERY + 300.0
			game.rows.clear()
			game.next_row_at = 1e9
			game.lane = 1
			game.stumble = 0
			game.safe = 0
			game.hp = Rules.MAX_HP
			game.yank = null
			game.put_danger(game.dist + game.speed * 2.4, one[0], one[1], [0, 1, 2] if one[0] == "drop" else [1], 1)
			for k in 200: main._tick(1 / 60.0, true)
			var want: Array = { "roll": ["barrel"], "drop": ["lamppost", "smash"], "fall": ["creak" if one[1] == "falling" else one[1], "thud"], "slip": ["slide" if one[1] == "ice" else "splash"], "cross": [one[1]] }[one[0]]
			_is("%s asks for %s: %s" % [one[1], want, spy.heard], want.all(func(w: String) -> bool: return w in spy.heard) and spy.heard.all(func(w: String) -> bool: return w in want))
	main.free()

func _is(what: String, good: bool) -> void:
	print("  %s   %s" % ["ok  " if good else "FAIL", what])
	if not good: _bad += 1

func _hear(seconds: float) -> PackedFloat32Array:
	_ear.clear_buffer()
	var out := PackedFloat32Array()
	var want := int(seconds * AudioServer.get_mix_rate())
	while out.size() < want:
		await process_frame
		for f in _ear.get_buffer(_ear.get_frames_available()): out.append(f.x)
	return out

func _pieces(w: PackedFloat32Array) -> Array:
	var out := []
	for i in w.size() / PIECE:
		var sum := 0.0
		for x in w.slice(i * PIECE, (i + 1) * PIECE): sum += x * x
		out.append(sqrt(sum / PIECE))
	return out
