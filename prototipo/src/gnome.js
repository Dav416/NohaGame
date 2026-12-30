import * as THREE from 'three';
import { buildRig, skinned } from './assets.js';
import { damp } from './noha.js';

const TAU = Math.PI * 2, lerp = THREE.MathUtils.lerp, pos = (x) => Math.max(0, x);

export class Gnome {
  constructor(assets, mat) {
    this.group = new THREE.Group();
    this.body = new THREE.Group(); // pivots at the feet
    this.group.add(this.body);
    this.rig = buildRig(assets.skeletons.gnome);
    this.body.add(this.rig.root);
    const put = (n, m) => skinned(this.rig, assets.geometry(n), m, this.body);
    put('gnCoat', mat.coatCloth); put('gnLeather', mat.leather); put('gnPants', mat.pants); put('gnBoots', mat.boots); put('gnSkin', mat.skin); put('gnHat', mat.hat); put('gnHair', mat.hair);
    for (const m of this.body.children) if (m.material === mat.hair || m.material === mat.leather) m.castShadow = false;
    Object.assign(this, { torn: 0, tornDir: 1, strain: 0, phase: 0, t: 0, air: 0, low: 0, trip: 0, side: 0, fallen: 0, aim: 0, hat: 0, hatV: 0, lastY: 0, lastV: 0 });
    this.hand = new THREE.Vector3();
  }

  hit() { this.trip = 1; }

  /** Ripped off his feet towards dir (-1 or 1). */
  tear(dir) { this.torn = 1; this.tornDir = dir; }

