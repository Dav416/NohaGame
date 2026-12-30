import * as THREE from 'three';

const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array, Int8Array };
const SIZE = { position: 3, normal: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 };

/** The same picture at half its size, already turned the way the card wants it. Older browsers keep the whole one. */
async function halve(t) {
  try {
    const { width, height } = t.image, image = await createImageBitmap(t.image, { resizeWidth: width / 2, resizeHeight: height / 2, resizeQuality: 'high', imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    t.image = image; t.flipY = false;
  } catch { /* as it was */ }
}

/** `packs`: the landscape and the characters to load. `modest`: relief at half its size, for devices with little memory to spare. */
export async function loadAssets(renderer, onProgress = () => {}, modest = false, packs = ['park', 'props', 'noha', 'gnome']) {
  const base = new URL('../assets/', import.meta.url).href;
  const marks = await fetch(base + 'index.json').then((r) => r.json()), at = (file) => `${base + file}?v=${marks[file]}`; // see sw.js
  let done = 0;
  const total = 15 + packs.length;
  const tick = (v) => { onProgress(++done / total); return v; };
  const get = async (file, kind) => {
    const r = await fetch(at(file));
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return r[kind]();
  };
  const loader = new THREE.TextureLoader();
  const texture = async (file, { color = true, repeat = true, relief = false } = {}) => {
    const t = await loader.loadAsync(at(`${file}.webp`)); if (relief && modest) await halve(t);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = color ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1; // relief far away is not seen, and this is costly
    return tick(t);
  };
  const surface = async (name, rough) => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      texture(`${name}_color`), texture(`${name}_normal`, { color: false, relief: true }), rough ? texture(`${name}_rough`, { color: false, relief: true }) : null,
    ]);
    return { map, normalMap, ...(roughnessMap && { roughnessMap }) };
  };
  const [models, path, bark, noha, leaf, props, sky, valley, winter, pines, autumn, fallen] = await Promise.all([
    Promise.all(packs.map(async (p) => { const [index, bin] = await Promise.all([get(p + '.json', 'json'), get(p + '.bin', 'arrayBuffer')]); return tick({ ...index, bin }); })),
    surface('path', true), surface('bark'), surface('noha'),
    texture('leaf', { repeat: false }), texture('props', { repeat: false }), texture('sky', { repeat: false }), texture('valley', { color: false, repeat: false }),
    texture('winter', { color: false, repeat: false }), texture('pines', { color: false, repeat: false }), texture('autumn', { color: false, repeat: false }), texture('fallen'),
  ]);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  for (const t of [valley, winter]) Object.assign(t, { generateMipmaps: false, minFilter: THREE.LinearFilter, premultiplyAlpha: true, anisotropy: 1 });
  pines.premultiplyAlpha = autumn.premultiplyAlpha = true;

  const cache = {}, parts = {}, skeletons = {};
  for (const m of models) { for (const n in m.parts) parts[n] = [m.parts[n], m.bin]; Object.assign(skeletons, m.skeletons); }
  const { headAt, headScale } = models.find((m) => m.headAt);
  const geometry = (name) => {
    if (cache[name]) return cache[name];
    const g = new THREE.BufferGeometry(), [part, bin] = parts[name]; g.name = name;
    for (const [key, [type, offset, length]] of Object.entries(part)) {
      const data = new TYPES[type](bin, offset, length);
      if (key === 'index') g.setIndex(new THREE.BufferAttribute(data, 1));
      else { // small whole numbers stand for fractions: see tools/pack.mjs
        const whole = key !== 'skinIndex' && type !== 'Float32Array'; g.setAttribute(key, new THREE.BufferAttribute(data, type === 'Int8Array' ? 4 : SIZE[key], whole));
      }
    }
    return (cache[name] = g);
  };
  return { geometry, skeletons, headAt, headScale, tex: { path, bark, noha, leaf, props, sky, valley, winter, pines, autumn, fallen } };
}

/** Bones from the baked rest pose. All rest rotations are zero, so animation angles are absolute. */
export function buildRig(list) {
  const bone = {}, rest = {};
  for (const [name, parent, at] of list) {
    const b = new THREE.Bone();
    b.name = name;
    rest[name] = new THREE.Vector3(...at);
    b.position.copy(rest[name]);
    if (parent) { b.position.sub(rest[parent]); bone[parent].add(b); }
    b.userData.rest = b.position.clone();
    bone[name] = b;
  }
  const root = bone[list[0][0]];
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list.map((b) => bone[b[0]]));
  return { bone, rest, root, skeleton };
}

export function skinned(rig, geometry, material, group) {
  const m = new THREE.SkinnedMesh(geometry, material);
  m.bind(rig.skeleton, new THREE.Matrix4());
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  group.add(m);
  return m;
}
