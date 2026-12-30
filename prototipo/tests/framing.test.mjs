import test from 'node:test';
import assert from 'node:assert/strict';
import { standAt } from '../src/framing.js';

const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0), unit = (a) => a.map((v) => v / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ahead = unit([1.4, -0.1, 2.6]), right = unit(cross(ahead, [0, 1, 0])), axes = { ahead, right, up: cross(right, ahead) };
const BOX = [-0.2, 0.2].flatMap((x) => [0.4, 1.3].flatMap((y) => [-3.2, -1.9].map((z) => [x, y, z])));
/** Where a point falls on the screen, from -1 to 1. */
const seen = (p, eye, fov, aspect) => { const d = p.map((v, i) => v - eye[i]), tall = Math.tan((fov * Math.PI) / 360) * dot(d, axes.ahead); return { x: dot(d, axes.right) / tall / aspect, y: dot(d, axes.up) / tall, depth: dot(d, axes.ahead) }; };

test('everything falls inside the window on any screen, and touches two opposite sides', () => {
  for (const [w, h] of [[393, 740], [393, 873], [360, 560], [320, 480], [780, 340], [1920, 1080]]) for (const bottom of [-0.2, 0, 0.35]) {
    const frame = { left: -0.9, right: 0.9, bottom, top: 0.9 }, eye = standAt(BOX, axes, frame, 52, w / h), at = BOX.map((p) => seen(p, eye, 52, w / h));
    const min = (k) => Math.min(...at.map((p) => p[k])), max = (k) => Math.max(...at.map((p) => p[k])), near = (a, b) => Math.abs(a - b) < 1e-6;
    assert.ok(min('depth') > 0, `${w}x${h}: behind the camera`);
    assert.ok(min('x') > -0.9 - 1e-6 && max('x') < 0.9 + 1e-6 && min('y') > bottom - 1e-6 && max('y') < 0.9 + 1e-6, `${w}x${h}: out of the window`);
    assert.ok((near(min('x'), -0.9) && near(max('x'), 0.9)) || (near(min('y'), bottom) && near(max('y'), 0.9)), `${w}x${h}: it could be closer`);
  }
});
