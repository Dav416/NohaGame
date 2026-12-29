const FIRST = 26; // pixels until the direction is clear
const NEXT = 40; // a second action in the same touch needs a longer move, so a thumb rolling back does nothing
const WAY = { right: [1, 0], left: [-1, 0], duck: [0, 1], jump: [0, -1] };

/** Turns fingers into actions, each finger on its own. Turning without lifting chains actions; going on the same way does not repeat them. */
export function createSwipes() {
  const fingers = new Map();
  return {
    down(id, x, y) { fingers.set(id, { x, y, atX: x, atY: y, last: null }); },
    up(id) { fingers.delete(id); },
    clear() { fingers.clear(); },
    /** Returns 'left', 'right', 'jump', 'duck' or null. It does not wait for the finger to lift. */
    move(id, x, y) {
      const f = fingers.get(id);
      if (!f) return null;
      const stepX = x - f.atX, stepY = y - f.atY;
      f.atX = x; f.atY = y;
      if (f.last) { // while it goes on the same way, the next action is measured from here
        const [wx, wy] = WAY[f.last], along = stepX * wx + stepY * wy, across = Math.abs(stepX * wy) + Math.abs(stepY * wx);
        if (along > 0 && along >= across) { f.x = x; f.y = y; }
      }
      const dx = x - f.x, dy = y - f.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (f.last ? NEXT : FIRST)) return null;
      const action = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'duck' : 'jump';
      f.x = x; f.y = y;
      if (action === f.last) return null;
      return (f.last = action);
    },
  };
}
