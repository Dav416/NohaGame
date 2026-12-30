/**
 * What happens between the fall and the panel: Noha drags the gnome for some metres, brakes, turns around and looks back at him, panting.
 * Only times and places, without graphics.
 */
const BRAKE = 20; // m/s each second
const PACE = 6; // m/s while she drags him: slow enough to be seen
const DRAG = 6, SHORTEST = 3, LONGEST = 14; // metres at that pace
const BEHIND = 2.4, AHEAD = 3.6; // metres that must be free around the gnome once they stop: the camera looks from behind him, and she turns ahead
export const PANEL = 2.8; // seconds from the stop to the panel
const smooth = (x, from, to) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

/** Metres she drags him after a fall. It changes a little so that they do not stop on top of an obstacle. */
export function drag(speed, dist, rows) {
  const start = dist + (speed * speed) / (2 * BRAKE); // slowing down to that pace and, at the end, from it
  const room = (d) => Math.min(...rows.map((r) => { const at = r.z - start - d; return at < 0 ? -at - BEHIND : at - AHEAD; })); // negative: something is in the way
  let best = DRAG;
  for (let more = 0.25; more <= LONGEST - DRAG && room(best) < 0; more += 0.25) for (const d of [Math.max(SHORTEST, DRAG - more), DRAG + more]) if (room(d) > room(best)) best = d;
  return best;
}

/** The slide after a fall at some speed: when they stop, and how fast they go `t` seconds after it. */
export function slide(speed, metres) {
  const pace = Math.min(speed, PACE), slows = (speed - pace) / BRAKE, brakes = slows + metres / pace;
  return { stops: brakes + pace / BRAKE, speedAt: (t) => (t < slows ? speed - BRAKE * t : t < brakes ? pace : Math.max(0, pace - BRAKE * (t - brakes))) };
}

/** t: seconds since they stopped, negative before that. turned and tired go from 0 to 1; close: the camera goes to her face; done: time for the panel. */
export const ending = (t) => ({ turned: smooth(t, 0, 1.1), tired: smooth(t, -0.7, 0.8), close: t > 0.1, done: t > PANEL });
