// Every sound is made here with code: there are no audio files.
import { NAMES } from './mixer.js';
import { cuts, pantWave } from './pant.js';

/** True when a cycle that goes from 0 to 1 and starts over went past `mark` between two frames. */
export const passed = (from, to, mark) => (from <= to ? mark > from && mark <= to : mark > from || mark <= to);

/** Loudness and tone of the wind at a speed in metres per second. */
export function windAt(speed) {
  const k = Math.min(1, Math.max(0, speed - 2) / 24);
  return { level: 0.45 * k ** 1.1, pitch: 480 + 520 * k };
}

/** How loud she breathes, from 0 to 1. */
export const breath = ({ gallop, tired }) => Math.max(0.45 * gallop, tired);

// The music, in semitones from G: a calm walk over four chords. One digit or letter each half beat, and '.' is a rest
const CHORDS = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], PICK = [null, null, 1, 2, null, 0, 1, null];
const MELODY = '4..7.42.' + '4.2.0...' + '0..4.20.' + '2...7...' + '4..7.97.' + '4.7.4...' + '0.2.4.2.' + '2.......';
const STEP = 60 / 88 / 2; // seconds
const MUSIC = 2; // how loud the whole band is

/** Notes that start at a half beat of the song. The melody plays for eight bars and rests for eight. */
export function tune(step) {
  const at = step % 128, beat = at % 8, chord = CHORDS[Math.floor(at / 8) % 4], notes = [];
  if (beat === 0) { notes.push({ part: 'bass', note: chord[0] - 12 }); for (const note of chord) notes.push({ part: 'pad', note }); }
  if (beat === 4) notes.push({ part: 'bass', note: chord[2] - 12 });
  if (PICK[beat] !== null) notes.push({ part: 'pick', note: chord[PICK[beat]] + 12 });
  if (at < 64 && MELODY[at] !== '.') notes.push({ part: 'melody', note: Number(MELODY[at]) + 12 });
  return notes;
}

// Moments of the stride at which each foot lands. They follow the legs in gnome.js and noha.js.
const BOOTS = [0.25, 0.75], GALLOP = [0.27, 0.18, 0.81, 0.67], WALK = [0.27, 0.77, 0.52, 0.02];

export class Sound {
  /** `make` creates the audio context. Browsers only allow it after a tap or a key, so call start() from one. */
  constructor(make = () => new (globalThis.AudioContext || globalThis.webkitAudioContext)()) { Object.assign(this, { make, ctx: null, on: true, paused: false, music: true, trying: false, volumes: {}, lanes: {}, step: 0, next: 0, boots: 0, paws: 0, side: 1 }); }

  start() {
    if (!this.ctx) {
      try { this.ctx = this.make(); } catch { return; } // no audio on this device: the game goes on in silence
      this.build();
    }
    this.pause(false);
  }

