import * as THREE from 'three';

export const SUN = new THREE.Vector3(-0.42, 0.40, -0.81).normalize();
/** The park repeats every this many metres, so all of it is built, and its shadows worked out, before the run. */
export const LOOP = 160;
export const WIDE = 32; // metres of ground, across, that keep park shadows
/** Follows the sun from a point down to the height of the path: everything on one ray of light ends at the same place. */
export const FALL = `vec2(${(-SUN.x / SUN.y).toFixed(5)},${(-SUN.z / SUN.y).toFixed(5)})`;
/**
 * The landscape at each point of the ground. snow: metres where the snow in sight starts and ends, and how much of its light there is (src/landscapes.js).
 * season(): the shades that fall there, out of those of bakeShade.
 */
export const SEASON = `uniform vec4 snow;
float snowAt(vec2 p){float m=-p.y+2.6*sin(p.x*.8+1.)+1.4*sin(p.x*2.3+p.y*.9);return smoothstep(snow.x-6.,snow.x+6.,m)*(1.-smoothstep(snow.y-6.,snow.y+6.,m));}
vec4 season(vec4 t,vec2 p){return mix(t,vec4(1.,t.a,t.b,1.),snowAt(p));}
`;
/** Light of the sky left at a point `g` of the ground, following the sun: a very blurred copy of the shade tells how much is covered around it. Goes after SEASON. */
export const SKY_LEFT = `float skyLeft(vec2 g){vec4 t=season(textureLod(park,vec2(g.x/${WIDE.toFixed(1)}+.5,-g.y/${LOOP.toFixed(1)}),5.),g);
  return mix(.45+.55*t.g*mix(t.b,1.,.4),1.,smoothstep(${(WIDE / 2 - 5).toFixed(1)},${(WIDE / 2).toFixed(1)},abs(g.x)));}`;
const wrap = THREE.MathUtils.euclideanModulo;

/** Things repeated along the park, cut in stretches of `size` metres. Each stretch has a near and a far version. `tints`: a colour for each thing. */
export class Strip {
  constructor(parent, size, layers) {
    this.size = size;
    this.stretches = Array.from({ length: LOOP / size }, () => ({ near: [], far: [] }));
    /** Every mesh, by layer */
    this.all = layers.map(({ near, far, material, farMaterial = material, order, receive, matrices, tints }) => {
      const parts = this.stretches.map(() => []), meshes = [];
      matrices.forEach((m, i) => parts[Math.floor(wrap(-m.elements[14], LOOP) / size) % parts.length].push([m, tints?.[i]]));
      parts.forEach((list, k) => {
        if (!list.length) return;
        for (const [geometry, slot, look] of [[near, 'near', material], [far, 'far', farMaterial]]) {
          if (!geometry) continue; // another layer stands for it
          const mesh = new THREE.InstancedMesh(geometry, look, list.length);
          list.forEach(([m, tint], i) => { mesh.setMatrixAt(i, m); if (tint) mesh.setColorAt(i, tint); });
          mesh.receiveShadow = receive; mesh.renderOrder = order; mesh.computeBoundingSphere();
          parent.add(mesh); meshes.push(mesh); this.stretches[k][slot].push(mesh);
        }
      });
      return meshes;
    });
  }

  /** Puts each stretch where the walker is about to need it. `behind`: metres kept at the back. `detailed`, `reach`: metres ahead. `shown(metres)`: whether the stretch that starts there belongs to its landscape. */
  place(dist, { behind, detailed, reach, shown = () => true }) {
    const n = this.stretches.length, first = Math.floor((dist - behind) / this.size);
    for (let i = first; i < first + n; i++) {
      const k = wrap(i, n), s = this.stretches[k], ahead = i * this.size - dist, near = ahead < detailed, seen = ahead < reach && shown(i * this.size);
      for (const m of s.near) { m.visible = seen && near; m.position.z = (k - i) * this.size; }
      for (const m of s.far) { m.visible = seen && !near; m.position.z = (k - i) * this.size; }
    }
  }
}

/**
 * Shadows of everything that never moves, seen along the sun and stored once for the whole loop.
 * Red: trunks and lamps. Green: leaves. Blue: kerb. Alpha: the pines of the snow, which stand on the same metres. Each surface picks what can fall on it, so nothing shades itself.
 */
