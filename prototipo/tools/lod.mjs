// Adds light versions of the trees (Far) and of the characters (Low, for the low quality level) to assets/models.*: node tools/lod.mjs
// tools/bake.mjs runs it after writing the models. Running it again replaces the light versions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array }, SIZE = { position: 3, normal: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 };
const TRUNK = 420; // triangles of a trunk seen from 40 m
/** Triangles of each part of the characters in the low quality level */
const LOW = {
  dogBody: 3600, dogStrap: 700, dogVest: 900, dogHead: 2200, dogJaw: 450, dogMouth: 120, dogTongue: 400, dogNose: 220, dogEyes: 420, dogEars: 1000,
  gnCoat: 1500, gnLeather: 700, gnPants: 600, gnBoots: 600, gnSkin: 1200, gnHat: 800, gnHair: 5000,
};
const GROW = 1.38; // half the leaves, each one larger, cover about the same

const lightTrunk = (g) => simpler(g, TRUNK);
/** Keeps some of the original points, so their normals, texture and bones stay right. */
function simpler(g, triangles) {
  const count = g.position.length / 3, [index] = MeshoptSimplifier.simplify(new Uint32Array(g.index), g.position, 3, triangles * 3, 1);
  const map = new Int32Array(count).fill(-1), keep = [], out = {};
  out.index = Uint16Array.from(index, (i) => { if (map[i] < 0) { map[i] = keep.length; keep.push(i); } return map[i]; });
  for (const k of Object.keys(g)) if (k !== 'index') out[k] = g[k].constructor.from(keep.flatMap((i) => [...g[k].subarray(i * SIZE[k], (i + 1) * SIZE[k])]));
  return out;
}
/** Every leaf card is four corners in a row. */
function lightLeaves(g) {
  const cards = g.position.length / 12, keep = [...Array(cards).keys()].filter((c) => c % 2 === 0), out = {};
  for (const k of Object.keys(g)) if (k !== 'index') out[k] = Float32Array.from(keep.flatMap((c) => [...g[k].subarray(c * 4 * SIZE[k], (c + 1) * 4 * SIZE[k])]));
  for (let c = 0; c < keep.length; c++) for (let a = 0; a < 3; a++) {
    const at = [0, 1, 2, 3].map((v) => (c * 4 + v) * 3 + a), mid = at.reduce((s, i) => s + out.position[i], 0) / 4;
    for (const i of at) out.position[i] = mid + (out.position[i] - mid) * GROW;
  }
  out.index = Uint16Array.from(keep.flatMap((_, c) => [0, 1, 2, 0, 2, 3].map((v) => c * 4 + v)));
  return out;
}

export async function addLightModels() {
  await MeshoptSimplifier.ready;
  const file = (n) => path.join(OUT, n), manifest = JSON.parse(fs.readFileSync(file('models.json'), 'utf8')), raw = fs.readFileSync(file('models.bin'));
  for (const name of Object.keys(manifest.parts)) if (/(Far|Low)$/.test(name)) delete manifest.parts[name];
  const end = Math.max(...Object.values(manifest.parts).flatMap((p) => Object.values(p).map(([type, off, n]) => off + n * TYPES[type].BYTES_PER_ELEMENT)));
  let off = Math.ceil(end / 4) * 4; const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), chunks = [Buffer.from(raw.subarray(0, off))];
  const read = (name) => Object.fromEntries(Object.entries(manifest.parts[name]).map(([k, [type, at, n]]) => [k, new TYPES[type](bin, at, n)]));
  const trees = [0, 1].flatMap((k) => [[`trunk${k}`, 'Far', lightTrunk], [`leaves${k}`, 'Far', lightLeaves]]);
  for (const [name, end, light] of [...trees, ...Object.keys(LOW).map((n) => [n, 'Low', (g) => simpler(g, LOW[n])])]) {
    const g = light(read(name)); manifest.parts[name + end] = {};
    for (const [key, arr] of Object.entries(g)) { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4; manifest.parts[name + end][key] = [arr.constructor.name, off, arr.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; }
    console.log(`${name}: ${manifest.parts[name].index[2] / 3} -> ${g.index.length / 3} triangles, ${end}`);
  }
  fs.writeFileSync(file('models.bin'), Buffer.concat(chunks)); fs.writeFileSync(file('models.json'), JSON.stringify(manifest));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await addLightModels();
