import * as THREE from 'three';
import { PANTS } from './pant.js';
import { buildRig, skinned } from './assets.js';

const TAU = Math.PI * 2;
const lerp = THREE.MathUtils.lerp;
const pos = (x) => Math.max(0, x);
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

/** Angle that swings under its own weight; `push` is an acceleration from outside. */
class Swing {
  constructor(stiff, drag, min, max) { Object.assign(this, { stiff, drag, min, max, a: 0, v: 0 }); }
  step(dt, push, target = 0) {
    this.v += (-this.stiff * (this.a - target) - this.drag * this.v + push) * dt;
    this.a += this.v * dt;
    if (this.a < this.min) { this.a = this.min; this.v *= -0.25; }
    if (this.a > this.max) { this.a = this.max; this.v *= -0.25; }
    return this.a;
  }
}

/** Joint angles of one leg. f: stride angle. Positive swings the limb forward. */
function hindLeg(f, k) {
  const s = Math.sin(f), v = Math.cos(f);
  return [0.10 + 0.74 * s * k, (-0.75 * pos(v) + 0.42 * pos(-s)) * k, (0.85 * pos(v) - 0.5 * pos(-s)) * k, (-0.5 * pos(v) + 0.35 * pos(-s)) * k];
}
function foreLeg(f, k) {
  const s = Math.sin(f), v = Math.cos(f);
  return [0.04 + 0.68 * s * k, (0.55 * pos(v) + 0.12 * pos(s)) * k, -1.45 * pos(v) * k, (-0.6 * pos(v) + 0.3 * pos(-s)) * k];
}
const REACH = { hind: [-0.75, 0.35, -0.45, 0.2], fore: [0.95, 0.35, -0.25, -0.2] }; // stretched over an obstacle
const TUCK = { hind: [0.75, -0.9, 0.7, -0.2], fore: [0.35, 0.9, -1.5, -0.4] };

export class Noha {
  constructor(assets, mat) {
    this.group = new THREE.Group();
    this.rig = buildRig(assets.skeletons.dog);
    this.group.add(this.rig.root);
    const put = (name, m) => skinned(this.rig, assets.geometry(name), m, this.group);
    put('dogBody', mat.coat); put('dogStrap', mat.strap); put('dogVest', mat.vest); put('dogHead', mat.liver); put('dogJaw', mat.liver);
    put('dogMouth', mat.mouth); put('dogTongue', mat.tongue); put('dogNose', mat.nose); put('dogEyes', mat.eye); put('dogEars', mat.ear);
    // Small or covered parts add nothing to the shadow
    for (const m of this.group.children) if ([mat.strap, mat.vest, mat.mouth, mat.nose, mat.eye].includes(m.material)) m.castShadow = false;
    this.phase = 0; this.t = 0; this.gallop = 0; this.air = 0; this.rest = 0; this.y = 0; this.vy = 0; this.headY = 0; this.headV = 0; this.lean = 0; this.look = 0;
    // Tip of the ear is softer and lags behind the root: that is what makes it bounce.
    this.ears = ['L', 'R'].map((side) => ({ side, sign: side === 'R' ? 1 : -1,
      lift: [new Swing(210, 11, -0.12, 1.5), new Swing(150, 8, -0.5, 1.0), new Swing(110, 6.5, -0.7, 1.1)],
      back: [new Swing(120, 9, -1.0, 0.35), new Swing(110, 8, -0.8, 0.5), new Swing(90, 7, -0.8, 0.6)] }));
    this.tongue = { swing: [new Swing(130, 9, -0.35, 0.9), new Swing(95, 7, -0.5, 0.9)], sway: [new Swing(110, 8, -0.6, 0.6), new Swing(80, 6, -0.7, 0.7)] };
    this.ring = new THREE.Vector3();
  }

  jump() { if (this.y <= 0) { this.vy = 6.0; this.y = 0.001; } }

  /** Comes down early, to pass under a branch. */
  drop() { if (this.y > 0) this.vy = Math.min(this.vy, -7); }

  /** s: { speed, x, dx (sideways speed), lookX, turned 0..1 (facing back), tired 0..1 } */
  update(dt, s) {
    const b = this.rig.bone, set = (n, x, y = 0, z = 0) => b[n].rotation.set(x, y, z);
    this.t += dt;
    const run = THREE.MathUtils.smoothstep(s.speed, 2.2, 6.5);
    this.gallop = damp(this.gallop, run, 7, dt);
    this.rest = damp(this.rest, s.speed < 0.15 ? 1 : 0, 6, dt);
    const g = this.gallop, move = 1 - this.rest;
    this.phase = (this.phase + dt * lerp(0.35 + s.speed * 0.62, 2.0 + s.speed * 0.065, g) * move) % 1;
    const f = this.phase * TAU;

    if (this.y > 0 || this.vy > 0) { this.y += this.vy * dt; this.vy -= 17 * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; } }
    this.air = damp(this.air, this.y > 0.05 ? 1 : 0, 16, dt);
    const rising = THREE.MathUtils.clamp(0.5 + this.vy / 9, 0, 1);

