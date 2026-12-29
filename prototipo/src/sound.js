// Every sound is made here with code: there are no audio files.

/** True when a cycle that goes from 0 to 1 and starts over went past `mark` between two frames. */
export const passed = (from, to, mark) => (from <= to ? mark > from && mark <= to : mark > from || mark <= to);

/** Loudness and tone of the wind at a speed in metres per second. */
export function windAt(speed) {
  const k = Math.min(1, Math.max(0, speed - 2) / 24);
  return { level: 0.42 * k ** 1.1, pitch: 260 + 1100 * k };
}

/** How loud she breathes, from 0 to 1. */
export const breath = ({ gallop, tired }) => Math.max(0.45 * gallop, tired);

// Moments of the stride at which each foot lands. They follow the legs in gnome.js and noha.js.
const BOOTS = [0.25, 0.75], GALLOP = [0.27, 0.18, 0.81, 0.67], WALK = [0.27, 0.77, 0.52, 0.02];
const PANTS = 3.6; // breaths a second when she is tired: the same as her tongue

export class Sound {
  /** `make` creates the audio context. Browsers only allow it after a tap or a key, so call start() from one. */
  constructor(make = () => new (globalThis.AudioContext || globalThis.webkitAudioContext)()) { Object.assign(this, { make, ctx: null, on: true, paused: false, boots: 0, paws: 0, air: 0, side: 1 }); }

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
    this.out = ctx.createGain(); this.out.gain.value = 0.8; this.out.connect(soft).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss = ctx.createBufferSource(); hiss.buffer = this.noise; hiss.loop = true;
    this.windTone = ctx.createBiquadFilter(); this.windTone.type = 'bandpass'; this.windTone.Q.value = 0.6; this.windTone.frequency.value = 260;
    this.wind = ctx.createGain(); this.wind.gain.value = 0;
    // Gusts: the wind never blows evenly
    const gust = ctx.createOscillator(), depth = ctx.createGain(), sway = ctx.createGain(); gust.frequency.value = 0.37; depth.gain.value = 0.22; gust.connect(depth).connect(sway.gain);
    hiss.connect(this.windTone).connect(this.wind).connect(sway).connect(this.out); hiss.start(); gust.start();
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

  /** Barks `times` in a row. A big female: a full chest, but higher than a male. `pan`: -1 left, 1 right. */
  bark(pan = 0, times = 1) {
    if (!this.live) return;
    const { ctx } = this, mood = 0.95 + 0.1 * Math.random();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + 0.29 * i, long = 0.19, note = 265 * mood * (1 + 0.07 * i);
      const mouth = ctx.createGain(), side = ctx.createStereoPanner(); side.pan.value = Math.max(-0.6, Math.min(0.6, pan)); mouth.connect(side).connect(this.out);
      mouth.gain.setValueAtTime(0, t); mouth.gain.linearRampToValueAtTime(1, t + 0.012); mouth.gain.setValueAtTime(1, t + 0.07); mouth.gain.exponentialRampToValueAtTime(0.0001, t + long);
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
    this.wind.gain.setTargetAtTime(level, now, 0.25); this.windTone.frequency.setTargetAtTime(pitch, now, 0.25);

    const run = Math.min(1, s.speed / 12);
    if (gnome.air < 0.4 && gnome.low < 0.4 && gnome.fallen < 0.3) for (const mark of BOOTS) if (passed(boots, this.boots, mark)) {
      this.side = -this.side; const v = vary(), pan = 0.12 * this.side;
      this.puff({ level: (0.1 + 0.12 * run) * v, tone: 750 * v, q: 0.9, length: 0.07, pan }); this.thud({ level: (0.1 + 0.1 * run) * v, from: 120 * v, to: 60, length: 0.07, pan });
    }
    if (dog.air < 0.4) (dog.gallop > 0.5 ? GALLOP : WALK).forEach((mark, i) => { if (passed(paws, this.paws, mark)) this.puff({ level: (0.035 + 0.05 * run) * vary(), tone: 2300 * vary(), q: 1.6, length: 0.035, pan: i % 2 ? 0.2 : -0.2 }); });

    // Running, dogs breathe once a stride; tired, much faster and with her tongue
    const loud = breath({ gallop: dog.gallop, tired: s.tired }), resting = s.tired > 0.3;
    if (loud < 0.05) return;
    const out = resting ? passed(air, this.air, 0) : passed(paws, this.paws, 0.45), into = resting ? passed(air, this.air, 0.5) : passed(paws, this.paws, 0.95);
    if (out) this.puff({ level: 0.2 * loud * vary(), tone: 1150 * vary(), q: 1.3, attack: 0.03, length: 0.13 });
    if (into) this.puff({ level: 0.1 * loud * vary(), tone: 1900 * vary(), q: 1.8, attack: 0.04, length: 0.11 });
  }
}
