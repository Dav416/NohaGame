// Adds light versions of the characters (Low) to assets/models.*, for the run and for their shadows.
// tools/bake.mjs runs it after writing the models. Running it again replaces the light versions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array }, SIZE = { position: 3, normal: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 };
/** Triangles of each part of the characters in the low quality level */
const LOW = {
  dogBody: 3600, dogStrap: 700, dogVest: 900, dogHead: 2200, dogJaw: 450, dogMouth: 120, dogTongue: 400, dogNose: 220, dogEyes: 420, dogEars: 1000,
  gnCoat: 1500, gnLeather: 700, gnPants: 600, gnBoots: 600, gnSkin: 1200, gnHat: 800, gnHair: 5000,
};
/** Keeps some of the original points, so their normals, texture and bones stay right. */
function simpler(g, triangles) {
  const count = g.position.length / 3, [index] = MeshoptSimplifier.simplify(new Uint32Array(g.index), g.position, 3, triangles * 3, 1);
  const map = new Int32Array(count).fill(-1), keep = [], out = {};
  out.index = Uint16Array.from(index, (i) => { if (map[i] < 0) { map[i] = keep.length; keep.push(i); } return map[i]; });
  for (const k of Object.keys(g)) if (k !== 'index') out[k] = g[k].constructor.from(keep.flatMap((i) => [...g[k].subarray(i * SIZE[k], (i + 1) * SIZE[k])]));
  return out;
}
export async function addLightModels() {
  await MeshoptSimplifier.ready;
  const file = (n) => path.join(OUT, n), manifest = JSON.parse(fs.readFileSync(file('models.json'), 'utf8')), raw = fs.readFileSync(file('models.bin'));
  for (const name of Object.keys(manifest.parts)) if (/Low$/.test(name)) delete manifest.parts[name];
  const end = Math.max(...Object.values(manifest.parts).flatMap((p) => Object.values(p).map(([type, off, n]) => off + n * TYPES[type].BYTES_PER_ELEMENT)));
  let off = Math.ceil(end / 4) * 4; const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), chunks = [Buffer.from(raw.subarray(0, off))];
  const read = (name) => Object.fromEntries(Object.entries(manifest.parts[name]).map(([k, [type, at, n]]) => [k, new TYPES[type](bin, at, n)]));
  for (const name of Object.keys(LOW)) {
    const g = simpler(read(name), LOW[name]); manifest.parts[name + 'Low'] = {};
    for (const [key, arr] of Object.entries(g)) { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4; manifest.parts[name + 'Low'][key] = [arr.constructor.name, off, arr.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; }
    console.log(`${name}: ${manifest.parts[name].index[2] / 3} -> ${g.index.length / 3} triangles`);
  }
  fs.writeFileSync(file('models.bin'), Buffer.concat(chunks)); fs.writeFileSync(file('models.json'), JSON.stringify(manifest));
}
