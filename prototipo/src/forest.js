import * as THREE from 'three';
import { SEASON } from './park.js';

/**
 * Trees are pictures made in Blender: three tall ones side by side and, in a last column, two small ones, one above the other.
 * tall, small: pixels across; the tall ones have METRE pixels in a metre. bush: metres that a small one covers. The same as in tools/pines.py and tools/autumn.py.
 */
const WIDTH = 2048, HEIGHT = 1024, METRE = 102.4;
export const PINES = { tall: 512, small: 512, bush: 2.5 }, BROAD = { tall: 600, small: 248, bush: 248 / METRE };
export const KINDS = { tall: [0, 1, 2], low: 3, high: 4 }; // where each one is: low, a snowy bush or a heap of leaves; high, a young pine or a shrub

/** One flat picture for each tree, always turned to the player. The light is already in it. Each instance wears as a colour its kind, whether it is mirrored, and how dark it is.
 * evening, winter: tint it takes in each light, so that it still belongs when it is seen from the next landscape. */
export function treeMaterial(map, snow, { tall, small, bush }, evening, winter) {
  const f = (v) => v.toFixed(5), tint = (c) => `vec3(${c.map(f).join(',')})`;
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map }, snow }, fog: true, toneMapped: false,
    vertexShader: `varying vec2 vAt;varying float vTone;
      #include <fog_pars_vertex>
      void main(){
        vec3 o=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;float s=length(instanceMatrix[0].xyz),kind=instanceColor.r,tiny=step(2.5,kind);
        vec2 size=mix(vec2(${f(tall / METRE)},${f(HEIGHT / METRE)}),vec2(${f(bush)}),tiny),c=normalize(cameraPosition.xz-o.xz);
        float x=(uv.x-.5)*size.x*s,u=mix(.004,.996,mix(uv.x,1.-uv.x,instanceColor.g));
        vec4 mvPosition=viewMatrix*vec4(o+vec3(c.y*x,(uv.y-.02)*size.y*s,-c.x*x),1.);gl_Position=projectionMatrix*mvPosition;
        vAt=mix(vec2((kind+u)*${f(tall / WIDTH)},uv.y),vec2(${f((tall * 3) / WIDTH)}+u*${f(small / WIDTH)},(kind-3.+mix(.004,.996,uv.y))*${f(small / HEIGHT)}),tiny);
        vTone=1.-instanceColor.b;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map;varying vec2 vAt;varying float vTone;${SEASON}
      #include <fog_pars_fragment>
      void main(){
        vec4 t=texture2D(map,vAt,-.5);if(t.a<.42)discard;
        gl_FragColor=vec4(t.rgb/t.a*vTone*mix(${tint(evening)},${tint(winter)},snow.z),1.);
        #include <fog_fragment>
      }`,
  });
}

/** The shape they are drawn on. Its real size is only for knowing whether it is in sight. */
export function treeShape({ tall }) { const high = HEIGHT / METRE, g = new THREE.PlaneGeometry(tall / METRE, high); g.translate(0, high / 2, 0); return g; }

