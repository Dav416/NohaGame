import { TUNING } from './rules.js';

/** More than three flashes a second can harm people sensitive to light. */
export const BLINKS = 3;
/** How much the gnome glows, from 0 to 1, with `left` seconds in which nothing can hurt him. calm: a steady glow, for whoever asked for less motion. */
export function blink(left, calm = false) {
  if (left <= 0) return 0;
  return calm ? 0.6 : 0.5 - 0.5 * Math.cos((1 - left / TUNING.safeTime) * BLINKS * 2 * Math.PI);
}
