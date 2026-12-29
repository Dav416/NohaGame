import * as THREE from 'three';
import { LANES } from './rules.js';
import { LOOP, SUN, Strip, bakeShade } from './park.js';
import { toActors } from './stage.js';

const HALF = 2.5; // half the width of the path
const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Cross-section of the park. It never changes along the run, so the ground can be recycled. */
export const slope = (x) => (x < -8.5 ? -((-x - 8.5) ** 1.35) * 0.22 : 0) + (x > 4 ? (x - 4) ** 1.2 * 0.075 : 0);

export class World {
  constructor(scene, assets, mat) {
    Object.assign(this, { scene, assets, mat, rows: new Map() });
    const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
    this.mesh = mesh;

    // Far away: always centred on the player
    this.far = new THREE.Group(); scene.add(this.far);
    this.far.add(this.sky(assets.tex.sky));
    this.far.add(mesh(assets.geometry('valley'), mat.distant, false), mesh(assets.geometry('city'), mat.distant, false));
    for (const o of this.far.children) { o.receiveShadow = false; o.frustumCulled = false; }
    this.far.add(this.glow());
    scene.fog = new THREE.FogExp2(new THREE.Color(0.80, 0.60, 0.46), 0.0085);

    // Ground, shifted in whole texture periods so it never appears to jump
    this.ground = new THREE.Group(); scene.add(this.ground);
    const path = new THREE.PlaneGeometry(HALF * 2, 170); path.rotateX(-Math.PI / 2); path.translate(0, 0.01, -70);
    this.uv(path, 5);
    this.ground.add(mesh(path, mat.path, false));
    for (const s of [-1, 1]) {
      const xs = s < 0 ? [-60, -40, -28, -20, -15, -12, -10, -8.5, -6, -2.4] : [2.4, 4, 6, 9, 13, 18, 26, 40];
      const pos = [], idx = [];
      xs.forEach((x, i) => { for (const z of [15, -155]) pos.push(x, slope(x) - 0.02, z); if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.uv(g, 4); g.computeVertexNormals();
      this.ground.add(mesh(g, mat.ground, false));
    }
    const curb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.15, 0.94), mat.curb, 340); curb.receiveShadow = true; this.curb = curb; curb.frustumCulled = false;
    const o = new THREE.Object3D();
    for (let i = 0; i < 340; i++) { const k = i >> 1, r = k % 20; o.position.set((i % 2 ? 1 : -1) * (HALF + 0.07), 0.03 + 0.02 * (rnd(r, i % 2) - 0.5), 12 - k); o.rotation.set(0, 0.05 * (rnd(r, 3 + (i % 2)) - 0.5), 0); o.updateMatrix(); curb.setMatrixAt(i, o.matrix); }
    this.floor = [...this.ground.children]; // path and soil
    this.ground.add(curb);

    this.plant();
    this.roadside();
    this.ground.children.forEach((m) => { m.renderOrder = 3; }); this.far.children.forEach((m) => { if (m.isMesh && !m.renderOrder) m.renderOrder = 4; });
    this.light();
    this.pennant();
    this.dust();
    this.squirrel = mesh(assets.geometry('squirrel'), mat.fur); this.squirrel.scale.setScalar(1.7); scene.add(toActors(this.squirrel));
    this.leash();
  }