/** What stands for the pines when the shadows on the ground are worked out: rings of branches, wide below and pointed above. */
export function pineShadow() {
  const position = [], uv = [], add = (...points) => { for (const p of points) { position.push(...p); uv.push(0, 0); } };
  const RINGS = 9, POINTS = 11, HIGH = 9;
  for (let r = 0; r < RINGS; r++) {
    const y = 0.9 + (HIGH - 0.9) * (r / RINGS), wide = 1.75 * (1 - r / RINGS) + 0.12;
    for (let k = 0; k < POINTS; k++) {
      const at = (q, far, up) => { const a = ((k + q) / POINTS) * 2 * Math.PI + r; return [Math.cos(a) * far, y + up, Math.sin(a) * far]; };
      add(at(0.5, wide * (0.8 + 0.3 * ((k * 7 + r * 3) % 5) / 4), -0.25), at(0, wide * 0.25, 0.45), at(1, wide * 0.25, 0.45));
      add([0, y + 0.9, 0], at(0, wide * 0.42, 0), at(1, wide * 0.42, 0));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

/** Rays of sun through the mist, between the trees. They stay where they are and appear and fade with the distance, so they can be used again ahead. */
export function rays(snow, time, count = 9) {
  const g = new THREE.InstancedBufferGeometry(), square = new THREE.PlaneGeometry(1, 1), at = new Float32Array(count * 4), LONG = 72;
  for (let i = 0; i < count; i++) { const s = (k) => { const v = Math.sin((i + 1) * 57.3 + k * 19.1) * 43758.5453; return v - Math.floor(v); }; at.set([-6.5 + 9 * s(1), ((i + 0.6 * s(2)) / count) * LONG, 0.8 + 1.5 * s(3), s(4)], i * 4); }
  g.index = square.index; g.setAttribute('position', square.attributes.position); g.setAttribute('uv', square.attributes.uv); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { snow, time }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 at;uniform float time;uniform vec4 snow;varying vec2 vAt;varying float vLeft;
      void main(){
        const vec3 UP=vec3(-.50,.82,-.28); // steeper than the sun, or they would be seen from their end
        float z=cameraPosition.z-3.-mod(cameraPosition.z-3.-at.y,${LONG.toFixed(1)}),far=cameraPosition.z-z;
        vec3 foot=vec3(at.x,-.2,z),p=foot+UP*(uv.y*13.);
        vec3 side=normalize(cross(UP,cameraPosition-foot-UP*4.));p+=side*position.x*at.z*(1.+.5*uv.y);
        float m=-z,inside=step(snow.x,m)*step(m,snow.y);
        vLeft=snow.z*inside*smoothstep(5.,16.,far)*(1.-smoothstep(42.,66.,far))*(.20+.05*sin(time*.5+at.w*6.));vAt=vec2(position.x*2.,uv.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: 'varying vec2 vAt;varying float vLeft;void main(){float k=1.-vAt.x*vAt.x;gl_FragColor=vec4(vec3(1.,.88,.68)*(vLeft*k*k*smoothstep(0.,.12,vAt.y)*(1.-smoothstep(.45,1.,vAt.y))),1.);}',
  }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

/** Snow in the air. The card moves every flake by itself: they live in a box that travels with the camera. */
export function flakes(snow, time, count = 170) {
  const g = new THREE.InstancedBufferGeometry(), square = new THREE.PlaneGeometry(1, 1), at = new Float32Array(count * 4);
  for (let i = 0; i < at.length; i++) { const s = Math.sin((i + 1) * 91.7) * 43758.5453; at[i] = s - Math.floor(s); }
  g.index = square.index; g.setAttribute('position', square.attributes.position); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { snow, time }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `attribute vec4 at;uniform float time;uniform vec4 snow;varying vec2 vAt;varying float vLeft;
      void main(){
        const vec3 BOX=vec3(16.,7.,30.);vec3 p=at.xyz*BOX+vec3(sin(time*(.6+at.w)+at.x*40.)*.7+time*.5,-time*(.8+.7*at.w),0.);
        vec3 from=cameraPosition-vec3(8.,3.5,29.);p=from+mod(p-from,BOX);
        vec4 e=viewMatrix*vec4(p,1.);vLeft=snow.z*(1.-smoothstep(-2.5,-.8,e.z))*smoothstep(-29.,-18.,e.z)*.85;vAt=position.xy*2.;
        e.xy+=position.xy*(.035+.045*at.w);gl_Position=projectionMatrix*e;
      }`,
    fragmentShader: 'varying vec2 vAt;varying float vLeft;void main(){gl_FragColor=vec4(.96,.98,1.,vLeft*(1.-smoothstep(.3,1.,length(vAt))));}',
  }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
