import * as THREE from 'three';

const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array };
const SIZE = { position: 3, normal: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 };

export async function loadAssets(renderer, onProgress = () => {}) {
  const base = new URL('../assets/', import.meta.url).href;
  let done = 0;
  const total = 14;
  const tick = (v) => { onProgress(++done / total); return v; };
  const get = async (file, kind) => {
    const r = await fetch(base + file);
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return r[kind]();
  };
  const loader = new THREE.TextureLoader();
  const texture = async (file, { color = true, repeat = true } = {}) => {
    const t = await loader.loadAsync(`${base + file}.webp`);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return tick(t);
  };
  const surface = async (name, rough) => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      texture(`${name}_color`), texture(`${name}_normal`, { color: false }), rough ? texture(`${name}_rough`, { color: false }) : null,
    ]);
    return { map, normalMap, ...(roughnessMap && { roughnessMap }) };
  };
  const [manifest, bin, path, ground, bark, stone, noha, leaf, sky] = await Promise.all([
    get('models.json', 'json'), get('models.bin', 'arrayBuffer').then(tick),
    surface('path', true), surface('ground'), surface('bark'), surface('stone'), surface('noha'),
    texture('leaf', { repeat: false }), texture('sky', { repeat: false }),
  ]);
  sky.mapping = THREE.EquirectangularReflectionMapping;

  const cache = {};
  const geometry = (name) => {
    if (cache[name]) return cache[name];
    const g = new THREE.BufferGeometry(); g.name = name;
    for (const [key, [type, offset, length]] of Object.entries(manifest.parts[name])) {
      const data = new TYPES[type](bin, offset, length);
      if (key === 'index') g.setIndex(new THREE.BufferAttribute(data, 1));
      else g.setAttribute(key, new THREE.BufferAttribute(data, SIZE[key]));
    }
    return (cache[name] = g);
  };
  return { geometry, skeletons: manifest.skeletons, headAt: manifest.headAt, headScale: manifest.headScale, tex: { path, ground, bark, stone, noha, leaf, sky } };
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
