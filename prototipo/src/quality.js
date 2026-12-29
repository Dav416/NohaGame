/** From best to lightest. scale: resolution of the scenery. detail: 0 to 2, see World.quality. sharp: resolution of the whole screen. */
export const LADDER = [
  { scale: 1, detail: 2, sharp: 1 },
  { scale: 1, detail: 1, sharp: 1 },
  { scale: 1, detail: 0, sharp: 1 },
  { scale: 0.85, detail: 0, sharp: 1 },
  { scale: 0.7, detail: 0, sharp: 1 },
  { scale: 0.6, detail: 0, sharp: 1 },
  { scale: 0.5, detail: 0, sharp: 0.9 },
  { scale: 0.5, detail: 0, sharp: 0.75 },
];
const SMOOTH = 18.5, STRUGGLING = 25; // ms a frame
const HELPED = 0.95; // a step down has to save at least this much, or the wait is not in the drawing

/** Goes down the ladder until a frame fits in `budget` ms. `cost(step)` measures one. */
export async function choose(cost, budget, from = 0) {
  for (let i = from; i < LADDER.length; i++) if ((await cost(i)) <= budget) return i;
  return LADDER.length - 1;
}

/** Keeps the picture steady: changes wait for the end of the run unless the game is really struggling. */
export class Quality {
  constructor(step) { Object.assign(this, { step, best: step, stuck: false, trial: null, climbed: false }); this.fresh(); }

  fresh() { Object.assign(this, { sum: 0, frames: 0, seconds: 0, slow: 0, hard: 0, total: 0, changed: false }); }

  /** Call it once a frame while playing. True when the step has just changed. */
  frame(ms) {
    this.sum += ms; this.frames++;
    if (this.sum < 1000) return false;
    const avg = this.sum / this.frames; this.sum = this.frames = 0;
    this.average = avg; this.seconds++; this.total += avg;
    if (avg > SMOOTH) this.slow++;
    this.hard = avg > STRUGGLING ? this.hard + 1 : 0;
    if (this.trial?.now) {
      if (++this.trial.seconds < 2) return false;
      const helped = avg < this.trial.before * HELPED; this.trial = null; this.hard = 0;
      return helped ? false : this.undo();
    }
    if (this.hard < 3 || this.stuck || this.step === LADDER.length - 1) return false;
    this.trial = { now: true, before: avg, seconds: 0 }; this.step++; this.hard = 0;
    return (this.changed = true);
  }

  undo() { this.step--; this.stuck = true; return true; }

  /** Call it between runs: the moment to change without being seen. True when the step has changed. */
  rest() {
    const { seconds, slow, changed, trial, step } = this, avg = this.total / Math.max(1, seconds), mostlySlow = seconds >= 5 && slow > seconds / 2;
    this.fresh();
    if (trial?.now) this.trial = null;
    else if (trial && seconds >= 5) { this.trial = null; if (avg >= trial.before * HELPED) return this.undo(); }
    if (changed || this.stuck) return false;
    if (mostlySlow && step < LADDER.length - 1) {
      if (this.climbed) this.best = step + 1; // that step up was too much: do not try it again
      this.climbed = false; this.trial = { before: avg }; this.step++; return true;
    }
    if (seconds >= 10 && slow === 0 && step > this.best) { this.climbed = true; this.step--; return true; }
    return false;
  }
}
