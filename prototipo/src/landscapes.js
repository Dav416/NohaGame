// Which landscape each metre of the run belongs to. Nothing here touches the rules: the path is the same whatever it looks like.

export const EVERY = 600; // metres of each landscape: a whole number of stretches of trees (see Strip)
export const ROUTE = ['autumn', 'snow']; // and then again from the first one
const WAY_IN = [60, 40]; // metres before and after the border in which the light and the air change

const wrap = (n, size) => ((n % size) + size) % size;
/** The start of the run always belongs to the first one, also behind the walker. */
export const landscapeAt = (metres) => ROUTE[wrap(Math.floor(Math.max(0, metres) / EVERY), ROUTE.length)];

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The nearest piece of a landscape: where it starts and ends, and how much of its light there is at that metre, from 0 to 1. */
export function piece(name, metres) {
  const turn = EVERY * ROUTE.length, start = ROUTE.indexOf(name) * EVERY, middle = start + EVERY / 2;
  const from = start + Math.max(0, Math.round((metres - middle) / turn)) * turn, to = from + EVERY;
  return { from, to, light: smooth(from - WAY_IN[0], from + WAY_IN[1], metres) * (1 - smooth(to - WAY_IN[0], to + WAY_IN[1], metres)) };
}