export function bakeShade(renderer, casters) {
  const long = Math.min(4096, renderer.capabilities.maxTextureSize);
  const target = new THREE.WebGLRenderTarget(1024, long, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapT: THREE.RepeatWrapping, anisotropy: 2 });
  const scene = new THREE.Scene(), camera = new THREE.Camera(), turn = { value: 0 };
  for (const { geometry, matrices, channel, map } of casters) {
    const material = new THREE.ShaderMaterial({
      uniforms: { turn, map: { value: map ?? null } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
      vertexShader: `uniform float turn;varying vec2 u;
        void main(){u=uv;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vec2 g=p.xz+${FALL}*p.y;
        gl_Position=vec4(g.x/${(WIDE / 2).toFixed(1)},(turn-g.y/${LOOP.toFixed(1)})*2.-1.,0.,1.);}`,
      fragmentShader: `uniform sampler2D map;varying vec2 u;
        void main(){${map ? 'if(texture2D(map,u).a<.5)discard;' : ''}gl_FragColor=vec4(${[0, 1, 2, 3].map((c) => (c === channel ? '0.' : '1.')).join(',')});}`,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.frustumCulled = false; scene.add(mesh);
  }
  const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(target); renderer.clear();
  for (const t of [-1, 0, 1]) { turn.value = t; renderer.render(scene, camera); } // both ends of the loop fall on each other
  renderer.setRenderTarget(null); renderer.setClearColor(color, alpha);
  for (const m of scene.children) { m.material.dispose(); m.dispose(); }
  return target.texture;
}

/** Takes from the light `lit` what moving things cover at the place `at` of their shadow map. Goes after <shadowmap_pars_fragment> and `uniform bool moving`. `live`: see shade(). */
export const liveShade = (live) => `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#define AT(X,Y) texture2DCompare(m,at.xy+vec2(X,Y),at.z)
float liveShade(sampler2D m,DirectionalLightShadow l,vec3 at,float lit){
  at.z+=l.shadowBias;
  if(!moving||lit<.004||at.x<0.||at.x>1.||at.y<0.||at.y>1.||at.z>1.)return lit; // under a tree there is no light left to take away
  ${live === 'quick' ? 'return lit*AT(0.,0.);' : ''}
  vec2 r=l.shadowRadius/l.shadowMapSize,h=r*.5;
  float s=AT(-r.x,-r.y)+AT(r.x,-r.y)+AT(-r.x,r.y)+AT(r.x,r.y)+AT(0.,0.);
  if(s>4.5)return lit;
  if(s<.5)return 0.; // all agree: only the edge of a shadow needs the rest
  return lit*(s+AT(0.,-r.y)+AT(-r.x,0.)+AT(r.x,0.)+AT(0.,r.y)+AT(-h.x,-h.y)+AT(h.x,-h.y)+AT(-h.x,h.y)+AT(h.x,h.y))/13.;
}
#endif`;

/**
 * Teaches a lit material to read those shadows. `from`: channels that fall on it, like 'rgb'.
 * `live`: it also gets the moving shadows of the characters and obstacles; 'quick', with harder edges and one reading instead of up to thirteen.
 */
export function shade(s, park, from, live) {
  s.uniforms.park = park; s.uniforms.moving = park.moving; s.uniforms.snow = park.snow;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPark;')
    .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>\n#ifdef USE_SHADOWMAP\nvPark=worldPosition.xz+${FALL}*worldPosition.y;\n#endif`);
  const lights = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \].*?vDirectionalShadowCoord\[ i \] \)/,
    live ? 'liveShade(directionalShadowMap[ i ],directionalLightShadow,vDirectionalShadowCoord[ i ].xyz,parkShade())' : 'parkShade()');
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', lights + (from === 'rgb' ? '\n#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0\nirradiance*=skyLeft(vPark);\n#endif' : '')).replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
    uniform sampler2D park;uniform bool moving;varying vec2 vPark;
    ${SEASON}${SKY_LEFT}
    float parkShade(){
      vec4 t=season(texture2D(park,vec2(vPark.x/${WIDE.toFixed(1)}+.5,-vPark.y/${LOOP.toFixed(1)})),vPark);
      return mix(${[...from].map((c) => 't.' + c).join('*')},1.,smoothstep(${(WIDE / 2 - 2).toFixed(1)},${(WIDE / 2).toFixed(1)},abs(vPark.x)));
    }
    ${liveShade(live)}`);
}
