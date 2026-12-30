// The lawn. Near blades have five points; the ones ahead have three. Both thin out little by little with the distance,
// and those left get wider, so the ground stays covered and nothing appears or ends all at once.

export const FAR_SHARE = 0.5; // of the near blades, how many the version seen ahead keeps
const POINTS = 5, FAR = [0, 1, 4], FULLER = 1.25; // a plain triangle covers less than a bent blade

/** Adds to a patch what its blades need to grow and shrink: the way to each edge from the middle, and the order in which they leave. */
export function bladeEdges(position) {
  const n = position.length / 3, total = n / POINTS, blade = new Float32Array(n * 3);
  for (let b = 0; b < total; b++) {
    const at = b * POINTS * 3, x = (position[at + 3] - position[at]) / 2, z = (position[at + 5] - position[at + 2]) / 2;
    [-1, 1, -0.75, 0.75, 0].forEach((q, v) => blade.set([x * q, z * q, b / total], at + v * 3));
  }
  return blade;
}

/** Lifts the shortest blades, in place: they left bald spots next to the kerb. */
export function evenOut(position) {
  for (let at = 0; at < position.length; at += POINTS * 3) { const high = position[at + 13], k = (0.13 + 0.75 * high) / high; for (let v = 1; v < POINTS * 3; v += 3) position[at + v] *= k; }
}

/** The same lawn with fewer blades of one triangle each. `arrays`: position, normal, color and blade. */
export function farPatch(arrays) {
  const kept = Math.floor((arrays.position.length / 3 / POINTS) * FAR_SHARE), out = {};
  for (const [name, from] of Object.entries(arrays)) {
    out[name] = new Float32Array(kept * 9);
    for (let b = 0; b < kept; b++) FAR.forEach((v, i) => { const at = (b * POINTS + v) * 3; out[name].set(from.subarray(at, at + 3), (b * 3 + i) * 3); });
  }
  for (let i = 0; i < out.blade.length; i += 3) {
    out.position[i] += out.blade[i] * (FULLER - 1); out.position[i + 2] += out.blade[i + 1] * (FULLER - 1);
    out.blade[i] *= FULLER; out.blade[i + 1] *= FULLER;
  }
  return out;
}

/** Up to how many metres from the camera every blade stands, so that where the far version starts no more than FAR_SHARE are left. */
export const fullUntil = (detailed) => (detailed + 4) * FAR_SHARE;

/** Soil under the lawn. A second, larger copy of the same picture hides that it repeats, and bare earth turns to moss.
 * Both copies fit a whole number of times in 20 m, the length the ground moves at once. */
export const TURF = `vec3 wide=texture2D(map,vMapUv.yx*.4+.37).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,wide,.5);
 float light=dot(diffuseColor.rgb,vec3(.3,.6,.1)),bare=smoothstep(-.02,.05,diffuseColor.r-diffuseColor.g*.8);
 diffuseColor.rgb=mix(diffuseColor.rgb,light*vec3(.95,1.32,.34),bare*.8);`;

/** Vertex code. Snow buries the lawn. lawn: metres with every blade, metres where it ends, blades drawn (0 to 1), width. */
export const GROW = `float away=max(cameraPosition.z-(modelMatrix*instanceMatrix*vec4(position,1.)).z,.1),kept=min(lawn.x/away,1.);
 float up=smoothstep(0.,.14,kept*(1.-smoothstep(lawn.y-22.,lawn.y,away))*1.14-blade.z/lawn.z-1.3*snowAt((modelMatrix*instanceMatrix*vec4(position,1.)).xz));
 if(up<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vColor.rgb*=vec3(.86,1.,.9)*(1.5-.6*position.y/(position.y+.08));transformed.y*=up;transformed.xz+=blade.xy*(up*lawn.w/max(kept,.42)-1.);`;
