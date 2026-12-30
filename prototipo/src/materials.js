import * as THREE from 'three';
import { SEASON, SUN, shade } from './park.js';
import { GROW } from './grass.js';
import { pineMaterial } from './pines.js';
import { TRODDEN, quickFoot, quickPath, quickPlant, quickProp, quickSoil } from './quick.js';

const NOISE = `
uniform sampler3D noiseMap;
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(noiseMap,(i+f+.5)/64.).r;}
vec3 bmp(vec3 N,vec3 p,float h){vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,N),b=cross(N,sx);float det=dot(sx,a);
 vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(det)*N-g);}
#define FINE(v,size) mix(v,.5,smoothstep(size*.35,size*1.1,PX))`;

const EYE = `vec3 q=(p-HEAD)/HSC;float sd=sign(q.x);vec3 e=normalize(q-vec3(sd*.0535,.0215,-.0795));
 float r=acos(clamp(dot(e,normalize(vec3(sd*.42,.02,-1.))),-1.,1.))/1.05;
 vec3 ir=mix(vec3(.050,.020,.006),vec3(.150,.064,.016),vn(vec3(e.xy*22.,1.)));
 vec3 c=mix(vec3(.004),ir,smoothstep(.50,.57,r));c=mix(c,vec3(.015,.006,.004),smoothstep(.82,.95,r));
 diffuseColor.rgb=mix(c,vec3(.030,.015,.011),smoothstep(1.,1.1,r));`;
const WOOL = `float w=sin(p.x*480.+p.z*480.)*sin(p.y*480.),n=vn(p*14.)*.6+vn(p*31.)*.4,z=FINE(vn(p*260.),.005);w=(FINE(w*.5+.5,.008)-.5)*2.;H=w*.0005+z*.0011+n*.004;diffuseColor.rgb*=.55+.75*n+.25*z;`;
// The same wool from where the camera runs: the weave is thinner than a pixel, so only its average colour is left
const WOOL_FAR = 'float n=vn(p*14.)*.6+vn(p*31.)*.4;diffuseColor.rgb*=.675+.75*n;';
const LEATHER =`float n=vn(p*30.)*.6+vn(p*70.)*.4,m=FINE(vn(p*190.),.006);H=n*.004+m*.0008;diffuseColor.rgb*=.45+.95*n;RG=.7+.6*n;`;

/** Snow lies on what looks up. x: how much; y: whether it snows there, where everything is damp and darker, to stand out from the white. */
const SETTLE = `
#ifdef USE_INSTANCING
  vec4 lies=modelMatrix*instanceMatrix*vec4(position,1.);
#else
  vec4 lies=modelMatrix*vec4(position,1.);
#endif
vWhite=snowAt(lies.xz)*vec2(smoothstep(.35,.85,objectNormal.y),1.);`;

