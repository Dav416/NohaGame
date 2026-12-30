import * as THREE from 'three';

/** The outline of the bone that fills up on the screen (#bone-shape in index.html), so the one on the path is the same. Points of its curves, in the units of that drawing. */
const START = [20, 11.3], CURVES = [
  [17.5, 10, 17.5, 0.5, 8.6, 0.5], [-1.5, 0.5, -2.5, 12.5, 4.8, 17.4], [-2.5, 22.5, -1, 34.5, 8.8, 34.5], [17, 34.5, 17, 25, 20, 23.5], [40.5, 22.3, 61, 23.5],
  [64, 25, 64, 34.5, 71.4, 34.5], [81, 34.5, 82.5, 22.5, 75.5, 17.4], [82.5, 12.5, 81.5, 0.5, 71.4, 0.5], [63, 0.5, 63.5, 10, 61, 11.3], [40.5, 12.6, 20, 11.3],
];
const WIDE = 80, MID = [40, 17.4], ROUND = 5.2; // ROUND: how far from the edge it keeps swelling

/** A solid bone one metre long, lying along x, with its colours: lighter above and darker below, like the drawing. */
export function boneGeometry() {
  const shape = new THREE.Shape(); shape.moveTo(...START);
  for (const c of CURVES) c.length === 6 ? shape.bezierCurveTo(...c) : shape.quadraticCurveTo(...c);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.2, curveSegments: 9, steps: 1, bevelEnabled: true, bevelThickness: 6.2, bevelSize: ROUND, bevelOffset: -ROUND, bevelSegments: 7 });
  g.translate(-MID[0], -MID[1], -0.6); g.rotateX(Math.PI); g.scale(1 / WIDE, 1 / WIDE, 1 / WIDE); // the drawing grows downwards
  g.deleteAttribute('uv'); smooth(g);
  const { position: p, normal: n } = g.attributes, color = new Float32Array(p.count * 3), low = new THREE.Color('#a87a45'), mid = new THREE.Color('#e0bd84'), high = new THREE.Color('#ffedc8'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const up = n.getY(i); c.copy(mid).lerp(up > 0 ? high : low, Math.abs(up) ** 1.4).toArray(color, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

/** The same solid, a little bigger all around: seen from inside it draws a line around the first one. */
export function outline(geometry, thick) {
  const g = geometry.clone(), { position: p, normal: n } = g.attributes; g.deleteAttribute('color');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * thick, p.getY(i) + n.getY(i) * thick, p.getZ(i) + n.getZ(i) * thick);
  return g;
}

/** Corners that share a place share their normal: without this every triangle would show. */
function smooth(g) {
  const p = g.attributes.position, sums = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c);
    for (let k = i; k < i + 3; k++) { const s = sums.get(key(k)); if (s) s.add(b); else sums.set(key(k), b.clone()); }
  }
  for (const s of sums.values()) s.normalize();
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const s = sums.get(key(i)); n.setXYZ(i, s.x, s.y, s.z); }
}
