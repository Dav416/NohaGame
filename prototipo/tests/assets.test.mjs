import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ASSETS, marks } from '../tools/stamp.mjs';
import { smallNormals, smallWeights } from '../tools/pack.mjs';

const read = (n) => JSON.parse(fs.readFileSync(path.join(ASSETS, n), 'utf8'));

test('the marks are those of the files, or devices would keep old ones (node tools/stamp.mjs)', () => assert.deepEqual(read('index.json'), marks()));
test('bone weights still add up to one', () => {
  const w = smallWeights(new Float32Array([0.333, 0.333, 0.334, 0, 1, 0, 0, 0, 0.5, 0.25, 0.125, 0.125]));
  for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255);
});
test('directions keep pointing the same way', () => {
  const [x, y, z] = [0.6, -0.64, 0.48], n = smallNormals(new Float32Array([x, y, z]));
  assert.ok((n[0] * x + n[1] * y + n[2] * z) / Math.hypot(n[0], n[1], n[2]) > 0.9999);
});
test('each pack is whole: every part fits in its own file', () => {
  const BYTES = { Float32Array: 4, Uint32Array: 4, Uint16Array: 2, Uint8Array: 1, Int8Array: 1 };
  for (const [pack, some] of [['noha', 'dogBody'], ['gnome', 'gnCoat'], ['park', 'trunk0']]) {
    const { parts } = read(pack + '.json'), size = fs.statSync(path.join(ASSETS, pack + '.bin')).size; assert.ok(parts[some], pack);
    for (const [name, part] of Object.entries(parts)) {
      const points = part.position[2] / 3;
      for (const [key, [type, at, n]] of Object.entries(part)) {
        assert.ok(at % 4 === 0 && at + n * BYTES[type] <= size, `${name}.${key}`);
        if (key === 'normal') assert.equal(n / points, type === 'Int8Array' ? 4 : 3, name);
        if (key === 'skinWeight' || key === 'skinIndex') assert.equal(n, points * 4, name);
      }
    }
  }
});