  build() {
    const { ctx } = this, soft = ctx.createDynamicsCompressor();
    soft.threshold.value = -12; soft.ratio.value = 6; soft.attack.value = 0.003; soft.release.value = 0.15;
    // Rounds off the loudest peaks, so barks can be loud and still not crackle
    const round = ctx.createWaveShaper(); round.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return 0.97 * Math.tanh(1.15 * x) / Math.tanh(1.15); });
    this.out = ctx.createGain(); this.out.gain.value = 0.8; this.out.connect(soft).connect(round).connect(ctx.destination);
    for (const name of NAMES) { const g = ctx.createGain(); g.gain.value = this.volumes[name] ?? 1; g.connect(this.out); this.lanes[name] = g; } // one lane for each volume of the settings
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wave = pantWave(24000); this.pants = ctx.createBuffer(1, wave.length, 24000); this.pants.copyToChannel(wave, 0);
    const tongue = ctx.createBufferSource(), drift = ctx.createOscillator(), little = ctx.createGain(); tongue.buffer = this.pants; tongue.loop = true;
    drift.frequency.value = 0.21; little.gain.value = 0.05; drift.connect(little).connect(tongue.playbackRate); // no two rounds go at the same pace
    this.panting = ctx.createGain(); this.panting.gain.value = 0; tongue.connect(this.panting).connect(this.lanes.panting); tongue.start(); drift.start();
    const hiss = ctx.createBufferSource(); hiss.buffer = this.noise; hiss.loop = true;
    this.wind = ctx.createGain(); this.wind.gain.value = 0; this.wind.connect(this.lanes.wind);
    // A soft breath below. On its own, swelling evenly, it would sound like waves
    const breeze = ctx.createBiquadFilter(), low = ctx.createGain(); breeze.type = 'lowpass'; breeze.frequency.value = 280; low.gain.value = 0.1;
    hiss.connect(breeze).connect(low).connect(this.wind);
    // The whistle: very narrow bands whose note wanders, each at its own uneven pace
    this.whistles = [[1, 1.3, [0.23, 0.61, 1.37]], [1.52, 0.65, [0.31, 0.83, 1.71]]].map(([ratio, level, paces]) => {
      const first = ctx.createBiquadFilter(), second = ctx.createBiquadFilter(), g = ctx.createGain(); g.gain.value = level;
      for (const f of [first, second]) { f.type = 'bandpass'; f.Q.value = 16; f.frequency.value = 480 * ratio; }
      paces.forEach((pace, i) => { const o = ctx.createOscillator(), bend = ctx.createGain(); o.frequency.value = pace; bend.gain.value = [170, 110, 50][i]; o.connect(bend); for (const f of [first, second]) bend.connect(f.detune); o.start(); }); // cents
      hiss.connect(first).connect(second).connect(g).connect(this.wind);
      return { ratio, bands: [first, second] };
    });
    hiss.start();
    const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 2200;
    this.band = ctx.createGain(); this.band.gain.value = MUSIC; this.band.connect(warm).connect(this.lanes.music);
  }

  /** Writes the notes that are about to play. The clock stops with the pause, so the song goes on where it was. */
  play(ahead = 0.3) {
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05; // after a long frame it skips the silence instead of playing it all at once
    for (; this.next < now + ahead; this.next += STEP) for (const { part, note } of tune(this.step++)) this.string(part, 196 * 2 ** (note / 12), this.next);
  }
  string(part, hz, t) {
    const { ctx } = this, [level, attack, length, type] = { bass: [0.075, 0.01, 1.3, 'triangle'], pad: [0.014, 0.7, STEP * 9, 'triangle'], pick: [0.03, 0.004, 0.7, 'triangle'], melody: [0.06, 0.012, 1.1, 'sine'] }[part];
    const g = ctx.createGain(); g.connect(this.band); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    for (const [ratio, much] of part === 'melody' ? [[1, 1], [2, 0.25], [3, 0.08]] : [[1, 1]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = hz * ratio; v.gain.value = much; o.connect(v).connect(g); o.start(t); o.stop(t + length); }
  }
  /** Starts or stops the music alone, fading what was already playing. */
  sing(on) {
    if (this.music === on) return;
    this.music = on; if (!this.ctx) return;
    const t = this.ctx.currentTime; this.band.gain.cancelScheduledValues(t); this.band.gain.setTargetAtTime(on ? MUSIC : 0, t, 0.08);
  }
  /** The music steps back for a moment, so what matters is heard. */
  hush() { const t = this.ctx.currentTime; this.band.gain.cancelScheduledValues(t); this.band.gain.setTargetAtTime(0.3 * MUSIC, t, 0.03); this.band.gain.setTargetAtTime(MUSIC, t + 0.6, 0.4); }

  /** Stops everything at once: pause, another tab, or sound switched off. */
  pause(paused = this.paused) {
    this.paused = paused; if (!this.ctx) return;
    const done = paused || !this.on ? this.ctx.suspend() : this.ctx.resume();
    done?.catch?.(() => {}); // the browser may still refuse
  }
  toggle(on) { this.on = on; this.pause(); }

  /** How loud one of the sounds in mixer.js is, 1 being as it was mixed. */
  volume(name, gain) {
    this.volumes[name] = gain; if (!this.ctx) return;
    // The browser may leave a lane asleep while nothing sounds in it, and start the fade only with the next sound. The value fixed at the end makes it wake up in its place.
    const t = this.ctx.currentTime, param = this.lanes[name].gain; param.cancelScheduledValues(t); param.setTargetAtTime(gain, t, 0.02); param.setValueAtTime(gain, t + 0.15);
  }
  /** While the settings are open the game makes no sound of its own: only samples are heard. */
  rehearse(on) { this.trying = on; if (on && this.ctx) for (const g of [this.wind.gain, this.panting.gain]) { g.cancelScheduledValues(0); g.setTargetAtTime(0, this.ctx.currentTime, 0.05); } }
  /** Lets the player hear what a volume is about. */
  sample(name) {
    if (!this.live) return;
    const now = this.ctx.currentTime, swell = (param, level) => { param.cancelScheduledValues(now); param.setTargetAtTime(level, now, 0.1); param.setTargetAtTime(0, now + 1.1, 0.12); };
    ({
      barks: () => this.bark(0), panting: () => swell(this.panting.gain, 0.12), pulls: () => this.pull(1), crashes: () => this.crash(), music: () => this.play(3),
      wind: () => { swell(this.wind.gain, windAt(18).level); this.whistle(windAt(18).pitch); },
      paws: () => { for (let i = 0; i < 4; i++) this.paw(1, i, [0, 0.06, 0.24, 0.3][i]); }, boots: () => { for (let i = 0; i < 3; i++) this.boot(1, 0.2 * i); },
    })[name]();
  }

  /** A short piece of noise through a filter. */
  puff({ lane, level, tone, q = 1, type = 'bandpass', attack = 0.002, length, pan = 0, wait = 0 }) {
    const { ctx } = this, t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.frequency.value = tone; f.Q.value = q; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(p).connect(this.lanes[lane]); s.start(t, Math.random() * 1.5, length + 0.02);
  }
  /** A low note that falls: the body of a blow. */
  thud({ lane, level, from, to, length, pan = 0, wait = 0 }) {
    const { ctx } = this, t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length); p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(p).connect(this.lanes[lane]); o.start(t); o.stop(t + length + 0.02);
  }

  /** While the browser has not allowed sound yet, nothing is prepared: it would all pile up. */
  get live() { return this.on && !this.paused && this.ctx?.state === 'running'; }

  /** A throat: a buzz that slides between two notes, shaped by the mouth. `growl`: how hard it rattles, from 0 to 1. */
  throat({ lane, level, from, to, mouth, length, growl = 0, pan = 0, wait = 0 }) {
    const { ctx } = this, t = ctx.currentTime + wait, o = ctx.createOscillator(), rattle = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length); o.connect(rattle);
    if (growl) { const r = ctx.createOscillator(), depth = ctx.createGain(); r.frequency.value = 27; depth.gain.value = growl; r.connect(depth).connect(rattle.gain); r.start(t); r.stop(t + length); }
    for (const [tone, q, much] of mouth) { const f = ctx.createBiquadFilter(), v = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = tone; f.Q.value = q; v.gain.value = much; rattle.connect(f).connect(v).connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + length * 0.25); g.gain.setValueAtTime(level, t + length * 0.6); g.gain.linearRampToValueAtTime(0, t + length);
    g.connect(p).connect(this.lanes[lane]); o.start(t); o.stop(t + length + 0.02);
  }

  /** She starts to pull towards `dir` (-1 or 1): the leash creaks tighter and tighter while she growls with the effort. */
  pull(dir) {
    if (!this.live) return;
    const pan = 0.6 * dir; this.hush();
    for (let i = 0; i < 9; i++) this.puff({ lane: 'pulls', level: 0.22 + 0.03 * i, tone: 1000 + 130 * i, q: 4, length: 0.045, pan, wait: 0.3 * (i / 8) ** 0.7 });
    this.throat({ lane: 'pulls', level: 0.4, from: 165, to: 235, mouth: [[480, 2, 0.15], [1000, 1.6, 1.2], [1900, 2, 1]], length: 0.45, growl: 0.35, pan });
  }

  /** The leash throws him towards `dir`. */
  tug(dir) {
    if (!this.live) return;
    const pan = 0.5 * dir; this.hush();
    this.thud({ lane: 'pulls', level: 0.75, from: 150, to: 42, length: 0.32, pan });
    this.puff({ lane: 'pulls', level: 0.55, tone: 1700, q: 0.7, length: 0.07, pan }); // the strap snapping
    this.puff({ lane: 'pulls', level: 0.3, tone: 320, q: 0.8, length: 0.22, pan });
  }

  /** The walker runs into something: a wooden knock, bits flying, and an "oof". */
  crash() {
    if (!this.live) return;
    const v = 0.93 + 0.14 * Math.random(); this.hush();
    this.thud({ lane: 'crashes', level: 0.7, from: 230 * v, to: 65, length: 0.17 });
    this.puff({ lane: 'crashes', level: 0.75, tone: 850 * v, q: 1.2, length: 0.1 }); this.puff({ lane: 'crashes', level: 0.4, tone: 2700 * v, q: 0.8, length: 0.06 });
    for (let i = 0; i < 4; i++) this.puff({ lane: 'crashes', level: 0.16, tone: 1500 + 1400 * Math.random(), q: 5, length: 0.04, wait: 0.09 + 0.05 * i + 0.03 * Math.random(), pan: Math.random() - 0.5 });
    this.throat({ lane: 'crashes', level: 0.6, from: 260 * v, to: 135 * v, mouth: [[560, 2, 1], [980, 3, 0.8], [2400, 3, 0.25]], length: 0.24, wait: 0.06 });
  }

  /** One breath while she runs, out or in, cut from the panting of a real dog. */
  breathe(out, level) {
    const { ctx } = this, i = 2 * Math.floor(Math.random() * ((cuts.length - 1) / 2)) + (out ? 0 : 1), rate = 0.8 + 0.16 * Math.random();
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, long = (cuts[i + 1] - cuts[i]) / rate; s.buffer = this.pants; s.playbackRate.value = rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.015); g.gain.setValueAtTime(level, t + long - 0.02); g.gain.linearRampToValueAtTime(0, t + long);
    s.connect(g).connect(this.lanes.panting); s.start(t, cuts[i], long * rate);
  }

  /** Barks `times` in a row. A big female: a full chest, but higher than a male. `pan`: -1 left, 1 right. */
  bark(pan = 0, times = 1) {
    if (!this.live) return;
    const { ctx } = this, loud = 1.2, mood = 0.95 + 0.1 * Math.random();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + 0.29 * i, long = 0.19, note = 265 * mood * (1 + 0.07 * i);
      const mouth = ctx.createGain(), side = ctx.createStereoPanner(); side.pan.value = Math.max(-0.6, Math.min(0.6, pan)); mouth.connect(side).connect(this.lanes.barks);
      mouth.gain.setValueAtTime(0, t); mouth.gain.linearRampToValueAtTime(loud, t + 0.012); mouth.gain.setValueAtTime(loud, t + 0.08); mouth.gain.exponentialRampToValueAtTime(0.0001, t + long);
      // The note jumps up as the mouth opens and drops as it closes
      const slide = (param, a, b, c) => { param.setValueAtTime(a, t); param.exponentialRampToValueAtTime(b, t + 0.045); param.exponentialRampToValueAtTime(c, t + long); };
      const voice = ctx.createOscillator(); voice.type = 'sawtooth'; slide(voice.frequency, note, note * 1.32, note * 0.8);
      const rasp = ctx.createBufferSource(); rasp.buffer = this.noise; const rough = ctx.createGain(); rough.gain.value = 0.35; rasp.connect(rough);
      // Chest, throat and mouth: what turns a buzz into "guau"
      for (const [a, b, c, q, level] of [[300, 380, 280, 1.2, 0.7], [480, 980, 560, 3, 1.1], [1100, 1750, 1200, 4, 0.55]]) {
        const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; g.gain.value = level; slide(f.frequency, a, b, c);
        voice.connect(f); rough.connect(f); f.connect(g).connect(mouth);
      }
      voice.start(t); voice.stop(t + long + 0.02); rasp.start(t, Math.random(), long + 0.02);
    }
  }

  /** A new record: a short fanfare of horns, up to a long chord. It belongs to the music. */
  cheer() {
    if (!this.live) return;
    const { ctx } = this, now = ctx.currentTime + 0.02; this.hush();
    const horn = (note, wait, length, level) => {
      const t = now + wait, f = ctx.createBiquadFilter(), g = ctx.createGain(), hz = 392 * 2 ** (note / 12); f.type = 'lowpass'; f.Q.value = 1;
      f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(3600, t + 0.05); f.frequency.exponentialRampToValueAtTime(1300, t + length);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.018); g.gain.setValueAtTime(level, t + length * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      for (const cents of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + length + 0.02); }
      f.connect(g).connect(this.lanes.music);
    };
    [0, 4, 7].forEach((note, i) => horn(note, 0.12 * i, 0.15, 0.17));
    for (const [note, level] of [[12, 0.17], [7, 0.09], [4, 0.09], [0, 0.08]]) horn(note, 0.38, 1.3, level);
  }

  /** The bone: three crunches and two bright bells. Each piece before it: one crunch and one bell, higher with the second. The bells belong to the music. */
  treat(piece = 0) {
    if (!this.live) return;
    const { ctx } = this; this.hush();
    for (let i = 0; i < (piece ? 1 : 3); i++) this.puff({ lane: 'barks', level: 0.4 - 0.08 * i, tone: 1900 - 250 * i, q: 1.5, length: 0.05, wait: 0.11 * i });
    (piece ? [[659, 784][piece - 1]] : [988, 1319]).forEach((hz, i) => {
      const t = ctx.currentTime + 0.02 + 0.1 * i, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); g.connect(this.lanes.music);
      for (const [ratio, much] of [[1, 1], [2, 0.3]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = hz * ratio; v.gain.value = much; o.connect(v).connect(g); o.start(t); o.stop(t + 0.72); }
    });
  }

  whistle(pitch) { for (const { ratio, bands } of this.whistles) for (const f of bands) f.frequency.setTargetAtTime(pitch * ratio, this.ctx.currentTime, 0.25); }
  /** One boot on the ground. `run`: from 0, walking, to 1. */
  boot(run, wait = 0) {
    this.side = -this.side; const v = 0.8 + 0.4 * Math.random(), pan = 0.12 * this.side;
    this.puff({ lane: 'boots', level: (0.17 + 0.2 * run) * v, tone: 1050 * v, q: 0.9, length: 0.08, pan, wait }); this.thud({ lane: 'boots', level: (0.12 + 0.12 * run) * v, from: 170 * v, to: 70, length: 0.07, pan, wait });
  }
  /** One of her paws, `i` from 0 to 3. */
  paw(run, i, wait = 0) { const vary = () => 0.8 + 0.4 * Math.random(); this.puff({ lane: 'paws', level: (0.2 + 0.26 * run) * vary(), tone: 2300 * vary(), q: 1.3, length: 0.045, pan: i % 2 ? 0.2 : -0.2, wait }); }

  /** Once a tick. s: { speed, tired, gnome, dog }, the characters as they have just moved. */
  frame(s) {
    const { gnome, dog } = s, vary = () => 0.8 + 0.4 * Math.random();
    const boots = this.boots, paws = this.paws; this.boots = gnome.phase; this.paws = dog.phase;
    if (!this.live || this.trying) return;
    const now = this.ctx.currentTime, { level, pitch } = windAt(s.speed);
    this.wind.gain.setTargetAtTime(level, now, 0.25); this.whistle(pitch);

    if (this.music) this.play();

    const run = Math.min(1, s.speed / 12);
    if (gnome.air < 0.4 && gnome.low < 0.4 && gnome.fallen < 0.3) for (const mark of BOOTS) if (passed(boots, this.boots, mark)) this.boot(run);
    if (dog.air < 0.4) (dog.gallop > 0.5 ? GALLOP : WALK).forEach((mark, i) => { if (passed(paws, this.paws, mark)) this.paw(run, i); });

    // Tired she pants without a pause; running, dogs breathe once a stride
    const resting = s.tired > 0.3; this.panting.gain.setTargetAtTime(resting ? 0.12 * s.tired : 0, now, 0.15);
    if (resting || dog.gallop < 0.1) return;
    if (passed(paws, this.paws, 0.45)) this.breathe(true, 0.1 * breath({ gallop: dog.gallop, tired: 0 }) * vary());
    if (passed(paws, this.paws, 0.95)) this.breathe(false, 0.08 * breath({ gallop: dog.gallop, tired: 0 }) * vary());
  }
}
