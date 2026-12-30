import * as THREE from 'three';
import { LANES } from './rules.js';
import { LOOP, SUN, Strip, bakeShade } from './park.js';
import { SHADOW, toActors } from './stage.js';
import { boneGeometry, outline } from './bone.js';
import { SKY, TURNS, TreePictures } from './pictures.js';
import { landscapeAt, piece } from './landscapes.js';
import { KINDS, flakes, pineShadow, pineShape, rays } from './pines.js';
import { FAR_SHARE, bladeEdges, evenOut, farPatch, fullUntil } from './grass.js';

const HALF = 2.5; // half the width of the path
const FLAG = { wide: 5.8, high: 2.13, top: 4.75 }; // metres
const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Cross-section of the park. It never changes along the run, so the ground can be recycled. */
export const slope = (x) => (x < -8.5 ? -((-x - 8.5) ** 1.35) * 0.22 : 0) + (x > 4 ? (x - 4) ** 1.2 * 0.075 : 0);

export class World {
  constructor(scene, assets, mat, coin) {
    Object.assign(this, { scene, assets, mat, rows: new Map() });
    const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.customDepthMaterial = SHADOW.still; o.receiveShadow = true; return o; };
    this.mesh = mesh;

    // Far away: always centred on the player
    this.far = new THREE.Group(); scene.add(this.far);
    this.far.add(this.sky(assets.tex.sky));
    for (const o of this.far.children) { o.receiveShadow = false; o.frustumCulled = false; }
    this.halo = this.glow(); this.far.add(this.halo);
    scene.fog = new THREE.FogExp2(new THREE.Color(), 0); // see weather()

