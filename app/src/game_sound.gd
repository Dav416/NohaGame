class_name GameSound extends Node
## Every sound of the prototype, recorded from its own code (app/tools/bake_sound.html) and played here with the same rules as prototipo/src/sound.js.
## What changes while it sounds is worked out here: the wind, how she pants, the music stepping back, and the volumes.

const MASTER := "Noha"
const FOLDER := "res://assets/sounds/"
# Moments of the stride at which each foot lands. They follow the legs in gnome.gd and noha.gd.
const BOOTS := [0.25, 0.75]
const GALLOP := [0.27, 0.18, 0.81, 0.67]
const WALK := [0.27, 0.77, 0.52, 0.02]
const WHISTLES := [[1.0, 1.3, [0.23, 0.61, 1.37]], [1.52, 0.65, [0.31, 0.83, 1.71]]] # note, how loud, and how it wanders
const BENDS := [170, 110, 50] # cents
const SHARP := 16.0 # how narrow the whistles are

## A value that goes to another one little by little, as setTargetAtTime does.
class Glide:
	var value := 0.0
	var _target := 0.0
	var _slow := 0.1
	var _then: Array = [] # what comes later: [seconds left, target, slowness]
	func _init(start := 0.0) -> void:
		value = start
		_target = start
	func to(target: float, slow: float) -> void:
		_target = target
		_slow = slow
		_then.clear()
	func later(wait: float, target: float, slow: float) -> void: _then.append([wait, target, slow])
	func step(dt: float) -> float:
		value = _target + (value - _target) * exp(-dt / _slow)
		if absf(value - _target) < 1e-5: value = _target
		for t: Array in _then: t[0] -= dt
		while _then and _then[0][0] <= 0:
			var next: Array = _then.pop_front()
			_target = next[1]
			_slow = next[2]
		return value

var on := true
var paused := true # until the first tap, as in a browser
var _music := true
var _trying := false
var _begun := false
var _volumes := {}
var _gains := {}
var _sounds := {}
var _lanes := {} # one player with many voices for each sound of the settings
var _voices := {}
var _loops := {}
var _wind := Glide.new()
var _note := Glide.new(480)
var _pant := Glide.new()
var _band := Glide.new(1)
var _filters: Array = []
var _boots := 0.0
var _paws := 0.0
var _side := 1
var _clock := 0.0
var _song_left := 0.0 # seconds of the song that a sample still has

## Loudness and tone of the wind at a speed in metres per second.
static func wind_at(speed: float) -> Vector2:
	var k := clampf((speed - 2) / 24, 0, 1)
	return Vector2(0.45 * pow(k, 1.1), 480 + 520 * k)
## True when a cycle that goes from 0 to 1 and starts over went past `mark` between two frames.
static func passed(from: float, to: float, mark: float) -> bool: return mark > from and mark <= to if from <= to else mark > from or mark <= to

func _init() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var about: Dictionary = (load(FOLDER + "sounds.json") as JSON).data
	_gains = about.gains
	for name: String in _gains: _sounds[name] = load(FOLDER + name + ".wav")
	var song: AudioStreamWAV = _sounds.song
	_repeat(song, int(about.loop[0]), int(about.loop[1]))
	for name: String in ["pant", "hiss", "breeze"]:
		var s: AudioStreamWAV = _sounds[name]
		_repeat(s, 0, roundi(s.get_length() * s.mix_rate))

	_bus(MASTER, "Master")
	_master()
	for name in Mixer.NAMES:
		_volumes[name] = Glide.new(1)
		var p := AudioStreamPlayer.new()
		var many := AudioStreamPolyphonic.new()
		many.polyphony = 12
		p.stream = many
		p.bus = MASTER
		add_child(p)
		_lanes[name] = p
	for i in WHISTLES.size():
		var bus := "Whistle%d" % i
		_bus(bus, MASTER)
		var pair := []
		for j in 2:
			var f := AudioEffectBandPassFilter.new()
			f.resonance = SHARP / 2 # Godot doubles it
			AudioServer.add_bus_effect(AudioServer.get_bus_index(bus), f)
			pair.append(f)
		_filters.append(pair)
		_loops[bus] = _loop("hiss", bus)
	for name: String in ["breeze", "pant", "song"]: _loops[name] = _loop(name, MASTER)
	_apply(0)

