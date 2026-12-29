// How loud the player wants each sound. 100 is the volume it was mixed at.
export const MAX = 150;

/** The sections of the settings, with the sounds of each one. */
export const GROUPS = [
  { title: 'Noha', sounds: [['barks', 'Ladridos'], ['panting', 'Jadeo'], ['paws', 'Pasos'], ['pulls', 'Jalones']] },
  { title: 'Ambiente', sounds: [['music', 'Música'], ['wind', 'Viento'], ['boots', 'Pasos del enano'], ['crashes', 'Choques']] },
];
export const NAMES = GROUPS.flatMap((g) => g.sounds.map(([name]) => name));

export class Mixer {
  /** `saved`: what save() returned another day. Anything it does not understand stays at its default. */
  constructor(saved) {
    this.reset(); let old = null;
    try { old = JSON.parse(saved); } catch { /* damaged: the defaults stay */ }
    for (const name of NAMES) { const one = old?.[name]; if (Number.isFinite(one?.volume)) { this.set(name, one.volume); this.mute(name, one.muted === true); } }
  }
  reset() { this.all = Object.fromEntries(NAMES.map((name) => [name, { volume: 100, muted: false }])); }
  save() { return JSON.stringify(this.all); }
  volume(name) { return this.all[name].volume; }
  muted(name) { return this.all[name].muted; }
  set(name, volume) { this.all[name] = { volume: Math.min(MAX, Math.max(0, volume)), muted: false }; }
  mute(name, muted) { this.all[name].muted = muted; }
  /** What the sound is multiplied by. Curved, because the ear notices proportions and not differences. */
  gain(name) { const { volume, muted } = this.all[name]; return muted ? 0 : (volume / 100) ** 1.6; }
}