    // Ground, shifted in whole texture periods so it never appears to jump
    this.ground = new THREE.Group(); scene.add(this.ground);
    const path = new THREE.PlaneGeometry(HALF * 2, 170, 5, 136); path.rotateX(-Math.PI / 2); path.translate(0, 0.01, -70);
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
    this.forest();
    this.roadside();
    this.ground.children.forEach((m) => { m.renderOrder = 3; }); this.far.children.forEach((m) => { if (m.isMesh && !m.renderOrder) m.renderOrder = 4; });
    this.light();
    this.pennant(coin);
    this.papers();
    this.dust();
    this.squirrel = mesh(assets.geometry('squirrel'), mat.fur); this.squirrel.scale.setScalar(1.7); scene.add(toActors(this.squirrel));
    this.leash();
  }

  /** The sky goes last and only where nothing covers it. */
  sky(map) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, 3, -1, 1, -1, 3, 1], 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, valley: { value: this.assets.tex.valley }, winter: { value: this.assets.tex.winter }, snow: this.mat.park.snow }, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec3 d;void main(){vec4 p=inverse(projectionMatrix)*vec4(position.xy,1.,1.);d=(vec4(p.xyz/p.w,0.)*viewMatrix).xyz;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: SKY,
    }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
  }

  /** Trees and grass for the whole loop. Nothing here is worked out again during the run: stretches only move ahead once left behind. */
  plant() {
    const { scene, assets, mat } = this, o = new THREE.Object3D(), G = (n) => assets.geometry(n), trees = [[], []], tiles = [], more = [], places = 27;
    for (let k = 0; k < places; k++) for (const s of [-1, 1, 2]) {
      const id = k * 3 + s; if (rnd(id, 1) > (s < 0 ? 0.42 : s === 1 ? 0.72 : 0.8)) continue; // the left side stays open to the valley
      const x = s < 0 ? -5 - 2.8 * rnd(id, 2) : s === 1 ? 5.2 + 2.5 * rnd(id, 2) : 11 + 7 * rnd(id, 2);
      o.position.set(x, slope(x), -(((k * LOOP) / places + 4 * rnd(id, 4)) % LOOP)); o.rotation.set(0, (Math.floor(rnd(id, 5) * TURNS) / TURNS) * 2 * Math.PI, 0); o.scale.setScalar(0.85 + 0.4 * rnd(id, 6)); o.updateMatrix();
      trees[rnd(id, 3) < 0.5 ? 0 : 1].push(o.matrix.clone());
    }
    o.rotation.order = 'ZYX';
    for (let k = 0; k < LOOP / 4; k++) for (const c of [-8.55, -4.6, 4.6, 8.55]) {
      const id = k * 7 + c, lean = Math.atan((slope(c + 1) - slope(c - 1)) / 2);
      o.position.set(c, slope(c) - 0.02, -k * 4); o.rotation.set(0, Math.floor(rnd(id) * 4) * (Math.PI / 2), lean); o.scale.set(1, 0.85 + 0.4 * rnd(id, 5), 1); o.updateMatrix(); tiles.push(o.matrix.clone());
      // Between those, for the high level: twice the grass
      o.position.z -= 2; o.rotation.y += Math.PI / 2; o.scale.y *= 0.85; o.updateMatrix(); more.push(o.matrix.clone());
    }
    const near = G('grass'), thin = new THREE.BufferGeometry(); evenOut(near.attributes.position.array); near.setAttribute('blade', new THREE.BufferAttribute(bladeEdges(near.attributes.position.array), 3));
    for (const [k, v] of Object.entries(farPatch(Object.fromEntries(Object.entries(near.attributes).map(([k, a]) => [k, a.array]))))) thin.setAttribute(k, new THREE.BufferAttribute(v, 3));
    this.blades = [near, thin];
    this.grass = new Strip(scene, 8, [{ near, far: thin, material: mat.grass, order: 2, receive: true, matrices: tiles }]);
    this.lush = new Strip(scene, 8, [{ near, far: thin, material: mat.grass, order: 2, receive: true, matrices: more }]);
    this.pictures = new TreePictures([0, 1].map((k) => [{ geometry: G('trunk' + k), material: mat.treeBark, receive: true }, { geometry: G('leaves' + k), material: mat.leaves, receive: false }]));
    // Autumn: most trees stay green, others turn gold or orange. Those of the obstacles are always green, to stand out from the path
    const autumn = [[0.52, [1, 1, 1]], [0.70, [1.7, 1.1, 0.9]], [0.87, [2.6, 1.1, 0.8]], [1, [2.7, 0.72, 0.7]]].map(([upTo, c]) => [upTo, new THREE.Color(...c)]);
    const tints = trees.map((list, k) => list.map((_, i) => autumn.find(([upTo]) => rnd(i, 40 + k) <= upTo)[1]));
    this.trees = new Strip(scene, 20, [0, 1].flatMap((k) => [
      { near: G('trunk' + k), material: mat.treeBark, order: 1, receive: true, matrices: trees[k] },
      { near: G('leaves' + k), far: this.pictures.shape(k), farMaterial: this.pictures.material, material: mat.leaves, order: 1, receive: false, matrices: trees[k], tints: tints[k] },
    ]));
    this.casters = [0, 1].flatMap((k) => [{ geometry: G('trunk' + k), matrices: trees[k], channel: 0 }, { geometry: G('leaves' + k), matrices: trees[k], channel: 1, map: assets.tex.leaf }]);
  }

  /** The snowy pines. They take the place of the trees of the park, closer together and on both sides. */
  forest() {
    const o = new THREE.Object3D(), all = [], looks = [], cast = [];
    const add = (id, x, z, kind, size) => {
      o.position.set(x, slope(x) - 0.03, -(z % LOOP)); o.scale.setScalar(size); o.updateMatrix(); all.push(o.matrix.clone()); looks.push(new THREE.Color(kind, rnd(id, 50) < 0.5 ? 1 : 0, 0));
      if (kind < 3) cast.push(o.matrix.clone()); // the small ones hardly give shade
    };
    // Rows from the path outwards: metres from the middle, how much they vary, and how many along the loop
    [[5.4, 1.6, 17], [8.2, 2.4, 20], [12.4, 3.4, 20]].forEach(([from, vary, n], row) => {
      for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
        const id = 900 + row * 100 + k * 2 + (s > 0 ? 1 : 0), z = ((k + 0.8 * rnd(id, 52) + (s > 0 ? 0.5 : 0)) * LOOP) / n;
        add(id, s * (from + vary * rnd(id, 51)), z, KINDS.pines[Math.floor(rnd(id, 53) * 3)], 0.72 + 0.42 * rnd(id, 54));
      }
    });
    for (const s of [-1, 1]) for (let k = 0; k < 26; k++) {
      const id = 1500 + k * 2 + (s > 0 ? 1 : 0); add(id, s * (3.7 + 2.2 * rnd(id, 51)), ((k + 0.9 * rnd(id, 52)) * LOOP) / 26, rnd(id, 53) < 0.6 ? KINDS.bush : KINDS.young, 0.55 + 0.5 * rnd(id, 54));
    }
    this.pines = new Strip(this.scene, 20, [{ near: pineShape(), material: this.mat.pines, order: 1, receive: false, matrices: all, tints: looks }]);
    this.casters.push({ geometry: pineShadow(), matrices: cast, channel: 3 });
    this.flakes = flakes(this.mat.park.snow, this.mat.time); this.rays = rays(this.mat.park.snow, this.mat.time); this.scene.add(this.flakes, this.rays);
  }

  /** The light and the air of the landscape at that metre. Nothing is built or prepared here: only numbers change. */
  weather(dist) {
    const { from, to, light } = piece('snow', dist); this.mat.park.snow.value.set(from, to, light, 0);
    this.flakes.visible = this.rays.visible = light > 0; this.drift.visible = light < 1; if (light === this.cold) return; this.cold = light;
    const [evening, winter] = (this.airs ??= [ // the lights are the same as in src/quick.js
      { sun: [5.2, 3.744, 2.236], bounce: [1.15, 0.989, 0.805], low: [0.36, 0.27, 0.15], fog: [0.80, 0.60, 0.46], thick: 0.0085, glow: [1, 0.72, 0.42], dust: [0.85, 0.62, 0.42] },
      { sun: [3.9, 3.24, 2.57], bounce: [0.85, 0.94, 1.05], low: [0.55, 0.60, 0.72], fog: [0.77, 0.80, 0.86], thick: 0.0145, glow: [0.8, 0.66, 0.5], dust: [0.90, 0.94, 1] },
    ]), mix = (key, color) => { const [a, b] = [evening[key], winter[key]]; color.setRGB(...a.map((v, i) => v + (b[i] - v) * light)); };
    mix('sun', this.sun.color); mix('bounce', this.bounce.color); mix('low', this.dome.groundColor); mix('fog', this.scene.fog.color); mix('glow', this.halo.material.color);
    this.scene.fog.density = evening.thick + (winter.thick - evening.thick) * light;
    for (const { s } of this.puffs) mix('dust', s.material.color);
  }

  /** Works out the shadows of the park and the pictures of its trees. Once, while loading. */
  bake(renderer) {
    const still = (mesh, channel) => ({ geometry: mesh.geometry, channel, matrices: Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; }) });
    this.mat.park.value = bakeShade(renderer, [...this.casters, still(this.lamps[0], 0), still(this.curb, 2)]);
    this.pictures.bake(renderer, this.scene, [0, 1].map((k) => this.casters[k * 2].matrices[0]), (camera) => this.mat.frame(camera, 0));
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
    const all = ['log', 'branch', 'bench', 'rock', 'bin', 'tree', 'pile', 'bone'].map((look, i) => this.makeRow({ id: -1 - i, look, lanes: [1], z: 0, depth: 1 }));
    for (const o of [...all, this.squirrel, this.flag, this.confetti, puff]) o.position.set(at.x, 0, at.z);
    puff.position.y = at.y; puff.visible = this.squirrel.visible = this.flag.visible = this.confetti.visible = true;
    const park = [...this.trees.all, ...this.pines.all, ...this.grass.all, ...this.lush.all].flat(); for (const m of park) { m.visible = true; m.frustumCulled = false; } this.flakes.visible = this.rays.visible = true;
    for (const g of all) g.traverse((o) => { o.frustumCulled = false; }); // the sun does not look there, and their shadows have to be prepared too
    const { rich } = this; for (this.rich of [true, false]) { for (const g of all) this.finish(g); draw(); } // with and without reflections
    this.rich = rich; for (const m of park) m.frustumCulled = true;
    this.scenery(0);
    for (const g of all) this.scene.remove(g); puff.visible = this.squirrel.visible = this.flag.visible = this.confetti.visible = false; this.confetti.position.set(0, 0, 0); this.mark(0);
  }

  uv(g, period) { const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / period + 0.5, -p.getZ(i) / period); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  leafDepth() { return (this._ld ??= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.assets.tex.leaf, alphaTest: 0.5, side: THREE.DoubleSide })); }

  soft(stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of stops) g.addColorStop(t, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
  glow() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft([[0, 0.9], [0.12, 0.42], [0.4, 0.13], [1, 0]]), color: new THREE.Color(1, 0.72, 0.42), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 })); s.position.copy(SUN).multiplyScalar(3000); s.scale.setScalar(2600); return s; }

  light() {
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true;
    // The sun only has to look at the path, where everything that moves is: seen from it, that is this box around the point it aims at
    const right = (this._r = new THREE.Vector3(0, 1, 0).cross(SUN).normalize()), up = (this._u = SUN.clone().cross(right)), corner = new THREE.Vector3(), box = { left: 0, right: 0, top: 0, bottom: 0, near: 1, far: 70 };
    for (const x of [-2.9, 2.9]) for (const y of [0, 4.6]) for (const z of [8, -21]) {
      const a = corner.set(x, y, z).dot(right), b = corner.dot(up);
      box.left = Math.min(box.left, a); box.right = Math.max(box.right, a); box.bottom = Math.min(box.bottom, b); box.top = Math.max(box.top, b);
    }
    Object.assign(this.sun.shadow.camera, box); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
    this.bounce = new THREE.DirectionalLight(); // their colours: weather()
    this.dome = new THREE.HemisphereLight(new THREE.Color(0.62, 0.74, 1), new THREE.Color(), 1.25);
    this.scene.add(this.sun, this.sun.target, this.bounce, this.bounce.target, this.dome);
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
    g.setAttribute('position', new THREE.BufferAttribute(this.leashPos, 3)); g.setIndex(idx); this.leashMesh = new THREE.Mesh(g, this.mat.leash); this.leashMesh.castShadow = true; this.leashMesh.customDepthMaterial = SHADOW.still; this.leashMesh.frustumCulled = false; this.scene.add(toActors(this.leashMesh));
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
    if (row.look === 'log') g.add(mesh(G('log'), m.prop), this.foot(5.7, 1.1));
    else if (row.look === 'pile') { // logs side by side for as long as the jump has to be
      const n = Math.max(3, Math.round((row.depth * 2) / 0.62)); for (let i = 0; i < n; i++) { const o = mesh(G('log'), m.prop); o.position.z = (i / (n - 1) - 0.5) * 2 * row.depth; o.position.x = 0.12 * (rnd(i, row.id) - 0.5); o.rotation.y = i % 2 ? Math.PI : 0; g.add(o); } g.add(this.foot(5.7, row.depth * 2 + 1.1));
    } else if (row.look === 'bone') { const b = this.bone(); b.position.x = LANES[row.lanes[0]]; g.add(b); }
    else if (row.look === 'branch') { // a tree of the park with an arm of its own; the shade below tells where to duck
      const l = mesh(G('branchTreeLeaves'), m.treeLeaves); l.customDepthMaterial = this.leafDepth(); g.add(mesh(G('branchTree'), m.bark), l, mesh(G('branch'), m.prop), this.foot(5.6, 1.5, m.below)); if (row.id % 2) g.scale.x = -1;
    }
    else for (const lane of row.lanes) {
      const o = new THREE.Group(); o.position.x = LANES[lane]; g.add(o);
      if (row.look === 'bench') o.add(mesh(G('bench'), m.prop), this.foot(2, 1.1));
      else if (row.look === 'rock') { o.add(mesh(G('rock'), m.stone)); o.rotation.y = rnd(row.id, lane) * 6; }
      else if (row.look === 'bin') { const b = mesh(G('bin'), m.bin); b.scale.setScalar(1.12); o.add(b); }
      else { const l = mesh(G('saplingLeaves'), m.treeLeaves); l.customDepthMaterial = this.leafDepth(); o.add(mesh(G('sapling'), m.bark), l); o.rotation.y = rnd(row.id, lane) * 6; }
    }
    g.position.z = -row.z; this.scene.add(toActors(g)); this.finish(g);
    return g;
  }
  /** Soft dark on the ground under an obstacle, `wide` by `deep` metres. */
  foot(wide, deep, material = this.mat.foot) {
    this.sole ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(this.sole, material); o.scale.set(wide, 1, deep); o.position.y = 0.015; return o;
  }
  /** Reflections on the obstacles are only for the high level: they are drawn at full resolution. */
  finish(g) { g.traverse((o) => { if (!o.isMesh) return; const full = (o.userData.full ??= o.material); o.material = this.rich ? full : this.mat.matte(full); }); }

  /** The prize: the bone of the marker, solid, swinging in the air with a golden glow behind. */
  bone() {
    const k = (this.prize ??= (() => {
      const solid = boneGeometry(), line = (color, behind) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, polygonOffset: true, polygonOffsetUnits: behind });
      return { solid, edge: outline(solid, 0.012), rim: outline(solid, 0.028), ivory: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, emissive: new THREE.Color(0.13, 0.075, 0.022) }), dark: line('#2b1d14', 6000), cream: line('#fff6e6', 12000),
        glow: new THREE.SpriteMaterial({ map: this.soft([[0, 0.8], [0.35, 0.35], [1, 0]]), color: new THREE.Color(1, 0.42, 0.03), depthWrite: false, opacity: 0.95 }) };
    })());
    const g = new THREE.Group(), turn = new THREE.Group(), halo = new THREE.Sprite(k.glow);
    turn.add(this.mesh(k.solid, k.ivory), this.mesh(k.edge, k.dark, false), this.mesh(k.rim, k.cream, false)); turn.rotation.z = 0.35; turn.scale.setScalar(0.92);
    halo.scale.setScalar(2.4); halo.position.z = -0.55; g.add(halo, turn); g.position.y = 1.2; g.scale.setScalar(1.35); return g;
  }

  /** The flag of the record: a red and gold banner hung over the path, with Noha's coin in the middle. */
  pennant(coin) {
    const g = (this.flag = new THREE.Group()), plain = (r, gr, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gr, b) }), gold = plain(0.85, 0.46, 0.08), wood = plain(0.3, 0.13, 0.05);
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 376; this.sign = { x: canvas.getContext('2d'), coin, map: new THREE.CanvasTexture(canvas), says: -1 };
    this.sign.map.colorSpace = THREE.SRGBColorSpace; this.sign.map.anisotropy = 8;
    this.cloth = new THREE.PlaneGeometry(FLAG.wide, FLAG.high, 28, 5); this.cloth.translate(0, FLAG.top - FLAG.high / 2, 0); this.cloth.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.cloth.attributes.position.count * 3).fill(1), 3));
    const pole = new THREE.CylinderGeometry(0.06, 0.08, FLAG.top + 0.15, 10), ball = new THREE.SphereGeometry(0.17, 14, 10), bar = new THREE.CylinderGeometry(0.045, 0.045, FLAG.wide + 0.3, 8); pole.translate(0, FLAG.top / 2 + 0.075, 0); bar.rotateZ(Math.PI / 2);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(pole, wood), b = new THREE.Mesh(ball, gold); p.position.x = b.position.x = s * (FLAG.wide / 2 + 0.1); b.position.y = FLAG.top + 0.25; g.add(p, b); }
    const beam = new THREE.Mesh(bar, gold), line = new THREE.PlaneGeometry(HALF * 2, 0.36); beam.position.y = FLAG.top; line.rotateX(-Math.PI / 2);
    const across = new THREE.Mesh(line, plain(0.75, 0.02, 0.02)); across.position.y = 0.025;
    g.add(new THREE.Mesh(this.cloth, new THREE.MeshBasicMaterial({ map: this.sign.map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide })), beam, across);
    g.visible = false; this.scene.add(toActors(g)); this.paint(0);
  }
  /** Draws the banner with the metres of the record. */
  paint(metres) {
    const { x, coin, map, says } = this.sign, W = 1024, H = 376, low = 262; if (says === metres) return; this.sign.says = metres;
    const shape = (d) => { x.beginPath(); x.moveTo(d, d); x.lineTo(W - d, d); x.lineTo(W - d, low - d); x.lineTo(700, low - d); x.quadraticCurveTo(650, H - d, W / 2, H - d); x.quadraticCurveTo(374, H - d, 324, low - d); x.lineTo(d, low - d); x.closePath(); };
    x.clearRect(0, 0, W, H); const red = x.createLinearGradient(0, 0, 0, H); red.addColorStop(0, '#f0303a'); red.addColorStop(1, '#b80d20');
    shape(2); x.fillStyle = '#ffc933'; x.fill(); shape(16); x.fillStyle = red; x.fill(); shape(28); x.lineWidth = 4; x.strokeStyle = '#ffd75e'; x.stroke();
    x.beginPath(); x.arc(W / 2, 184, 160, 0, 7); x.fillStyle = '#ffc933'; x.fill(); x.drawImage(coin, W / 2 - 158, 26, 316, 316);
    x.font = '800 86px "Segoe UI",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff6e6'; x.strokeStyle = '#6d0712'; x.lineWidth = 12; x.lineJoin = 'round';
    for (const [text, at] of [['RÉCORD', 190], [metres + ' m', W - 190]]) { x.strokeText(text, at, 134, 280); x.fillText(text, at, 134, 280); }
    map.needsUpdate = true;
  }
  /** Where the record is, in metres. 0 takes the flag away. */
  mark(metres) { this.goalpost = metres; this.flag.position.set(0, 0, -metres); this.flag.visible = false; if (metres) this.paint(metres); }
  wave(dist, t) {
    const ahead = this.goalpost - dist; if (!(this.flag.visible = this.goalpost > 0 && ahead > -5 && ahead < 125)) return;
    const { position: p, color: c } = this.cloth.attributes;
    for (let i = 0; i < p.count; i++) { // it hangs from the top. The folds are drawn as light and shade: it has no other light
      const x = p.getX(i), loose = (FLAG.top - p.getY(i)) / FLAG.high, a = t * 5 - x * 2.6, b = t * 3.1 + x * 1.3, light = 1 + (0.06 + 0.2 * loose) * Math.cos(a) + 0.08 * loose * Math.cos(b);
      p.setZ(i, loose * (0.2 * Math.sin(a) + 0.12 * Math.sin(b))); c.setXYZ(i, light, light, light);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  /** Bits of paper for a new record. They are thrown forward, so they rain around someone who runs. */
  papers() {
    const m = (this.confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.085), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160)), c = new THREE.Color();
    for (let i = 0; i < m.count; i++) m.setColorAt(i, c.set(['#ffc933', '#e8263a', '#fff6e6', '#f0701c', '#ffe27a'][i % 5]));
    m.visible = false; m.frustumCulled = false; m.userData.age = 9; this.scene.add(toActors(m));
  }
  celebrate(speed) {
    this.confetti.userData = { age: 0, from: -this.goalpost, bits: Array.from({ length: this.confetti.count }, () => ({ x: (Math.random() - 0.5) * FLAG.wide, y: 2.6 + Math.random() * 2, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3.5, vz: speed * (0.75 + Math.random() * 0.75), spin: 4 + Math.random() * 9 })) };
  }
  rain(dt) {
    const m = this.confetti, { age, from, bits } = m.userData; if (!(m.visible = age < 3.2)) return;
    const t = (m.userData.age = age + dt), o = (this._o ??= new THREE.Object3D()), k = 1 - Math.exp(-2 * t);
    bits.forEach((b, i) => { const y = b.y + (b.vy * k) / 2 - 1.5 * Math.max(0, t - k / 2); o.position.set(b.x + (b.vx * k) / 2 + 0.12 * Math.sin(t * b.spin), y, from - b.vz * t); o.rotation.set(t * b.spin, t * b.spin * 0.7 + i, 0); o.scale.setScalar(y > 0 ? 1 : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    o.scale.setScalar(1); m.instanceMatrix.needsUpdate = true;
  }

  reset() { for (const g of this.rows.values()) this.scene.remove(g); this.rows.clear(); for (const p of this.puffs) { p.life = 0; p.s.visible = false; } this.confetti.userData.age = 9; this.confetti.visible = false; }

  scenery(dist) {
    const { rich } = this, { from, to } = piece('snow', dist), snowy = (m) => landscapeAt(m) === 'snow';
    const bare = (m) => m < from + 12 || m >= to - 16; // the snow starts little by little
    this.weather(dist);
    this.trees.place(dist, { behind: 9, detailed: rich ? 41 : 21, reach: this.reach, shown: (m) => !snowy(m) });
    this.pines.place(dist, { behind: 9, detailed: 999, reach: this.reach, shown: snowy });
    const { detailed, reach } = this.lawn;
    this.grass.place(dist, { behind: 4, detailed, reach, shown: bare });
    this.lush.place(dist, { behind: 4, detailed, reach: rich ? reach : -99, shown: bare });
    this.ground.position.z = -Math.floor(dist / 20) * 20;
  }

  update(dt, g, actors) {
    const z = -g.dist;
    this.far.position.z = z;
    this.scenery(g.dist);
    const live = new Set();
    for (const row of g.rows) { if (row.type === 'yank' || row.gone || row.z < g.dist - 1.4 || row.z > g.dist + 95) continue; live.add(row.id); if (!this.rows.has(row.id)) this.rows.set(row.id, this.makeRow(row)); if (row.look === 'bone') { const [b] = this.rows.get(row.id).children; b.position.y = 1.2 + 0.09 * Math.sin((this.time || 0) * 4); b.children[1].rotation.y = 0.75 * Math.sin((this.time || 0) * 2.8); } }
    for (const [id, o] of this.rows) if (!live.has(id)) { this.scene.remove(o); this.rows.delete(id); }
    this.blow(z, (this.time = (this.time || 0) + dt)); this.wave(g.dist, this.time); this.rain(dt);
    // The shadow map moves in whole texels, so shadow edges do not crawl
    const at = this.sun.target.position.set(0, 0, z - 5), texel = this.texel;
    for (const axis of [this._r, this._u]) { const p = at.dot(axis); at.addScaledVector(axis, Math.round(p / texel) * texel - p); }
    this.sun.position.copy(at).addScaledVector(SUN, 34);
    this.bounce.target.position.set(0, 1, z - 3); this.bounce.position.set(3, 4, z + 8);
    actors.forEach((a, i) => { const b = this.blobs[i]; b.position.set(a.x, 0.02, a.z); b.material.opacity = 0.6 * Math.max(0.15, 1 - a.y); });
    for (const p of this.puffs) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = 1 - p.life / p.max; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 2 * dt); p.s.scale.setScalar(p.size * (0.5 + k * 1.8)); p.s.material.opacity = 0.42 * (1 - k); }
  }

  quality(level, rich = false) { // 0 lowest, 4 highest
    this.rich = rich; for (const g of this.rows.values()) this.finish(g);
    this.floor[0].material = rich ? this.mat.tiles : this.mat.path;
    this.reach = [84, 84, 108, 126, 146][level];
    for (const m of this.small) m.count = 180 * [2, 2, 2, 3, 5][level]; // whole 20 m stretches, nearest first
    const drawn = [0.45, 0.55, 0.75, 1, 1][level], total = this.blades[0].index.count / 9; this.lawn = rich ? { detailed: 14, reach: 104 } : { detailed: 8, reach: 80 };
    this.blades.forEach((g, far) => { g.setDrawRange(0, Math.floor(total * drawn * (far ? FAR_SHARE : 1)) * (far ? 3 : 9)); });
    this.mat.lawn.value.set(fullUntil(this.lawn.detailed), this.lawn.reach, drawn, [1.8, 1.7, 1.45, 1.35, 1.2][level]); // fewer blades, each one wider
    const { shadow } = this.sun, c = shadow.camera; this.texel = 26 / [1024, 1024, 1024, 1280, 2560][level];
    const wide = Math.ceil((c.right - c.left) / this.texel), high = Math.ceil((c.top - c.bottom) / this.texel);
    if (shadow.mapSize.x !== wide) { shadow.mapSize.set(wide, high); c.right = c.left + wide * this.texel; c.top = c.bottom + high * this.texel; c.updateProjectionMatrix(); shadow.map?.dispose(); shadow.map = null; }
  }
}