func _loop(sound: String, bus: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.stream = _sounds[sound]
	p.bus = bus
	p.volume_linear = 0
	add_child(p)
	return p

## Godot reads one frame past the end of a loop, and on Android that closes the app when the sound ends there (godotengine/godot#124849).
## So a bit of what comes next, the beginning of the loop, is kept after it. Every loop here is mono, of 16 bits.
static func _repeat(s: AudioStreamWAV, from: int, to: int) -> void:
	if s.loop_mode != AudioStreamWAV.LOOP_DISABLED: return # already done: Godot shares what it has loaded
	var data := s.data.slice(0, to * 2)
	data.append_array(data.slice(from * 2, (from + 16) * 2))
	s.data = data
	s.loop_mode = AudioStreamWAV.LOOP_FORWARD
	s.loop_begin = from
	s.loop_end = to

static func _bus(name: String, to: String) -> void:
	if AudioServer.get_bus_index(name) >= 0: return
	AudioServer.add_bus()
	AudioServer.set_bus_name(AudioServer.bus_count - 1, name)
	AudioServer.set_bus_send(AudioServer.bus_count - 1, to)

## The end of the chain: the loudest moments are held back and never crackle. Measured against Chrome in app/tests/sound.gd.
static func _master() -> void:
	var bus := AudioServer.get_bus_index(MASTER)
	if AudioServer.get_bus_effect_count(bus): return
	var soft := AudioEffectCompressor.new()
	soft.threshold = -7
	soft.ratio = 1.17
	soft.attack_us = 500
	soft.release_ms = 150
	var after := AudioEffectAmplify.new()
	after.volume_db = linear_to_db(1.148)
	var limit := AudioEffectHardLimiter.new()
	limit.ceiling_db = -0.3
	for e: AudioEffect in [soft, after, limit]: AudioServer.add_bus_effect(bus, e)

# ---------- starting and stopping

## Browsers only allow sound after a tap; here it starts with the first one too, so both begin alike.
func start() -> void: pause(false)
## Stops everything at once: pause, out of sight, or sound switched off.
func pause(p_paused := paused) -> void:
	paused = p_paused
	var stop := paused or not on
	if not stop and not _begun: # only once: what is paused does not count as playing, and would start over
		_begun = true
		for name: String in _lanes:
			_lanes[name].play()
			_voices[name] = _lanes[name].get_stream_playback()
		for p: AudioStreamPlayer in _loops.values():
			p.play()
	for p: AudioStreamPlayer in _lanes.values() + _loops.values(): p.stream_paused = stop
func toggle(p_on: bool) -> void:
	on = p_on
	pause()
func live() -> bool: return on and not paused

## Starts or stops the music alone, fading what was already playing.
func sing(p_on: bool) -> void:
	if _music == p_on: return
	_music = p_on
	_band.to(1.0 if p_on else 0.0, 0.08)
## The music steps back for a moment, so what matters is heard.
func _hush() -> void:
	if not _music: return
	_band.to(0.3, 0.03)
	_band.later(0.6, 1, 0.4)

## How loud one of the sounds of Mixer is, 1 being as it was mixed.
func volume(name: String, gain: float) -> void: _volumes[name].to(gain, 0.02)
## While the settings are open the game makes no sound of its own: only samples are heard.
func rehearse(p_on: bool) -> void:
	_trying = p_on
	_song_left = 0.3
	if p_on:
		for g: Glide in [_wind, _pant]: g.to(0, 0.05)
## Lets the player hear what a volume is about.
func sample(name: String) -> void:
	if not live(): return
	match name:
		"barks": bark()
		"panting": _swell(_pant, 0.12)
		"pulls": pull(1)
		"crashes": crash()
		"music": _song_left = 3
		"wind":
			_swell(_wind, wind_at(18).x)
			_note.to(wind_at(18).y, 0.25)
		"paws": _play("paws", "sample_paws")
		"boots": _play("boots", "sample_boots")
func _swell(g: Glide, level: float) -> void:
	g.to(level, 0.1)
	g.later(1.1, 0, 0.12)

# ---------- one sound at a time

func _play(lane: String, sound: String, level := 1.0, pace := 1.0) -> void:
	if _voices.has(lane): _voices[lane].play_stream(_sounds[sound], 0, linear_to_db(level * _gains[sound]), pace)

var voice := 1.0 ## how high the dog of now sounds
## She starts to pull towards `dir` (-1 or 1): the leash creaks tighter and tighter while she growls with the effort.
func pull(dir: int) -> void:
	if not live(): return
	_hush()
	_play("pulls", "pull_l" if dir < 0 else "pull_r", 1.0, voice)
## The leash throws him towards `dir`.
func tug(dir: int) -> void:
	if not live(): return
	_hush()
	_play("pulls", "tug_%s%d" % ["l" if dir < 0 else "r", randi() % 2])
## The walker runs into something: a wooden knock, bits flying, and an "oof".
func crash() -> void:
	if not live(): return
	_hush()
	_play("crashes", "crash_%d" % (randi() % 4))
## Barks once or twice. `pan`: -1 left, 1 right.
func bark(pan := 0.0, times := 1) -> void:
	if live(): _play("barks", "bark_%d_%d_%d" % [times, roundi(clampf(pan, -0.6, 0.6) / 0.2) + 3, randi() % 3], 1.0, voice)
## What falls, slips or crosses: "creak", "thud", "slide", "splash", or the animal by its name.
func danger(what: String) -> void:
	if live(): _play("barks" if Creature.KINDS.has(what) else "crashes", "danger_" + what, 1.0, 0.94 + 0.12 * randf())
## A new record: a short fanfare of horns, up to a long chord. It belongs to the music.
func cheer() -> void:
	if not live(): return
	_hush()
	_play("music", "cheer")
## The bone: three crunches and two bright bells. Each piece before it: one crunch and one bell. The bells belong to the music.
func treat(piece := 0) -> void:
	if not live(): return
	_hush()
	_play("barks", "treat_barks_%d" % piece)
	_play("music", "treat_music_%d" % piece)

static func _vary() -> float: return 0.8 + 0.4 * randf()
func _boot(run: float) -> void:
	_side = -_side
	var i := randi() % 6
	var v := 0.8 + 0.4 * (i + 0.5) / 6
	var which := "%s%d" % ["l" if _side < 0 else "r", i]
	_play("boots", "boot_grit_" + which, (0.17 + 0.2 * run) * v)
	_play("boots", "boot_body_" + which, (0.12 + 0.12 * run) * v)
func _paw(run: float, i: int) -> void: _play("paws", "paw_%s%d" % ["r" if i % 2 else "l", randi() % 6], (0.2 + 0.26 * run) * _vary())

## Once a tick, with the characters as they have just moved.
func frame(speed: float, tired: float, gnome: Gnome, dog: Noha) -> void:
	var boots := _boots
	var paws := _paws
	_boots = gnome.phase
	_paws = dog.phase
	if not live() or _trying: return
	wind(speed)
	var run := minf(1, speed / 12)
	if gnome.air < 0.4 and gnome.low < 0.4 and gnome.fallen < 0.3:
		for mark: float in BOOTS:
			if passed(boots, _boots, mark): _boot(run)
	if dog.air < 0.4:
		var marks := GALLOP if dog.gallop > 0.5 else WALK
		for i in 4:
			if passed(paws, _paws, marks[i]): _paw(run, i)
	# Tired she pants without a pause; running, dogs breathe once a stride
	var resting := tired > 0.3
	_pant.to(0.12 * tired if resting else 0.0, 0.15)
	if resting or dog.gallop < 0.1: return
	var breath := 0.45 * dog.gallop
	if passed(paws, _paws, 0.45): _play("panting", "breath_out_%d" % (randi() % 10), 0.1 * breath * _vary(), 0.8 + 0.16 * randf())
	if passed(paws, _paws, 0.95): _play("panting", "breath_in_%d" % (randi() % 10), 0.08 * breath * _vary(), 0.8 + 0.16 * randf())

func wind(speed: float) -> void:
	var w := wind_at(speed)
	_wind.to(w.x, 0.25)
	_note.to(w.y, 0.25)

func _process(dt: float) -> void:
	if live(): _apply(minf(dt, 0.1))

func _apply(dt: float) -> void:
	_clock += dt
	_song_left = maxf(0, _song_left - dt)
	for name: String in _lanes: _lanes[name].volume_linear = _volumes[name].step(dt)
	var level: float = _wind.step(dt) * _volumes.wind.value
	var note := _note.step(dt)
	_loops.breeze.volume_linear = level * _gains.breeze
	for i in WHISTLES.size():
		var bend := 0.0
		for j in 3: bend += BENDS[j] * sin(TAU * WHISTLES[i][2][j] * _clock)
		for f: AudioEffectBandPassFilter in _filters[i]: f.cutoff_hz = note * WHISTLES[i][0] * pow(2, bend / 1200)
		_loops["Whistle%d" % i].volume_linear = level * WHISTLES[i][1] * _gains.hiss / (SHARP + 1) # each filter of Godot adds the root of that
	_loops.pant.volume_linear = _pant.step(dt) * _volumes.panting.value * _gains.pant
	_loops.pant.pitch_scale = 1 + 0.05 * sin(TAU * 0.21 * _clock) # no two rounds go at the same pace
	# The song waits where it was while nobody hears it
	var heard := _song_left > 0 if _trying else _music or _band.value > 0.01
	var song: AudioStreamPlayer = _loops.song
	song.volume_linear = _band.step(dt) * _volumes.music.value * _gains.song * (minf(1, _song_left / 0.3) if _trying else 1.0)
	song.stream_paused = not heard or not live()
