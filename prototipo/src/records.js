// The furthest the player has got in each endless mode, in whole metres.
import { ENDLESS } from './rules.js';

export class Records {
  /** `saved`: what save() returned another day. Anything strange counts as no record. */
  constructor(saved) {
    let old = null; try { old = JSON.parse(saved); } catch { /* damaged: it starts over */ }
    this.all = Object.fromEntries(Object.keys(ENDLESS).map((mode) => [mode, Number.isFinite(old?.[mode]) ? Math.max(0, Math.floor(old[mode])) : 0]));
  }
  save() { return JSON.stringify(this.all); }
  /** 0 when there is none, which includes the modes that keep no record. */
  best(mode) { return this.all[mode] ?? 0; }
  /** Keeps the metres if they are the most so far. True when they are. */
  beat(mode, metres) {
    const m = Math.floor(metres); if (!(mode in this.all) || !(m > this.all[mode])) return false;
    this.all[mode] = m; return true;
  }
}
