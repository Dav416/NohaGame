extends SceneTree
## Listens to what the app would send to the speakers and compares its strength with that of the prototype, measured by app/tools/master.html.
##   node app/tools/studio.mjs app/tools/master.html app/build/sound && godot --headless --path app -s res://tests/sound.gd

var _ear := AudioEffectCapture.new()
var _worst := 0.0

func _init() -> void: _run()

func _run() -> void:
	await process_frame
	var want: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://build/sound/master.json"))
	var s := GameSound.new()
	root.add_child(s)
	_ear.buffer_length = 9
	AudioServer.add_bus_effect(0, _ear)
	s.start()
	s.sing(false)
	await _hear(0.7)
	var p := AudioStreamPlayer.new()
	p.bus = GameSound.MASTER
	root.add_child(p)
	for level: String in want.tones:
		if float(level) > 1: continue
		p.stream = _tone(float(level))
		p.play()
		var got := await _hear(0.6)
		p.stop()
		_say("tone " + level, _strength(got.slice(got.size() * 2 / 3)), want.tones[level])
		await _hear(0.15)
	for one: Array in [["bark", s.bark.bind(0.0, 2), 1.0], ["crash", s.crash, 1.0], ["tug", s.tug.bind(1), 1.0], ["cheer", s.cheer, 2.0]]:
		one[1].call()
		var got := await _hear(one[2])
		var mine := _pieces(got)
		_say(one[0] + ", loudest piece", mine.max(), want[one[0]].max())
		_say(one[0] + ", all of it", _total(mine), _total(want[one[0]]))
	for speed: float in [8, 18, 26]:
		s.wind(speed)
		await _hear(1.6)
		_say("wind at %d" % speed, _mean(_pieces(await _hear(5))), want["wind%d" % speed])
	s.wind(0)
	s.sing(true)
	await _hear(1.6)
	s._loops.song.play()
	_say("song", _mean(_pieces(await _hear(8))), want.song)
	print("WORST %.1f dB" % _worst)
	quit(0 if _worst < 1.5 else 1)

func _say(what: String, got: float, want: float) -> void:
	var off := linear_to_db(got / want)
	_worst = maxf(_worst, absf(off))
	print("SOUND %-24s %.4f, and %.4f in the prototype: %+.1f dB" % [what, got, want, off])

func _tone(level: float) -> AudioStreamWAV:
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = 44100
	var data := PackedByteArray()
	data.resize(88200)
	for i in 44100: data.encode_s16(i * 2, roundi(clampf(sin(TAU * 440 * i / 44100.0) * level, -1, 1) * 32767))
	w.data = data
	return w

func _hear(seconds: float) -> PackedFloat32Array:
	_ear.clear_buffer()
	var out := PackedFloat32Array()
	var want := int(seconds * AudioServer.get_mix_rate())
	while out.size() < want:
		await process_frame
		for f in _ear.get_buffer(_ear.get_frames_available()): out.append(f.x)
	return out
func _strength(w: PackedFloat32Array) -> float:
	var sum := 0.0
	for x in w: sum += x * x
	return sqrt(sum / w.size())
func _pieces(w: PackedFloat32Array) -> Array:
	var out := []
	for i in w.size() / 882: out.append(_strength(w.slice(i * 882, i * 882 + 882)))
	return out
func _total(l: Array) -> float: return sqrt(l.reduce(func(a: float, x: float) -> float: return a + x * x, 0.0))
func _mean(l: Array) -> float: return l.reduce(func(a: float, x: float) -> float: return a + x, 0.0) / l.size()