/** Random values on a 64-cell grid that repeats. One lookup replaces eight hashes per noise call. */
function noiseTexture() {
  const N = 64, data = new Uint16Array(N ** 3); let s = 12345;
  for (let i = 0; i < data.length; i++) { s = (s * 48271) % 2147483647; data[i] = THREE.DataUtils.toHalfFloat(s / 2147483647); }
  const t = new THREE.Data3DTexture(data, N, N, N);
  Object.assign(t, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  return t;
}

export function makeMaterials(assets, renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const reflections = pm.fromEquirectangular(assets.tex.sky).texture;
  pm.dispose();
  const HEAD = `vec3(${assets.headAt.map((v) => v.toFixed(4)).join(',')})`, HSC = assets.headScale.toFixed(3);

  const recipes = new Map(), lights = new Map(), mattes = new Map();
  const lawn = { value: new THREE.Vector4(6, 80, 1, 1) }; // see grass.js
  const park = { value: null, moving: { value: true }, snow: { value: new THREE.Vector4(1e6, 1e6, 0, 0) } }; // shadows of the park, worked out while loading, and the landscape: see park.js
  /** o.glsl may edit diffuseColor, H (relief in metres) and RG (roughness factor). o.rim: warm edge light. o.through: light through thin parts. o.under, o.live: see shade(). o.fill: light from the sky, for matte materials that used to reflect it. o.lift: light from the side of the player, for obstacles, whose visible side never gets the sun. o.safe: it glows while nothing can hurt him. o.gleam: the most sunlight it can mirror, so it shines without burning out. o.white: where snow settles on it: 'top', 'path', or 'all', with some on its sides too. */
  function pbr(color, o = {}) {
    // Plants and soil fill most of the screen and never shine: the cheap matte model is enough for them.
    const m = o.matte ? new THREE.MeshLambertMaterial({ color, side: o.side ?? THREE.FrontSide, vertexColors: !!o.colors, ...o.maps }) : new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, vertexColors: !!o.colors,
      envMap: reflections, envMapIntensity: o.reflect ?? 0.5, ...o.maps,
    });
    if (o.normal) m.normalScale.setScalar(o.normal);
    const under = o.under ?? 'rg', live = o.live ?? true, plain = !o.glsl && !o.rim && !o.through && !o.vertex && !o.fill && !o.gleam && !o.safe && !o.lift && !o.white;
    const key = JSON.stringify([o.matte, o.glsl, o.rim, o.through, o.vertex, o.fill, o.gleam, o.safe, o.lift, o.white, under, live]);
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s) => {
      shade(s, park, under, live);
      if (plain) return;
      const lies = o.white === 'top' || o.white === 'all', settled = lies ? 'diffuseColor.rgb=mix(diffuseColor.rgb*(1.-vWhite.y*.74),vec3(.80,.85,.94),vWhite.x);' : o.white ? 'diffuseColor.rgb=snowy(diffuseColor.rgb,trodden(vPark,diffuseColor.rgb));' : '';
      s.uniforms.sunView = { value: m.userData.sunView };
      s.uniforms.time = m.userData.time; s.uniforms.noiseMap = noiseMap; s.uniforms.lawn = lawn; if (o.safe) s.uniforms.safe = safe;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float time;${lies ? SEASON + 'varying vec2 vWhite;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position;${o.vertex || ''}${lies ? SETTLE + (o.white === 'all' ? 'vWhite.x=mix(vWhite.x,vWhite.y,.55);' : '') : ''}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform vec3 sunView;${o.safe ? 'uniform float safe;' : ''}\n#define HEAD ${HEAD}\n#define HSC ${HSC}\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat H=0.,RG=1.;{vec3 p=vP;float PX=length(fwidth(vP));${o.glsl || ''}}
${settled}`)
        .replace('void main() {', `${lies ? 'varying vec2 vWhite;' : o.white ? TRODDEN : ''}\nvoid main() {`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*RG,.05,1.);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.glsl && !o.fill && o.glsl.includes('H=') ? 'normal=bmp(normal,-vViewPosition,H);' : ''}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${o.gleam ? `reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(${o.gleam}));` : ''}`)
        .replace('#include <opaque_fragment>', `{vec3 E=normalize(vViewPosition);
          float back=pow(max(dot(E,-sunView),0.),3.);
          ${o.rim ? `float fr=pow(1.-clamp(dot(normal,E),0.,1.),3.);outgoingLight+=vec3(1.,.68,.38)*fr*${o.rim.toFixed(2)}*(.25+.75*max(dot(normal,sunView),0.));` : ''}
          ${o.fill ? `outgoingLight+=diffuseColor.rgb*vec3(${o.fill.toFixed(2)});` : ''}
          ${o.through ? `outgoingLight+=diffuseColor.rgb*vec3(1.25,1.,.45)*${o.through.toFixed(2)}*(.25+back)*.8;` : ''}
          ${o.lift ? `float ahead=clamp(dot(normal,E),0.,1.);outgoingLight+=(diffuseColor.rgb*vec3(1.,.93,.80)*(.35+.65*ahead)+vec3(.10,.065,.03)*pow(1.-ahead,2.))*${o.lift.toFixed(2)};` : ''}
          ${o.safe ? 'outgoingLight+=(outgoingLight*1.5+vec3(.42,.24,.07))*safe;' : ''}}
          #include <opaque_fragment>`);
    };
    m.userData.sunView = sunView; m.userData.time = time;
    recipes.set(m, [color, o]);
    return m;
  }
  const safe = { value: 0 }; // see blink.js
  const noiseMap = { value: noiseTexture() }, sunView = SUN.clone(), time = { value: 0 };
  const sway = 'transformed.x+=sin(time*1.7+position.x*2.+position.z*1.3+instanceMatrix[3].z)*.05*max(position.y,0.)*max(position.y,0.);';
  const { tex } = assets;
  return {
    park, lawn, safe,
    /** Cheaper version of a material: matte, in plain colours or with the colour texture alone. */
    light(material) {
      if (!lights.has(material)) { const [color, o] = recipes.get(material); lights.set(material, pbr(color, { ...o, maps: o.maps && { map: o.maps.map }, normal: 0, glsl: '', matte: true, live: false, fill: 0.3 })); }
      return lights.get(material);
    },
    /** For the medium level: the same colours, pattern and relief textures without mirroring the sky, which phones pay for in every pixel. What has no recipe stays as it is. */
    matte(material) {
      if (!recipes.has(material)) return material;
      if (!mattes.has(material)) { const [color, o] = recipes.get(material); mattes.set(material, o.matte ? material : pbr(color, { ...o, maps: o.maps && { map: o.maps.map, normalMap: o.maps.normalMap }, matte: true, gleam: '', fill: 0.18, glsl: o.glsl === WOOL ? WOOL_FAR : o.glsl, live: (o.live ?? true) && 'quick' })); }
      return mattes.get(material);
    },
    frame(camera, t) { sunView.copy(SUN).transformDirection(camera.matrixWorldInverse); time.value = t; },
    // Noha's coat is grown and baked in Blender: tools/noha.py
    coat: pbr('#fff', { rough: 0.58, maps: tex.noha, rim: 0.5 }),
    liver: pbr('#fff', { rough: 0.44, maps: tex.noha, normal: 0.4, rim: 0.45 }),
    ear: pbr('#fff', { rough: 0.48, maps: tex.noha, normal: 0.4, rim: 0.45, through: 0.5, side: THREE.DoubleSide }),
    nose: pbr('#52261c', { rough: 0.25, reflect: 1, glsl: 'float c=vn(p*480.);H=c*.0004;diffuseColor.rgb*=.75+.4*c;' }),
    eye: pbr('#fff', { rough: 0.06, reflect: 1.3, glsl: EYE }),
    mouth: pbr('#3a1216', { rough: 0.5 }),
    tongue: pbr('#c4545c', { rough: 0.38, glsl: 'float k=vn(p*620.);H=k*.00012;diffuseColor.rgb*=(.86+.22*vn(p*45.))*(.94+.12*k);diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.55,.42,.45),diffuseColor.rgb,smoothstep(.10,.20,-(p.z-HEAD.z)/HSC));RG=.8+.5*k;', through: 0.22, rim: 0.25 }),
    strap: pbr('#15161a', { rough: 0.65, rim: 0.5 }),
    vest: pbr('#e8560a', { rough: 0.62, glsl: 'float w=(FINE(sin((p.y+p.z)*760.)*sin((p.y-p.z)*760.)*.5+.5,.005)-.5)*2.;H=w*.0004;diffuseColor.rgb*=.75+.4*vn(p*22.);', rim: 0.7 }),
    coatCloth: pbr('#4a5a34', { rough: 0.92, glsl: WOOL, rim: 0.7, safe: true }),
    hat: pbr('#7a1f1c', { rough: 0.92, glsl: WOOL, rim: 0.9, safe: true }),
    pants: pbr('#4b3a2c', { rough: 0.92, glsl: WOOL, rim: 0.4, safe: true }),
    leather: pbr('#6b3d1c', { rough: 0.5, glsl: LEATHER, rim: 0.4, safe: true }),
    boots: pbr('#4a2a16', { rough: 0.5, glsl: LEATHER, rim: 0.4, safe: true }),
    skin: pbr('#c98a68', { rough: 0.55, glsl: 'float n=vn(p*42.);H=n*.003;diffuseColor.rgb*=.75+.45*n;', rim: 0.7, safe: true }),
    hair: pbr('#ddd6cb', { rough: 0.55, side: THREE.DoubleSide, through: 0.35, safe: true }),
    fur: pbr('#fff', { rough: 0.8, colors: true, rim: 1.4 }),
    path: quickPath({ ...tex.path, park }),
    // The same path for the high level: its tiles catch the low sun
    tiles: pbr('#f0dcd2', { rough: 1.15, reflect: 0.2, gleam: '.15,.09,.04', maps: tex.path, under: 'rgb', white: 'path' }),
    ground: quickSoil({ map: tex.ground.map, park }),
    bark: pbr('#fff', { rough: 0.95, maps: tex.bark, reflect: 0.3, rim: 0.35, lift: 0.35 }),
    // Bark far from the path hardly reflects: the matte model is enough
    treeBark: pbr('#fff', { matte: true, maps: tex.bark, rim: 0.35, fill: 0.1, under: 'g', live: false }),
    stone: pbr('#fff', { rough: 0.9, white: 'top', lift: 0.45, glsl: 'float n=vn(p*7.)*.5+vn(p*18.)*.3+vn(p*50.)*.2;H=n*.02;diffuseColor.rgb=mix(vec3(.13,.12,.105),vec3(.42,.39,.34),n);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.09,.02),smoothstep(.5,.66,vn(p*3.+4.))*.6);' }),
    curb: pbr('#fff', { matte: true, white: 'all', glsl: 'float n=vn(p*18.)*.6+vn(p*50.)*.4;diffuseColor.rgb=mix(vec3(.15,.14,.12),vec3(.40,.37,.32),n);' }),
    bin: pbr('#1c6b48', { rough: 0.45, white: 'top', lift: 0.55, side: THREE.DoubleSide, glsl: 'float n=vn(p*24.);diffuseColor.rgb*=.7+.5*n;', rim: 0.6 }),
    prop: quickProp({ map: tex.props, park }), foot: quickFoot(), below: quickFoot(0.45),
    // Plants and soil have their own cheaper light: see quick.js
    leaves: quickPlant({ through: 1.5, map: tex.leaf, park }), treeLeaves: quickPlant({ frost: true, through: 1.9, map: tex.leaf, park }),
    grass: quickPlant({ through: 1.1, shaded: true, vertex: sway + GROW, attributes: 'attribute vec3 blade;uniform vec4 lawn;', uniforms: { time, lawn }, park }),
    pines: pineMaterial(tex.pines, park.snow), time,
    lamp: pbr('#1d2420', { rough: 0.45, rim: 0.8, under: 'g', live: false }),
    leash: pbr('#15161a', { rough: 0.7, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.0) }),
    petals: quickPlant({ melts: true, through: 0.9, shaded: true, vertex: sway, uniforms: { time }, park }),
    drift: quickPlant({ melts: true, through: 1.4, shaded: true, map: tex.leaf, colors: false, park }),
  };
}