    // Gallop: hind pair, then fore pair, each with a lead leg. Walk: four even beats.
    const legs = [['hind', 'L', 0, 0], ['hind', 'R', 0.09, 0.5], ['fore', 'L', 0.46, 0.25], ['fore', 'R', 0.60, 0.75]];
    for (const [k, side, run4, walk4] of legs) {
      const reachOut = 1 + 0.16 * THREE.MathUtils.smoothstep(s.speed, 11, 22); // longer strides, not just quicker ones
      const fn = k === 'hind' ? hindLeg : foreLeg;
      const A = fn(f + run4 * TAU, reachOut), B = fn(f - walk4 * TAU, 0.42 * move);
      const up = k === 'hind' ? (i) => lerp(TUCK.hind[i], REACH.hind[i], rising) : (i) => lerp(REACH.fore[i], TUCK.fore[i], rising);
      for (let i = 0; i < 4; i++) {
        const splay = i === 0 && s.tired ? (side === 'R' ? 1 : -1) * 0.05 * s.tired : 0;
        set(`${k}${i + 1}${side}`, lerp(lerp(B[i], A[i], g), up(i), this.air), 0, splay);
      }
    }

    // The spine bends and stretches with every stride; that is where the power reads.
    const flex = Math.sin(f) * g * (1 - this.air), bob = Math.sin(f + 2.1);
    const pant = Math.sin(this.t * TAU * PANTS) * s.tired;
    const pitch = this.air * (this.vy * 0.075);
    this.lean = damp(this.lean, THREE.MathUtils.clamp(s.dx * 0.055, -0.4, 0.4), 9, dt);
    b.hips.position.y = b.hips.userData.rest.y - 0.035 * g + 0.055 * bob * g + 0.012 * Math.sin(f * 2) * (1 - g) * move + pant * 0.004;
    set('hips', 0.15 * flex + pitch + 0.03 * bob * g, -this.lean * 0.3, -this.lean * 0.45);
    set('chest', -0.27 * flex + pant * 0.012, -this.lean * 0.5, 0);
    b.chest.scale.setScalar(1 + pant * 0.016);
    this.look = damp(this.look, THREE.MathUtils.clamp(s.lookX ?? 0, -0.7, 0.7), 6, dt);
    const reach = -0.30 * g; // neck stretched towards the prey
    set('neck', 0.20 * flex + reach - 0.08 * s.tired + 0.05 * Math.sin(f * 2) * (1 - g) * move, -this.look * 0.5 - this.lean * 0.3, 0);
    set('head', 0.10 * flex - reach * 0.75 - pitch * 0.6 + pant * 0.035 - 0.02 - 0.10 * s.tired, -this.look * 0.6, this.look * 0.12 + 0.07 * Math.sin(this.t * 0.9) * s.tired);
    set('jaw', -(0.10 + 0.16 * g + (0.26 + 0.07 * Math.sin(this.t * TAU * PANTS)) * s.tired));
    const wag = Math.sin(this.t * (s.tired ? 11 : 15));
    set('tail1', 0.25 * g + 0.12 * flex, wag * lerp(0.28, 0.12, g) * (1 + s.tired), 0);
    set('tail2', 0.15 * flex, wag * 0.3, 0);

    this.group.position.set(s.x, this.y, s.z);
    const turned = s.turned ?? 0; this.group.rotation.y = Math.PI * turned - this.lean * 0.9 * (1 - turned);
    this.group.updateMatrixWorld(true);
    this.bounceEars(dt, s);
    b.head.updateMatrixWorld(true);
    this.ring.set(0, 1.045 - this.rig.rest.chest.y, -0.17 - this.rig.rest.chest.z).applyMatrix4(b.chest.matrixWorld);
  }

  bounceEars(dt, s) {
    const b = this.rig.bone, y = b.head.matrixWorld.elements[13];
    const v = dt > 0 ? (y - this.headY) / dt : 0;
    let acc = dt > 0 ? (v - this.headV) / dt : 0;
    if (!this.warm) { acc = 0; this.warm = true; }
    this.headY = y; this.headV = v;
    acc = THREE.MathUtils.clamp(acc, -45, 45);
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n, wind = Math.min(1, s.speed / 12);
    // The tongue flaps with the head, trails to the side in turns, and pumps in and out while she pants
    const pump = Math.sin(this.t * TAU * PANTS) * s.tired, { swing, sway } = this.tongue;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      swing[j].step(h, -acc * [2.2, 2.8][j], -0.22 * wind + 0.10 * pump);
      sway[j].step(h, -s.dx * [7, 9][j] + Math.sin(this.t * 13 + j) * 5 * wind, 0.10 * Math.sin(this.t * 2.3) * s.tired);
    }
    for (let j = 0; j < 2; j++) { b[`tongue${j + 1}`].rotation.set(swing[j].a, 0, sway[j].a); }
    b.tongue1.scale.y = 1 + 0.10 * pump;
    for (const e of this.ears) {
      const side = 1 + e.sign * 0.16; // both ears never move exactly alike
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
        // Head goes down: ears are left behind in the air, and flap back down with the next push.
        const fall = Math.cos(e.lift[0].a * 0.6);
        e.lift[j].step(h, -acc * [6.5, 5, 4.5][j] * side * fall - e.sign * s.dx * 6, 0.10 * wind);
        e.back[j].step(h, acc * [1.6, 1.4, 1.2][j] * side + Math.sin(this.t * 31 + j + e.sign) * 9 * wind, -[0.34, 0.16, 0.12][j] * wind);
      }
      for (let j = 0; j < 3; j++) b[`ear${j + 1}${e.side}`].rotation.set(e.back[j].a, 0, e.sign * e.lift[j].a);
    }
  }
}
