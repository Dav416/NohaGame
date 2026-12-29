import * as THREE from 'three';

const NOISE = `
uniform sampler3D noiseMap;
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(noiseMap,(i+f+.5)/64.).r;}
vec3 bmp(vec3 N,vec3 p,float h){vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,N),b=cross(N,sx);float det=dot(sx,a);
 vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(det)*N-g);}
#define FINE(v,size) mix(v,.5,smoothstep(size*.35,size*1.1,PX))`;

// Coat of a German Shorthaired Pointer, computed on the rest pose so it stays put while she runs.
const COAT = `vec3 q=p;
 float n=vn(q*vec3(84.,60.,30.)+2.5*vn(q*8.)),n2=FINE(vn(q*vec3(240.,165.,80.)+9.),.006),n3=vn(q*vec3(16.,14.,10.)+4.);
 float v=n*.50+n2*.26+n3*.24,up=smoothstep(.38,.86,q.y);
 float th=mix(.555,.43,up)+.05*smoothstep(-.3,-.62,q.z)*(1.-up);
 float s=smoothstep(th-.07,th+.07,v),ed=.05*(vn(q*30.)-.5);
 s=max(s,smoothstep(.012,-.012,length((q-vec3(0.,.95,.33))/vec3(1.25,1.,1.25))-.145+ed));
 s=max(s,smoothstep(.02,-.02,length(q-vec3(0.,1.27,-.74))-.165+ed*1.2));
 s=max(s,smoothstep(.014,-.014,length((q.yz-vec2(.80,.13))/vec2(1.,1.15))-.105+ed)*step(.05,abs(q.x)));
 s*=1.-smoothstep(.56,.66,q.z)*smoothstep(.9,.98,q.y)*.75;
 vec3 br=mix(vec3(.040,.016,.010),vec3(.085,.035,.020),n3),wh=mix(vec3(.40,.35,.31),vec3(.70,.66,.61),smoothstep(.35,.7,n3*.6+.4*(1.-up)));
 float st=FINE(vn(q*vec3(430.,430.,55.)),.004);
 diffuseColor.rgb=mix(wh,br,s)*(.78+.44*st);H=st*.0010;RG=.85+.3*st;`;
const liver = (muzzle) => `vec3 q=(p-HEAD)/HSC;float st=FINE(vn(q*vec3(620.,620.,90.)),.003),mz=${muzzle};
 vec3 c=mix(vec3(.036,.014,.009),vec3(.066,.026,.015),vn(q*20.));
 c=mix(c,vec3(.34,.25,.19),smoothstep(.62,.70,vn(q*vec3(150.,150.,95.)))*mz*.5);
 c=mix(c,vec3(.17,.075,.05),smoothstep(-.018,-.055,q.y)*mz*.7);
 diffuseColor.rgb=c*(.78+.44*st);H=st*.0007;RG=.8+.35*st;`;
const EYE = `vec3 q=(p-HEAD)/HSC;float sd=sign(q.x);vec3 e=normalize(q-vec3(sd*.0535,.0215,-.0795));
 float r=acos(clamp(dot(e,normalize(vec3(sd*.42,.02,-1.))),-1.,1.))/1.05;
 vec3 ir=mix(vec3(.11,.045,.012),vec3(.27,.125,.03),vn(vec3(e.xy*22.,1.)));
 vec3 c=mix(vec3(.004),ir,smoothstep(.42,.48,r));c=mix(c,vec3(.015,.006,.004),smoothstep(.72,.84,r));
 diffuseColor.rgb=mix(c,vec3(.07,.035,.025),smoothstep(.98,1.06,r));`;
const WOOL = `float w=sin(p.x*480.+p.z*480.)*sin(p.y*480.),n=vn(p*14.)*.6+vn(p*31.)*.4,z=FINE(vn(p*260.),.005);w=(FINE(w*.5+.5,.008)-.5)*2.;H=w*.0005+z*.0011+n*.004;diffuseColor.rgb*=.55+.75*n+.25*z;`;
const LEATHER = `float n=vn(p*30.)*.6+vn(p*70.)*.4,m=FINE(vn(p*190.),.006);H=n*.004+m*.0008;diffuseColor.rgb*=.45+.95*n;RG=.7+.6*n;`;