  /** The sky goes last and only where nothing covers it. */
  sky(map) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, 3, -1, 1, -1, 3, 1], 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: map } }, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec3 d;void main(){vec4 p=inverse(projectionMatrix)*vec4(position.xy,1.,1.);d=(vec4(p.xyz/p.w,0.)*viewMatrix).xyz;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'uniform sampler2D map;varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(textureLod(map,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5),0.).rgb,1.);\n#include <colorspace_fragment>\n}',
    }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
  }

  /** Trees and grass for the whole loop. Nothing here is worked out again during the run: stretches only move ahead once left behind. */
  plant() {
    const { scene, assets, mat } = this, o = new THREE.Object3D(), G = (n) => assets.geometry(n), trees = [[], []], tiles = [], more = [], places = 27;
    for (let k = 0; k < places; k++) for (const s of [-1, 1, 2]) {
      const id = k * 3 + s; if (rnd(id, 1) > (s < 0 ? 0.42 : s === 1 ? 0.72 : 0.8)) continue; // the left side stays open to the valley
      const x = s < 0 ? -5 - 2.8 * rnd(id, 2) : s === 1 ? 5.2 + 2.5 * rnd(id, 2) : 11 + 7 * rnd(id, 2);
      o.position.set(x, slope(x), -(((k * LOOP) / places + 4 * rnd(id, 4)) % LOOP)); o.rotation.set(0, rnd(id, 5) * 6.28, 0); o.scale.setScalar(0.85 + 0.4 * rnd(id, 6)); o.updateMatrix();
      trees[rnd(id, 3) < 0.5 ? 0 : 1].push(o.matrix.clone());
    }
    o.rotation.order = 'ZYX';
    for (let k = 0; k < LOOP / 4; k++) for (const c of [-8.55, -4.6, 4.6, 8.55]) {
      const id = k * 7 + c, lean = Math.atan((slope(c + 1) - slope(c - 1)) / 2);
      o.position.set(c, slope(c) - 0.02, -k * 4); o.rotation.set(0, Math.floor(rnd(id) * 4) * (Math.PI / 2), lean); o.scale.set(1, 0.85 + 0.4 * rnd(id, 5), 1); o.updateMatrix(); tiles.push(o.matrix.clone());
      // Between those, for the high level: twice the grass
      o.position.z -= 2; o.rotation.y += Math.PI / 2; o.scale.y *= 0.85; o.updateMatrix(); more.push(o.matrix.clone());
    }
    // Same blades near and far, but far patches draw only a third of them.
    const near = G('grass'), thin = new THREE.BufferGeometry().setIndex(near.index);
    for (const k in near.attributes) thin.setAttribute(k, near.attributes[k]);
    this.blades = [near, thin];
    this.grass = new Strip(scene, 8, [{ near, far: thin, material: mat.grass, order: 2, receive: true, matrices: tiles }]);
    this.lush = new Strip(scene, 8, [{ near, far: thin, material: mat.grass, order: 2, receive: true, matrices: more }]);
    this.trees = new Strip(scene, 20, [0, 1].flatMap((k) => [
      { near: G('trunk' + k), far: G('trunk' + k + 'Far'), material: mat.treeBark, order: 1, receive: true, matrices: trees[k] },
      { near: G('leaves' + k), far: G('leaves' + k + 'Far'), material: mat.leaves, order: 1, receive: false, matrices: trees[k] },
    ]));
    this.casters = [0, 1].flatMap((k) => [{ geometry: G('trunk' + k), matrices: trees[k], channel: 0 }, { geometry: G('leaves' + k), matrices: trees[k], channel: 1, map: assets.tex.leaf }]);
  }

  /** Works out the shadows of the park. Once, while loading. */
  bake(renderer) {
    const still = (mesh, channel) => ({ geometry: mesh.geometry, channel, matrices: Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; }) });
    this.mat.park.value = bakeShade(renderer, [...this.casters, still(this.lamps[0], 0), still(this.curb, 2)]);
  }

  /** Lamps, fallen leaves, flowers and drifting leaves: near things passing by are what make speed visible. */
  roadside() {
    const { scene, assets, mat } = this, o = new THREE.Object3D(), c = new THREE.Color();
    const make = (g, m, n, cast) => { const i = new THREE.InstancedMesh(g, m, n); i.castShadow = cast; i.receiveShadow = !cast; i.frustumCulled = false; return i; };
    const post = new THREE.LatheGeometry([[0.13, 0], [0.13, 0.12], [0.07, 0.2], [0.05, 0.5], [0.042, 3.1], [0.09, 3.16], [0.05, 3.22]].map((p) => new THREE.Vector2(...p)), 10);
    const globe = new THREE.SphereGeometry(0.19, 14, 10); globe.translate(0, 3.42, 0);
    this.lamps = [make(post, mat.lamp, 18, false), make(globe, mat.glow, 18, false)];
    for (let i = 0; i < 18; i++) { o.position.set(i % 2 ? 3.05 : -3.05, 0, 10 - (i >> 1) * 20 - (i % 2 ? 10 : 0)); o.updateMatrix(); for (const l of this.lamps) l.setMatrixAt(i, o.matrix); }
    // These repeat every 20 m, like the ground they lie on
    const flat = new THREE.PlaneGeometry(0.17, 0.17); flat.rotateX(-Math.PI / 2);
    const litter = make(flat, mat.drift, 1260, false);
    const petals = new THREE.BufferGeometry(), pp = [], pc = [], pn = [], pi = [];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283, b = pp.length / 3; for (const [r, h, w] of [[0, 0.2, 0], [0.045, 0.225, 0.42], [0.045, 0.225, -0.42], [0.072, 0.215, 0]]) { pp.push(Math.cos(a + w) * r, h, Math.sin(a + w) * r); pc.push(1, 1, r ? 1 : 0.35); pn.push(0, 1, 0); } pi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    petals.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); petals.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); petals.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); petals.setIndex(pi);
    const flowers = make(petals, mat.petals, 1260, false);
    for (let i = 0; i < 1260; i++) {
      const k = i % 180, tile = Math.floor(i / 180), z = 12 - tile * 20 - rnd(k, 11) * 20, side = rnd(k, 12) < 0.5 ? -1 : 1;
      const x = side * (2.42 - 2.3 * rnd(k, 13) ** 2.2);
      o.position.set(x, 0.022 + 0.012 * rnd(k, 14), z); o.rotation.set(0.25 * (rnd(k, 15) - 0.5), rnd(k, 16) * 6.28, 0.25 * (rnd(k, 17) - 0.5)); o.scale.setScalar(0.6 + 0.8 * rnd(k, 18)); o.updateMatrix(); litter.setMatrixAt(i, o.matrix);
      litter.setColorAt(i, c.setHSL(0.045 + 0.075 * rnd(k, 19), 0.75, 0.42 + 0.2 * rnd(k, 20)));
      const clump = Math.floor(k / 9), fx = (clump % 2 ? 1 : -1) * (3 + 3.6 * rnd(clump, 21) + 0.8 * (rnd(k, 22) - 0.5));
      o.position.set(fx, slope(fx) - 0.02, 12 - tile * 20 - rnd(clump, 23) * 19 - 0.9 * rnd(k, 24)); o.rotation.set(0, rnd(k, 25) * 6.28, 0); o.scale.setScalar(0.9 + 0.7 * rnd(k, 26)); o.updateMatrix(); flowers.setMatrixAt(i, o.matrix);
      flowers.setColorAt(i, c.set(['#ffd23c', '#ffffff', '#c77dff', '#ff7a4d'][clump % 4]));
    }
    this.ground.add(...this.lamps, litter, flowers); this.small = [litter, flowers];
    this.drift = make(new THREE.PlaneGeometry(0.15, 0.15), mat.drift, 70, false);
    for (let i = 0; i < 70; i++) this.drift.setColorAt(i, c.setHSL(0.05 + 0.09 * rnd(i, 31), 0.8, 0.5));
    scene.add(this.drift);
  }
  blow(z, t) {
    const o = (this._o ??= new THREE.Object3D()), S = 44;
    for (let i = 0; i < 70; i++) {
      const y = 5.5 - ((rnd(i, 32) * 5.5 + t * (0.5 + 0.5 * rnd(i, 33))) % 5.5), w = -((rnd(i, 34) * S + t * 1.5) % S), zz = w - Math.floor((w - z - 4) / S + 1) * S;
      o.position.set((rnd(i, 35) - 0.5) * 15 + Math.sin(t * 1.3 + i) * 0.5, y, zz); o.rotation.set(t * (1 + rnd(i, 36) * 2) + i, t * 1.4 + i, 0); o.updateMatrix(); this.drift.setMatrixAt(i, o.matrix);
    }
    this.drift.instanceMatrix.needsUpdate = true;
  }

  /** Draws one of everything once, so nothing has to be prepared in the middle of a run. It only counts if the camera sees it, and in the menu it looks backwards. */
  warmUp(camera, draw) {
    const at = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6).add(camera.position), puff = this.puffs[0].s;
    const all = ['log', 'branch', 'bench', 'rock', 'bin', 'tree'].map((look, i) => this.makeRow({ id: -1 - i, look, lanes: [1], z: 0 }));
    for (const o of [...all, this.squirrel, this.flag, puff]) o.position.set(at.x, 0, at.z);
    puff.position.y = at.y; puff.visible = this.squirrel.visible = this.flag.visible = true;
    const park = [...this.trees.all, ...this.grass.all, ...this.lush.all].flat(); for (const m of park) { m.visible = true; m.frustumCulled = false; }
    draw(); for (const m of park) m.frustumCulled = true;
    this.scenery(0);
    for (const g of all) this.scene.remove(g); puff.visible = this.squirrel.visible = this.flag.visible = false; this.mark(0);
  }

  uv(g, period) { const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / period + 0.5, -p.getZ(i) / period); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  leafDepth() { return (this._ld ??= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.assets.tex.leaf, alphaTest: 0.5, side: THREE.DoubleSide })); }

  soft(stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of stops) g.addColorStop(t, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
  glow() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft([[0, 0.9], [0.12, 0.42], [0.4, 0.13], [1, 0]]), color: new THREE.Color(1, 0.72, 0.42), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 })); s.position.copy(SUN).multiplyScalar(3000); s.scale.setScalar(2600); return s; }

  light() {
    this.sun = new THREE.DirectionalLight(new THREE.Color(1, 0.72, 0.43), 5.2); this.sun.castShadow = true;
    // The sun only has to look at the path, where everything that moves is: seen from it, that is this box around the point it aims at
    const right = (this._r = new THREE.Vector3(0, 1, 0).cross(SUN).normalize()), up = (this._u = SUN.clone().cross(right)), corner = new THREE.Vector3(), box = { left: 0, right: 0, top: 0, bottom: 0, near: 1, far: 70 };
    for (const x of [-2.9, 2.9]) for (const y of [0, 4.6]) for (const z of [8, -21]) {
      const a = corner.set(x, y, z).dot(right), b = corner.dot(up);
      box.left = Math.min(box.left, a); box.right = Math.max(box.right, a); box.bottom = Math.min(box.bottom, b); box.top = Math.max(box.top, b);
    }
    Object.assign(this.sun.shadow.camera, box); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
    this.bounce = new THREE.DirectionalLight(new THREE.Color(1, 0.86, 0.70), 1.15);
    this.scene.add(this.sun, this.sun.target, this.bounce, this.bounce.target, new THREE.HemisphereLight(new THREE.Color(0.62, 0.74, 1), new THREE.Color(0.36, 0.27, 0.15), 1.25));
    const blob = new THREE.PlaneGeometry(1, 1); blob.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ map: this.soft([[0, 0.75], [0.5, 0.35], [1, 0]]), color: 0x000000, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
    this.blobs = [new THREE.Mesh(blob, m), new THREE.Mesh(blob, m.clone())]; this.blobs[0].scale.set(0.95, 1, 1.9); this.blobs[1].scale.set(0.85, 1, 0.85); this.scene.add(...this.blobs);
  }

  dust() {
    const n = 90, t = this.soft([[0, 0.5], [0.5, 0.2], [1, 0]]); this.puffs = []; this.nextPuff = 0;
    for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(0.85, 0.62, 0.42), transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; this.scene.add(toActors(s)); this.puffs.push({ s, life: 0, v: new THREE.Vector3() }); }
  }
  puff(x, y, z, size = 0.35, power = 1) { const p = this.puffs[this.nextPuff++ % this.puffs.length]; p.life = p.max = 0.55 + 0.35 * Math.random(); p.size = size; p.s.position.set(x, y, z); p.v.set((Math.random() - 0.5) * power, (0.3 + Math.random() * 0.8) * power, (0.3 + Math.random()) * power); p.s.visible = true; p.s.material.rotation = Math.random() * 6; }
  burst(x, y, z) { for (let i = 0; i < 16; i++) this.puff(x + (Math.random() - 0.5) * 0.7, y + Math.random() * 0.6, z, 0.55, 2.2); }

  leash() {
    const N = 20, g = new THREE.BufferGeometry(), idx = []; this.leashPos = new Float32Array(N * 4 * 3);
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); }
    g.setAttribute('position', new THREE.BufferAttribute(this.leashPos, 3)); g.setIndex(idx); this.leashMesh = new THREE.Mesh(g, this.mat.leash); this.leashMesh.castShadow = true; this.leashMesh.frustumCulled = false; this.scene.add(toActors(this.leashMesh));
  }
  drawLeash(a, b, sag, t) {
    const N = 20, P = this.leashPos, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), hump = 4 * u * (1 - u), over = Math.max(0, 1 - Math.abs(u - 0.8) / 0.2) * 0.045; // rides over her hips
      const x = a.x + dx * u + Math.sin(t * 38 + u * 9) * 0.006 * hump, y = a.y + (b.y - a.y) * u - sag * hump + over, z = a.z + dz * u;
      [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([p, q], k) => { const j = (i * 4 + k) * 3; P[j] = x + nx * p * 0.012; P[j + 1] = y + q * 0.006; P[j + 2] = z + nz * p * 0.012; });
    }
    this.leashMesh.geometry.attributes.position.needsUpdate = true; this.leashMesh.geometry.computeVertexNormals();
  }

  makeRow(row) {
    const { assets: a, mat: m, mesh } = this, g = new THREE.Group(), G = (n) => a.geometry(n);
    if (row.look === 'log') g.add(mesh(G('log'), m.bark));
    else if (row.look === 'branch') { const l = mesh(G('branchLeaves'), m.leaves); l.customDepthMaterial = this.leafDepth(); g.add(mesh(G('branch'), m.bark), l); if (row.id % 2) g.scale.x = -1; }
    else for (const lane of row.lanes) {
      const o = new THREE.Group(); o.position.x = LANES[lane]; g.add(o);
      if (row.look === 'bench') o.add(mesh(G('bench'), m.stone));
      else if (row.look === 'rock') { o.add(mesh(G('rock'), m.stone)); o.rotation.y = rnd(row.id, lane) * 6; }
      else if (row.look === 'bin') { const b = mesh(G('bin'), m.bin); b.scale.setScalar(1.12); o.add(b); }
      else { const l = mesh(G('saplingLeaves'), m.leaves); l.customDepthMaterial = this.leafDepth(); o.add(mesh(G('sapling'), m.bark), l); o.rotation.y = rnd(row.id, lane) * 6; }
    }
    g.position.z = -row.z; this.scene.add(toActors(g));
    return g;
  }

  /** The red flag of the record: a pole on each side and a line across the path. */
  pennant() {
    const g = (this.flag = new THREE.Group()), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.02, 0.02), side: THREE.DoubleSide }), silk = red.clone(), wood = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.66, 0.52) });
    const pole = new THREE.CylinderGeometry(0.035, 0.045, 3.1, 8), line = new THREE.PlaneGeometry(HALF * 2, 0.32); pole.translate(0, 1.55, 0); line.rotateX(-Math.PI / 2);
    this.cloth = new THREE.PlaneGeometry(1.15, 0.75, 12, 1); this.cloth.translate(0.575, 2.65, 0); silk.vertexColors = true; this.cloth.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.cloth.attributes.position.count * 3).fill(1), 3));
    for (const s of [-1, 1]) { const side = new THREE.Group(); side.position.x = s * (HALF + 0.4); side.scale.x = s; side.add(new THREE.Mesh(pole, wood), new THREE.Mesh(this.cloth, silk)); g.add(side); }
    const across = new THREE.Mesh(line, red); across.position.y = 0.025; g.add(across);
    g.visible = false; this.scene.add(toActors(g));
  }
  /** Where the record is, in metres. 0 takes the flag away. */
  mark(metres) { this.goalpost = metres; this.flag.position.z = -metres; this.flag.visible = false; }
  wave(dist, t) {
    const ahead = this.goalpost - dist; if (!(this.flag.visible = this.goalpost > 0 && ahead > -4 && ahead < 125)) return;
    const { position: p, color: c } = this.cloth.attributes;
    for (let i = 0; i < p.count; i++) { // the folds are drawn as light and shade: it has no other light
      const x = p.getX(i), a = t * 7 - x * 7, fold = 1 + 0.42 * Math.min(1, x * 3) * Math.cos(a);
      p.setY(i, (i < p.count / 2 ? 3.02 : 2.27) + x * (0.09 * Math.sin(a) - 0.07)); p.setZ(i, 0.16 * x * Math.sin(a)); c.setXYZ(i, fold, fold, fold);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  reset() { for (const g of this.rows.values()) this.scene.remove(g); this.rows.clear(); for (const p of this.puffs) { p.life = 0; p.s.visible = false; } }

  scenery(dist) {
    const { rich } = this;
    this.trees.place(dist, { behind: 13, detailed: rich ? 80 : 40, reach: this.reach });
    this.grass.place(dist, { behind: 8, detailed: rich ? 32 : 14, reach: rich ? 104 : 72 });
    this.lush.place(dist, { behind: 8, detailed: 24, reach: rich ? 80 : -99 });
    this.ground.position.z = -Math.floor(dist / 20) * 20;
  }

  update(dt, g, actors) {
    const z = -g.dist;
    this.far.position.z = z;
    this.scenery(g.dist);
    const live = new Set();
    for (const row of g.rows) { if (row.type === 'yank' || row.z < g.dist - 1.4 || row.z > g.dist + 95) continue; live.add(row.id); if (!this.rows.has(row.id)) this.rows.set(row.id, this.makeRow(row)); }
    for (const [id, o] of this.rows) if (!live.has(id)) { this.scene.remove(o); this.rows.delete(id); }
    this.blow(z, (this.time = (this.time || 0) + dt)); this.wave(g.dist, this.time);
    // The shadow map moves in whole texels, so shadow edges do not crawl
    const at = this.sun.target.position.set(0, 0, z - 5), texel = this.texel;
    for (const axis of [this._r, this._u]) { const p = at.dot(axis); at.addScaledVector(axis, Math.round(p / texel) * texel - p); }
    this.sun.position.copy(at).addScaledVector(SUN, 34);
    this.bounce.target.position.set(0, 1, z - 3); this.bounce.position.set(3, 4, z + 8);
    actors.forEach((a, i) => { const b = this.blobs[i]; b.position.set(a.x, 0.02, a.z); b.material.opacity = 0.6 * Math.max(0.15, 1 - a.y); });
    for (const p of this.puffs) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = 1 - p.life / p.max; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 2 * dt); p.s.scale.setScalar(p.size * (0.5 + k * 1.8)); p.s.material.opacity = 0.42 * (1 - k); }
  }

  quality(level, rich = false) { // 0 lowest, 4 highest
    this.rich = rich; this.floor[0].material = rich ? this.mat.tiles : this.mat.path;
    this.reach = [84, 84, 108, 126, 146][level];
    for (const m of this.small) m.count = 180 * [2, 2, 4, 7, 7][level]; // whole 20 m stretches, nearest first
    this.blades.forEach((g, far) => { g.setDrawRange(0, Math.floor((g.index.count / 9) * [0.2, 0.35, 0.65, 1, 1][level] * (far ? 0.33 : 1)) * 9); });
    const { shadow } = this.sun, c = shadow.camera; this.texel = 26 / [1024, 1024, 1280, 1536, 2560][level];
    const wide = Math.ceil((c.right - c.left) / this.texel), high = Math.ceil((c.top - c.bottom) / this.texel);
    if (shadow.mapSize.x !== wide) { shadow.mapSize.set(wide, high); c.right = c.left + wide * this.texel; c.top = c.bottom + high * this.texel; c.updateProjectionMatrix(); shadow.map?.dispose(); shadow.map = null; }
  }
}
