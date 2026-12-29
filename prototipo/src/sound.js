// Every sound is made here with code: there are no audio files.

/** True when a cycle that goes from 0 to 1 and starts over went past `mark` between two frames. */
export const passed = (from, to, mark) => (from <= to ? mark > from && mark <= to : mark > from || mark <= to);

/** Loudness and tone of the wind at a speed in metres per second. */
export function windAt(speed) {
  const k = Math.min(1, Math.max(0, speed - 2) / 24);
  return { level: 0.45 * k ** 1.1, pitch: 480 + 520 * k };
}

/** How loud she breathes, from 0 to 1. */
export const breath = ({ gallop, tired }) => Math.max(0.45 * gallop, tired);

// Moments of the stride at which each foot lands. They follow the legs in gnome.js and noha.js.
const BOOTS = [0.25, 0.75], GALLOP = [0.27, 0.18, 0.81, 0.67], WALK = [0.27, 0.77, 0.52, 0.02];
const PANTS = 3.6; // breaths a second when she is tired: the same as her tongue

export class Sound {
  /** `make` creates the audio context. Browsers only allow it after a tap or a key, so call start() from one. */
  constructor(make = () => new (globalThis.AudioContext || globalThis.webkitAudioContext)()) { Object.assign(this, { make, ctx: null, on: true, paused: false, boots: 0, paws: 0, air: 0, side: 1, breaths: 12, effort: 1 }); }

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
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Breath has more body than plain noise: each step keeps part of the one before
    this.breath = ctx.createBuffer(1, data.length, ctx.sampleRate); const full = this.breath.getChannelData(0);
    for (let i = 0, slow = 0; i < data.length; i++) { slow = 0.82 * slow + 0.3 * data[i]; full[i] = 1.6 * slow + 0.25 * data[i]; }
    const hiss = ctx.createBufferSource(); hiss.buffer = this.noise; hiss.loop = true;
    this.wind = ctx.createGain(); this.wind.gain.value = 0; this.wind.connect(this.out);
    // A soft breath below. On its own, swelling evenly, it would sound like waves
    const breeze = ctx.createBiquadFilter(), low = ctx.createGain(); breeze.type = 'lowpass'; breeze.frequency.value = 280; low.gain.value = 0.1;
    hiss.connect(breeze).connect(low).connect(this.wind);
    // The whistle: very narrow bands whose note wanders, each at its own uneven pace
    this.whistles = [[1, 0.9, [0.23, 0.61, 1.37]], [1.52, 0.4, [0.31, 0.83, 1.71]]].map(([ratio, level, paces]) => {
      const first = ctx.createBiquadFilter(), second = ctx.createBiquadFilter(), g = ctx.createGain(); g.gain.value = level;
      for (const f of [first, second]) { f.type = 'bandpass'; f.Q.value = 16; f.frequency.value = 480 * ratio; }
      paces.forEach((pace, i) => { const o = ctx.createOscillator(), bend = ctx.createGain(); o.frequency.value = pace; bend.gain.value = [170, 110, 50][i]; o.connect(bend); for (const f of [first, second]) bend.connect(f.detune); o.start(); }); // cents
      hiss.connect(first).connect(second).connect(g).connect(this.wind);
      return { ratio, bands: [first, second] };
    });
    hiss.start();
  }

  /** Stops everything at once: pause, another tab, or sound switched off. */
  pause(paused = this.paused) {
    this.paused = paused; if (!this.ctx) return;
    const done = paused || !this.on ? this.ctx.suspend() : this.ctx.resume();
    done?.catch?.(() => {}); // the browser may still refuse
  }
  toggle(on) { this.on = on; this.pause(); }

  /** A short piece of noise through a filter. */
  puff({ level, tone, q = 1, type = 'bandpass', attack = 0.002, length, pan = 0, wait = 0 }) {
    const { ctx } = this, t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.frequency.value = tone; f.Q.value = q; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * 1.5, length + 0.02);
  }
  /** A low note that falls: the body of a blow. */
  thud({ level, from, to, length, pan = 0 }) {
    const { ctx } = this, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length); p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + length + 0.02);
  }

  /** While the browser has not allowed sound yet, nothing is prepared: it would all pile up. */
  get live() { return this.on && !this.paused && this.ctx?.state === 'running'; }

  /** The leash goes tight towards `dir` (-1 or 1). `strength`: 1 when she throws him, less when he can still hold her. */
  tug(dir, strength = 1) {
    if (!this.live) return;
    const pan = 0.5 * dir;
    this.thud({ level: 0.75 * strength, from: 150, to: 42, length: 0.14 + 0.18 * strength, pan });
    this.puff({ level: 0.55 * strength, tone: 1700, q: 0.7, length: 0.07, pan }); // the strap snapping
    this.puff({ level: 0.3 * strength, tone: 320, q: 0.8, length: 0.22, pan });
  }

  /** One breath of a dog, out or in: rough air through an open mouth. No two are alike. `deep`: the one after a pause. */
  breathe(out, level, deep = false) {
    const { ctx } = this, r = (a, b) => a + (b - a) * Math.random();
    const t = ctx.currentTime + r(0, 0.03), long = (out ? 0.19 : 0.14) * r(0.85, 1.12) * (deep ? 1.35 : 1), size = r(0.88, 1.12);
    this.effort = Math.min(1.2, Math.max(0.7, this.effort + r(-0.13, 0.13))); // she pants in waves, not like a clock
    const air = ctx.createBufferSource(), shape = ctx.createGain(), cut = ctx.createBiquadFilter(); air.buffer = this.breath; cut.type = 'highpass'; cut.frequency.value = out ? 380 : 650;
    // Out: a quick push that trails off. In: it builds up and is cut short. The trembling is the air breaking up on her tongue
    const top = level * this.effort * (deep ? 1.25 : 1), n = 48; let tremble = 0;
    shape.gain.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => {
      const x = i / (n - 1); tremble = tremble * 0.6 + r(-0.22, 0.22);
      return top * Math.sin(Math.PI * x ** (out ? 0.6 : 1.35)) * (1 + tremble);
    }), t, long);
    // Wide bands: narrow ones ring, and then it sounds like a machine
    for (const [tone, q, gain] of out ? [[780, 0.9, 1], [1600, 1, 0.8], [3100, 0.9, 0.5]] : [[1300, 0.9, 0.7], [2400, 1, 0.8], [4200, 0.9, 0.45]]) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; g.gain.value = gain;
      f.frequency.setValueAtTime(tone * size * 1.1, t); f.frequency.linearRampToValueAtTime(tone * size * (out ? 0.8 : 1.25), t + long);
      air.connect(f).connect(g).connect(cut);
    }
    cut.connect(shape).connect(this.out); air.start(t, Math.random() * 1.5, long + 0.02);
    if (out && Math.random() < 0.22) this.puff({ level: 0.25 * top, tone: r(2600, 3800), q: 3, length: 0.014, wait: long * r(0.7, 1) }); // a wet tongue
  }

  /** The walker jumps like a spring: the note leaps up and wobbles until it dies. */
  boing() {
    if (!this.live) return;
    const { ctx } = this, t = ctx.currentTime, long = 0.6, note = 190 * (0.95 + 0.1 * Math.random()), g = ctx.createGain();
    const wobble = ctx.createOscillator(), depth = ctx.createGain(); wobble.frequency.setValueAtTime(15, t); wobble.frequency.linearRampToValueAtTime(9, t + long); depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(260, t + 0.1); depth.gain.linearRampToValueAtTime(60, t + long); wobble.connect(depth); // cents
    // It has to last, or only the first knock is heard
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42, t + 0.008); g.gain.exponentialRampToValueAtTime(0.2, t + long * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t + long); g.connect(this.out);
    for (const [ratio, level, type] of [[1, 1, 'triangle'], [2.01, 0.35, 'sine'], [3.9, 0.12, 'sine']]) {
      const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; v.gain.value = level; depth.connect(o.detune);
      o.frequency.setValueAtTime(note * ratio, t); o.frequency.exponentialRampToValueAtTime(note * ratio * 2.1, t + 0.13); o.frequency.exponentialRampToValueAtTime(note * ratio * 1.7, t + long);
      o.connect(v).connect(g); o.start(t); o.stop(t + long);
    }
    // The metal of the spring. Small speakers hardly play the low notes above: this is what they let through
    const metal = ctx.createOscillator(), ring = ctx.createBiquadFilter(), sweep = ctx.createGain(), v = ctx.createGain(); metal.type = 'sawtooth'; ring.type = 'bandpass'; ring.Q.value = 3; v.gain.value = 0.9; depth.connect(metal.detune);
    metal.frequency.setValueAtTime(note, t); metal.frequency.exponentialRampToValueAtTime(note * 2.1, t + 0.13); metal.frequency.exponentialRampToValueAtTime(note * 1.7, t + long);
    ring.frequency.setValueAtTime(700, t); ring.frequency.exponentialRampToValueAtTime(1700, t + 0.13); ring.frequency.exponentialRampToValueAtTime(1000, t + long); sweep.gain.value = 450; wobble.connect(sweep).connect(ring.frequency);
    metal.connect(ring).connect(v).connect(g); metal.start(t); metal.stop(t + long);
    wobble.start(t); wobble.stop(t + long);
  }

  /** Barks `times` in a row. A big female: a full chest, but higher than a male. `pan`: -1 left, 1 right. */
  bark(pan = 0, times = 1) {
    if (!this.live) return;
    const { ctx } = this, loud = 1.2, mood = 0.95 + 0.1 * Math.random();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + 0.29 * i, long = 0.19, note = 265 * mood * (1 + 0.07 * i);
      const mouth = ctx.createGain(), side = ctx.createStereoPanner(); side.pan.value = Math.max(-0.6, Math.min(0.6, pan)); mouth.connect(side).connect(this.out);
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

  /** Once a tick. s: { speed, tired, gnome, dog }, the characters as they have just moved. */
  frame(s) {
    const { gnome, dog } = s, vary = () => 0.8 + 0.4 * Math.random();
    const boots = this.boots, paws = this.paws, air = this.air; this.boots = gnome.phase; this.paws = dog.phase; this.air = (dog.t * PANTS) % 1;
    if (!this.live) return;
    const now = this.ctx.currentTime, { level, pitch } = windAt(s.speed);
    this.wind.gain.setTargetAtTime(level, now, 0.25); for (const { ratio, bands } of this.whistles) for (const f of bands) f.frequency.setTargetAtTime(pitch * ratio, now, 0.25);

    const run = Math.min(1, s.speed / 12);
    if (gnome.air < 0.4 && gnome.low < 0.4 && gnome.fallen < 0.3) for (const mark of BOOTS) if (passed(boots, this.boots, mark)) {
      this.side = -this.side; const v = vary(), pan = 0.12 * this.side;
      this.puff({ level: (0.17 + 0.2 * run) * v, tone: 1050 * v, q: 0.9, length: 0.08, pan }); this.thud({ level: (0.12 + 0.12 * run) * v, from: 170 * v, to: 70, length: 0.07, pan });
    }
    if (dog.air < 0.4) (dog.gallop > 0.5 ? GALLOP : WALK).forEach((mark, i) => { if (passed(paws, this.paws, mark)) this.puff({ level: (0.16 + 0.21 * run) * vary(), tone: 2300 * vary(), q: 1.3, length: 0.045, pan: i % 2 ? 0.2 : -0.2 }); });

    // Running, dogs breathe once a stride; tired, much faster and with her tongue
    const loud = breath({ gallop: dog.gallop, tired: s.tired }), resting = s.tired > 0.3;
    if (loud < 0.05) return;
    const out = resting ? passed(air, this.air, 0) : passed(paws, this.paws, 0.45), into = resting ? passed(air, this.air, 0.5) : passed(paws, this.paws, 0.95);
    // Every now and then she misses one, to swallow
    if (out && --this.breaths < 0) this.breaths = 7 + Math.floor(Math.random() * 12);
    if (this.breaths === 0) { this.rested = true; return; }
    if (out) { this.breathe(true, 0.06 * loud, this.rested); this.rested = false; }
    if (into) this.breathe(false, 0.043 * loud);
  }
}