/** Random values on a 64-cell grid that repeats. One lookup replaces eight hashes per noise call. */
function noiseTexture() {
  const N = 64, data = new Uint16Array(N ** 3); let s = 12345;
  for (let i = 0; i < data.length; i++) { s = (s * 48271) % 2147483647; data[i] = THREE.DataUtils.toHalfFloat(s / 2147483647); }
  const t = new THREE.Data3DTexture(data, N, N, N);
  Object.assign(t, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  return t;
}

export const SUN = new THREE.Vector3(-0.42, 0.40, -0.81).normalize();

export function makeMaterials(assets, renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const reflections = pm.fromEquirectangular(assets.tex.sky).texture;
  pm.dispose();
  const HEAD = `vec3(${assets.headAt.map((v) => v.toFixed(4)).join(',')})`, HSC = assets.headScale.toFixed(3);

  /** o.glsl may edit diffuseColor, H (relief in metres) and RG (roughness factor). o.rim: warm edge light. o.through: light through thin parts. */
  function pbr(color, o = {}) {
    // Plants and soil fill most of the screen and never shine: the cheap matte model is enough for them.
    const m = o.matte ? new THREE.MeshLambertMaterial({ color, side: o.side ?? THREE.FrontSide, vertexColors: !!o.colors, ...o.maps }) : new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, vertexColors: !!o.colors,
      envMap: reflections, envMapIntensity: o.reflect ?? 0.5, ...o.maps,
    });
    if (o.normal) m.normalScale.setScalar(o.normal);
    if (!o.glsl && !o.rim && !o.through && !o.vertex) return m;
    const key = JSON.stringify([o.matte, o.glsl, o.rim, o.through, o.vertex]);
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s) => {
      s.uniforms.sunView = { value: m.userData.sunView };
      s.uniforms.time = m.userData.time; s.uniforms.noiseMap = noiseMap;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform float time;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position;${o.vertex || ''}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform vec3 sunView;\n#define HEAD ${HEAD}\n#define HSC ${HSC}\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat H=0.,RG=1.;{vec3 p=vP;float PX=length(fwidth(vP));${o.glsl || ''}}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*RG,.05,1.);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.glsl && o.glsl.includes('H=') ? 'normal=bmp(normal,-vViewPosition,H);' : ''}`)
        .replace('#include <opaque_fragment>', `{vec3 E=normalize(vViewPosition);
          float back=pow(max(dot(E,-sunView),0.),3.);
          ${o.rim ? `float fr=pow(1.-clamp(dot(normal,E),0.,1.),3.);outgoingLight+=vec3(1.,.68,.38)*fr*${o.rim.toFixed(2)}*(.25+.75*max(dot(normal,sunView),0.));` : ''}
          ${o.through ? `outgoingLight+=diffuseColor.rgb*vec3(1.25,1.,.45)*${o.through.toFixed(2)}*(.25+back)*.8;` : ''}}
          #include <opaque_fragment>`);
    };
    m.userData.sunView = sunView; m.userData.time = time;
    return m;
  }
  const noiseMap = { value: noiseTexture() }, sunView = SUN.clone(), time = { value: 0 };
  const sway = 'transformed.x+=sin(time*1.7+position.x*2.+position.z*1.3+instanceMatrix[3].z)*.05*max(position.y,0.)*max(position.y,0.);';
  const { tex } = assets;
  const leafMaps = { map: tex.leaf, alphaTest: 0.5 };
  return {
    frame(camera, t) { sunView.copy(SUN).transformDirection(camera.matrixWorldInverse); time.value = t; },
    coat: pbr('#fff', { rough: 0.56, glsl: COAT, rim: 0.55 }),
    liver: pbr('#fff', { rough: 0.42, glsl: liver('smoothstep(-.14,-.26,q.z)'), rim: 0.8 }),
    ear: pbr('#fff', { rough: 0.42, glsl: liver('0.'), rim: 1.3, through: 0.5, side: THREE.DoubleSide }),
    nose: pbr('#4a2219', { rough: 0.25, reflect: 1, glsl: 'float c=vn(p*480.);H=c*.0004;diffuseColor.rgb*=.75+.4*c;' }),
    eye: pbr('#fff', { rough: 0.06, reflect: 1.3, glsl: EYE }),
    mouth: pbr('#3a1216', { rough: 0.5 }),
    tongue: pbr('#d8606c', { rough: 0.3, glsl: 'H=vn(p*400.)*.0005;', through: 0.3 }),
    strap: pbr('#15161a', { rough: 0.65, rim: 0.5 }),
    vest: pbr('#e8560a', { rough: 0.62, glsl: 'float w=(FINE(sin((p.y+p.z)*760.)*sin((p.y-p.z)*760.)*.5+.5,.005)-.5)*2.;H=w*.0004;diffuseColor.rgb*=.75+.4*vn(p*22.);', rim: 0.7 }),
    coatCloth: pbr('#4a5a34', { rough: 0.92, glsl: WOOL, rim: 0.7 }),
    hat: pbr('#7a1f1c', { rough: 0.92, glsl: WOOL, rim: 0.9 }),
    pants: pbr('#4b3a2c', { rough: 0.92, glsl: WOOL, rim: 0.4 }),
    leather: pbr('#6b3d1c', { rough: 0.5, glsl: LEATHER, rim: 0.4 }),
    boots: pbr('#4a2a16', { rough: 0.5, glsl: LEATHER, rim: 0.4 }),
    skin: pbr('#c98a68', { rough: 0.55, glsl: 'float n=vn(p*42.);H=n*.003;diffuseColor.rgb*=.75+.45*n;', rim: 0.7 }),
    hair: pbr('#ddd6cb', { rough: 0.55, side: THREE.DoubleSide, through: 0.35 }),
    fur: pbr('#fff', { rough: 0.8, colors: true, rim: 1.4 }),
    path: pbr('#fff', { matte: true, maps: { map: tex.path.map, normalMap: tex.path.normalMap } }),
    ground: pbr('#fff', { matte: true, maps: tex.ground }),
    bark: pbr('#fff', { rough: 0.95, maps: tex.bark, reflect: 0.3, rim: 0.35 }),
    stone: pbr('#fff', { rough: 0.9, glsl: 'float n=vn(p*7.)*.5+vn(p*18.)*.3+vn(p*50.)*.2;H=n*.02;diffuseColor.rgb=mix(vec3(.13,.12,.105),vec3(.42,.39,.34),n);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.09,.02),smoothstep(.5,.66,vn(p*3.+4.))*.6);' }),
    curb: pbr('#fff', { matte: true, glsl: 'float n=vn(p*18.)*.6+vn(p*50.)*.4;diffuseColor.rgb=mix(vec3(.15,.14,.12),vec3(.40,.37,.32),n);' }),
    bin: pbr('#1c6b48', { rough: 0.45, side: THREE.DoubleSide, glsl: 'float n=vn(p*24.);diffuseColor.rgb*=.7+.5*n;', rim: 0.6 }),
    leaves: pbr('#fff', { matte: true, side: THREE.DoubleSide, colors: true, maps: leafMaps, through: 1.5 }),
    grass: pbr('#fff', { matte: true, side: THREE.DoubleSide, colors: true, through: 1.1, vertex: sway }),
    lamp: pbr('#1d2420', { rough: 0.45, rim: 0.8 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.0) }),
    petals: pbr('#fff', { matte: true, side: THREE.DoubleSide, colors: true, through: 0.9, vertex: sway }),
    drift: pbr('#fff', { matte: true, side: THREE.DoubleSide, maps: leafMaps, through: 1.4 }),
    distant: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  };
}