  /** s: { speed, x, z, y, dx, ducking, dogX, lost } */
  update(dt, s) {
    const b = this.rig.bone, set = (n, x, y = 0, z = 0) => b[n].rotation.set(x, y, z);
    this.t += dt;
    const run = THREE.MathUtils.smoothstep(s.speed, 1.8, 6), move = THREE.MathUtils.smoothstep(s.speed, 0.05, 0.6);
    this.phase = (this.phase + dt * lerp(0.5 + s.speed * 0.75, 2.7 + s.speed * 0.07, run) * move) % 1;
    this.air = damp(this.air, s.y > 0.04 ? 1 : 0, 18, dt);
    this.low = damp(this.low, s.ducking ? 1 : 0, 20, dt);
    this.trip = Math.max(0, this.trip - dt * 1.25);
    this.torn = Math.max(0, this.torn - dt * 1.7);
    this.strain = damp(this.strain, s.pull || 0, 14, dt); // leaning against her while she pulls
    // Snaps over at once, then staggers back upright
    const fling = this.torn > 0 ? Math.sin(Math.min(1, (1 - this.torn) * 5) * Math.PI / 2) * this.torn ** 0.8 : 0, thrown = fling * this.tornDir;
    this.side = damp(this.side, THREE.MathUtils.clamp(s.dx * 0.07, -0.55, 0.55), 12, dt);
    this.fallen = damp(this.fallen, s.lost ? 1 : 0, 6, dt);
    this.aim = damp(this.aim, THREE.MathUtils.clamp((s.dogX - s.x) * 0.22, -0.6, 0.6), 8, dt);
    const f = this.phase * TAU, stride = lerp(0.42, 1.0, run) * move, up = this.air, lo = this.low;
    const wob = Math.sin(this.t * 24) * Math.max(this.trip, this.torn * 0.55), down = Math.max(this.fallen, 0);

    for (const [side, off] of [['L', 0], ['R', Math.PI]]) {
      const v = Math.cos(f + off), k = side === 'R' ? 1 : -1;
      let hip = 0.18 * run + 0.85 * Math.sin(f + off) * stride, knee = -1.25 * pos(v) * stride - 0.1;
      hip = lerp(hip, 0.95 + k * 0.25, up); knee = lerp(knee, -1.35, up); // knees up
      hip = lerp(hip, 1.75 + 0.25 * Math.sin(f + off), lo); knee = lerp(knee, -2.25, lo); // squatting, with quick little steps
      hip = lerp(hip, -0.15 + Math.sin(this.t * 9 + k) * 0.12, down); knee = lerp(knee, -0.5 - 0.3 * k, down);
      hip = lerp(hip, 0.5 + 0.9 * Math.sin(this.t * 26 + k * 1.6), fling); knee = lerp(knee, -0.9 + 0.6 * Math.cos(this.t * 26 + k), fling); // feet scrambling for the ground
      set(`leg1${side}`, hip, 0, k * (0.06 + 0.22 * up + 0.35 * this.trip + 0.42 * lo));
      set(`leg2${side}`, knee);
      // Arms are locked on the leash and get yanked by it.
      const jerk = Math.sin(f * 2 + 0.6) * 0.10 * run;
      let arm = 0.22 * run + jerk + 0.25 * up + 0.35 * lo;
      arm = lerp(arm, 0.75, fling);
      set(`arm1${side}`, lerp(arm, 1.35, down) + wob * 0.3, 0, k * (0.10 * run + 0.5 * this.trip * Math.abs(wob)));
      set(`arm2${side}`, lerp(0.10 * run - jerk * 0.5, 0.5, down));
    }
    // Leaning back against the pull; bent forward while ducking.
    const brace = 0.20 * run * (1 - lo);
    b.pelvis.position.y = b.pelvis.userData.rest.y + 0.030 * Math.abs(Math.sin(f)) * stride - 0.27 * lo;
    set('pelvis', -0.12 * lo, 0.12 * Math.sin(f) * stride, 0.06 * Math.sin(f) * stride);
    set('spine', -1.15 * lo + wob * 0.12, -this.aim, wob * 0.25);
    set('ghead', 0.75 * lo - 0.10 * run + 0.15 * up + 0.7 * down, -this.aim * 0.5, wob * 0.35);
    this.body.rotation.set(lerp(brace, -1.48, down) + 0.25 * this.trip * (1 - down), 0, -this.side + wob * 0.10 - thrown * 0.85 + this.strain * 0.22);
    const drag = s.lost ? down * Math.min(1, s.speed / 6) : 0; // dragged along the path, he bounces on every tile
    this.body.rotation.z += 0.16 * Math.sin(this.t * 11) * drag;
    this.group.position.set(s.x, s.y + 0.13 * down + 0.2 * fling * (1 - down) + 0.10 * Math.abs(Math.sin(this.t * 13)) * drag, s.z);
    this.group.rotation.y = (s.turn || 0) + this.side * -0.35 - thrown * 0.7;
    this.group.updateMatrixWorld(true);

    // Floppy hat
    const y = b.ghead.matrixWorld.elements[13], v = dt > 0 ? (y - this.lastY) / dt : 0, acc = this.warm && dt > 0 ? THREE.MathUtils.clamp((v - this.lastV) / dt, -40, 40) : 0;
    this.warm = true; this.lastY = y; this.lastV = v;
    for (let i = 0; i < 4; i++) { this.hatV += (-120 * (this.hat - 0.16 * run) - 9 * this.hatV - acc * 3.2) * (dt / 4); this.hat = THREE.MathUtils.clamp(this.hat + this.hatV * (dt / 4), -0.5, 0.9); }
    set('hat1', this.hat * -0.45 + 0.55 * lo, 0, this.side * 0.4); set('hat2', this.hat * -0.9 + 0.75 * lo, 0, this.side * 0.8 + 0.08 * Math.sin(this.t * 13) * run);
    b.ghead.updateMatrixWorld(true);
    const r = this.rig.rest;
    this.hand.set(-0.02 - r.arm2R.x, 0.735 - r.arm2R.y, -0.345 - r.arm2R.z).applyMatrix4(b.arm2R.matrixWorld);
  }
}
