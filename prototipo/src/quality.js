/**
 * What the player can choose. Each level has a few steps, best first, and the game only moves between them.
 * scale: resolution of the scenery. detail: 0 to 4, see World.quality. sharp: resolution of the whole screen.
 * look: 'normal' draws characters and obstacles without reflections; 'light' has simpler characters and no moving shadows during the run, for phones with a modest graphics chip;
 * 'rich' adds smooth edges, sunbeams and shiny tiles, for real graphics cards.
 */
export const PRESETS = {
  low: [
    { scale: 0.85, detail: 1, sharp: 1, look: 'light' },
    { scale: 0.7, detail: 0, sharp: 1, look: 'light' },
    { scale: 0.55, detail: 0, sharp: 1, look: 'light' },
    { scale: 0.5, detail: 0, sharp: 0.9, look: 'light' },
    { scale: 0.45, detail: 0, sharp: 0.8, look: 'light' },
    { scale: 0.4, detail: 0, sharp: 0.7, look: 'light' },
  ],
  medium: [
    { scale: 1, detail: 3, sharp: 1, look: 'normal' },
    { scale: 1, detail: 2, sharp: 1, look: 'normal' },
    { scale: 1, detail: 1, sharp: 1, look: 'normal' },
    { scale: 0.85, detail: 1, sharp: 1, look: 'normal' },
    { scale: 0.7, detail: 1, sharp: 1, look: 'normal' },
    { scale: 0.6, detail: 1, sharp: 1, look: 'normal' },
  ],
  high: [
    { scale: 1, detail: 4, sharp: 1, look: 'rich' },
    { scale: 0.9, detail: 4, sharp: 1, look: 'rich' },
    { scale: 0.85, detail: 3, sharp: 1, look: 'rich' },
  ],
};
const SMOOTH = 18.5, STRUGGLING = 25; // ms a frame
const HELPED = 0.95; // a step down has to save at least this much, or the wait is not in the drawing

/** The first step whose frame fits in `budget` ms, or the last one. `cost(step)` measures one. Each step costs less than the one before, so half of the rest is ruled out each time. */
export async function choose(steps, cost, budget) {
  let from = 0, to = steps.length - 1;
  while (from < to) { const middle = (from + to) >> 1; if ((await cost(steps[middle])) <= budget) to = middle; else from = middle + 1; }
  return to;
}

/** The best level with some step that fits in `budget` ms. Medium may take up to `medium`: low is only for very old phones. */
export async function recommend(cost, budget, medium = budget) {
  for (const [name, most] of [['high', budget], ['medium', medium]]) if ((await cost(PRESETS[name].at(-1))) <= most) return name;
  return 'low';
}

const FEW = 2, MANY = 6; // drawings
/**
 * What a drawing takes, measured for about `ms`. `wait` returns when the graphics chip has finished, and on a phone that alone may take longer
 * than drawing. So a few drawings and many are timed, waiting once each: the difference between both has no waiting in it.
 */
export async function drawingTime(draw, wait, ms, clock = () => performance.now()) {
  const batch = (n) => { const from = clock(); for (let i = 0; i < n; i++) draw(); wait(); return clock() - from; }, start = clock();
  let few = Infinity, many = Infinity; // the best of each: other programs only add time
  for (let i = 0; i < 3 || clock() - start < ms; i++) { few = Math.min(few, batch(FEW)); many = Math.min(many, batch(MANY)); }
  return (many - few) / (MANY - FEW);
}

/** Keeps the picture steady: changes wait for the end of the run unless the game is really struggling. */
export class Quality {
  constructor(step, steps) { Object.assign(this, { step, steps, best: step, stuck: false, trial: null, climbed: false }); this.fresh(); }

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
    if (this.hard < 3 || this.stuck || this.step === this.steps - 1) return false;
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
    if (mostlySlow && step < this.steps - 1) {
      if (this.climbed) this.best = step + 1; // that step up was too much: do not try it again
      this.climbed = false; this.trial = { before: avg }; this.step++; return true;
    }
    if (seconds >= 10 && slow === 0 && step > this.best) { this.climbed = true; this.step--; return true; }
    return false;
  }
}
