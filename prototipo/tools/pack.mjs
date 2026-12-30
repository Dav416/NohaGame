// Last step of `node tools/bake.mjs models`: splits models.* in one pack for the park and one for each character, with smaller numbers.
// The graphics card reads them as they are, so they also take less memory there. Each pack is loaded on its own: a new dog or landscape is another one.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stamp } from './stamp.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array, Int8Array };
const AS_THEY_ARE = ['grass']; // the game reshapes it while loading

/** Directions fit in a byte each. The fourth one is only there because cards read four at a time. */
export function smallNormals(a) {
  const out = new Int8Array((a.length / 3) * 4);
  for (let i = 0; i < a.length / 3; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, a[i * 3 + k])) * 127);
  return out;
}
/** Weights in bytes that still add up to one, or the part would shrink. */
export function smallWeights(a) {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i += 4) {
    const w = [0, 1, 2, 3].map((k) => Math.round(a[i + k] * 255)), most = w.indexOf(Math.max(...w));
    w[most] += 255 - w.reduce((x, y) => x + y); out.set(w, i);
  }
  return out;
}
const smallUv = (a) => (a.every((v) => v >= 0 && v <= 1) ? Uint16Array.from(a, (v) => Math.round(v * 65535)) : a);

const PACKS = { noha: (n) => n.startsWith('dog'), gnome: (n) => n.startsWith('gn'), park: () => true }; // the first that takes a part keeps it

export function pack() {
  const file = (n) => path.join(OUT, n), manifest = JSON.parse(fs.readFileSync(file('models.json'), 'utf8')), raw = fs.readFileSync(file('models.bin'));
  const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), { skeletons, headAt, headScale } = manifest;
  const out = { noha: { skeletons: { dog: skeletons.dog }, headAt, headScale }, gnome: { skeletons: { gnome: skeletons.gnome } }, park: {} };
  for (const k in out) Object.assign(out[k], { parts: {}, chunks: [], off: 0 });
  for (const [name, part] of Object.entries(manifest.parts)) for (const [key, [type, at, n]] of Object.entries(part)) {
    const to = out[Object.keys(PACKS).find((k) => PACKS[k](name))];
    let a = new TYPES[type](bin, at, n);
    if (type === 'Float32Array' && !AS_THEY_ARE.includes(name)) a = key === 'normal' ? smallNormals(a) : key === 'skinWeight' ? smallWeights(a) : key === 'uv' ? smallUv(a) : a;
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4;
    (to.parts[name] ??= {})[key] = [a.constructor.name, to.off, a.length]; to.chunks.push(b, Buffer.alloc(pad)); to.off += b.length + pad;
  }
  for (const [name, { chunks, off, ...index }] of Object.entries(out)) { fs.writeFileSync(file(name + '.bin'), Buffer.concat(chunks)); fs.writeFileSync(file(name + '.json'), JSON.stringify(index)); console.log(`${name}.bin: ${(off / 1e6).toFixed(1)} MB`); }
  fs.rmSync(file('models.bin')); fs.rmSync(file('models.json')); stamp();
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) pack();
