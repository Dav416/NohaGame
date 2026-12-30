// Where to stand to see something whole in a part of the screen: no graphics, only numbers.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The closest place from which every point falls inside a window of the screen, without turning the camera.
 * points: [x, y, z]. axes: { right, up, ahead }, the directions of the camera, each of length 1.
 * window: { left, right, bottom, top }, from -1 to 1 across the screen. fov: degrees from top to bottom. aspect: width / height.
 */
export function standAt(points, { right, up, ahead }, window, fov, aspect) {
  const tall = Math.tan((fov * Math.PI) / 360), wide = tall * aspect;
  /** Along one side of the screen: how far back it has to be, and then where the middle is. */
  const side = (axis, from, to) => {
    const low = Math.min(...points.map((p) => dot(p, axis) - from * dot(p, ahead))), high = Math.max(...points.map((p) => dot(p, axis) - to * dot(p, ahead)));
    return { depth: (low - high) / (to - from), at: (depth) => (low + from * depth + high + to * depth) / 2 };
  };
  const x = side(right, window.left * wide, window.right * wide), y = side(up, window.bottom * tall, window.top * tall);
  const depth = Math.min(x.depth, y.depth), a = x.at(depth), b = y.at(depth);
  return [0, 1, 2].map((i) => right[i] * a + up[i] * b + ahead[i] * depth);
}
