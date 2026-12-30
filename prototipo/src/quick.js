import * as THREE from 'three';
import { FALL, LOOP, SKY_LEFT, SUN, WIDE } from './park.js';
import { TURF } from './grass.js';

/**
 * Plants and soil fill most of the screen, and the light hardly changes within a leaf. Here it is worked out once per corner,
 * already with the final colours, and every pixel only blends the result. The looks match the full materials, which the high level keeps.
 */
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(',')})`;
const BOUNCE = new THREE.Vector3(3, 3, 11).normalize();
/** The same lights as World.light(), for plain matte surfaces. */
const LIGHT = `
const vec3 TO_SUN=${v3(SUN.toArray())},TO_BOUNCE=${v3(BOUNCE.toArray())};
vec3 sunlight(vec3 n){return vec3(1.,.72,.43)*5.2*max(dot(n,TO_SUN),0.);}
vec3 skylight(vec3 n){return vec3(1.,.86,.70)*1.15*max(dot(n,TO_BOUNCE),0.)+mix(vec3(.36,.27,.15),vec3(.62,.74,1.),n.y*.5+.5)*1.25;}
vec3 screen(vec3 c){c=ACESFilmicToneMapping(c);return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
`;
const SHADE = `uniform sampler2D park;
${SKY_LEFT}
float parkShade(vec3 at){vec2 g=at.xz+${FALL}*at.y;vec4 t=textureLod(park,vec2(g.x/${WIDE.toFixed(1)}+.5,-g.y/${LOOP.toFixed(1)}),1.);
  return mix(t.r*t.g*t.b,1.,smoothstep(${(WIDE / 2 - 2).toFixed(1)},${(WIDE / 2).toFixed(1)},abs(g.x)));}`;
const REF = 0.36; // the middle tone of the leaf picture: colours are exact there, and very close elsewhere

/** through: light that comes across the leaf. map: a picture cut out by its transparency. shaded: the park casts shadows on it. */
export function quickPlant({ through, map, shaded, vertex = '', attributes = '', uniforms = {}, park, colors = true }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: colors, fog: true, toneMapped: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map ?? null }, park, ...uniforms },
    vertexShader: `varying vec3 vFront,vBack;varying vec2 vAt;uniform float time;${attributes}
      #include <common>
      #include <fog_pars_vertex>
      #include <tonemapping_pars_fragment>
      ${LIGHT}${shaded ? SHADE : ''}
      void main(){
        vec3 vColor=vec3(1.);
        #ifdef USE_COLOR
          vColor*=color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor*=instanceColor;
        #endif
        #ifdef USE_INSTANCING
          mat4 place=modelMatrix*instanceMatrix;
        #else
          mat4 place=modelMatrix;
        #endif
        vec3 transformed=position;${vertex}
        vec4 at=place*vec4(transformed,1.),mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        mat3 m=mat3(place);vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        float lit=${shaded ? 'parkShade(at.xyz)' : '1.'},open=${shaded ? `skyLeft(at.xz+${FALL}*at.y)` : '1.'},back=pow(max(dot(normalize(cameraPosition-at.xyz),-TO_SUN),0.),3.);
        vec3 across=vec3(1.25,1.,.45)*${(through * 0.8).toFixed(3)}*(.25+back),tone=vColor${map ? `*${REF}` : ''};
        vFront=screen(tone*((sunlight(n)*lit+skylight(n)*open)*RECIPROCAL_PI+across))${map ? `/${Math.sqrt(REF).toFixed(4)}` : ''};
        vBack=screen(tone*((sunlight(-n)*lit+skylight(-n)*open)*RECIPROCAL_PI+across))${map ? `/${Math.sqrt(REF).toFixed(4)}` : ''};
        vAt=uv;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vFront,vBack;varying vec2 vAt;uniform sampler2D map;
      #include <fog_pars_fragment>
      void main(){
        ${map ? 'vec4 t=texture2D(map,vAt);if(t.a<.5)discard;' : ''}
        gl_FragColor=vec4((gl_FrontFacing?vFront:vBack)${map ? '*sqrt(t.rgb)' : ''},1.);
        #include <fog_fragment>
      }`,
  });
}

/** Soil: its light changes slowly, and the lawn covers it, so it keeps its picture and the shade of the trees and loses the fine relief. */
export function quickSoil({ map, park }) {
  return new THREE.ShaderMaterial({
    fog: true, toneMapped: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map }, park },
    vertexShader: `varying vec3 vSun,vSky,vPlace;varying vec2 vMapUv;
      #include <common>
      #include <fog_pars_vertex>
      ${LIGHT.replace(/vec3 screen.*\n/, '')}
      void main(){
        vec4 at=modelMatrix*vec4(position,1.),mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        vSun=sunlight(normal)*RECIPROCAL_PI;vSky=skylight(normal)*RECIPROCAL_PI;vPlace=at.xyz;vMapUv=uv;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vSun,vSky,vPlace;varying vec2 vMapUv;uniform sampler2D map;
      #include <common>
      #include <fog_pars_fragment>
      #include <tonemapping_pars_fragment>
      ${LIGHT}${SHADE}
      void main(){
        vec4 diffuseColor=texture2D(map,vMapUv);{${TURF}}
        gl_FragColor=vec4(screen(diffuseColor.rgb*(vSun*parkShade(vPlace)+vSky*skyLeft(vPlace.xz+${FALL}*vPlace.y))),1.);
        #include <fog_fragment>
      }`,
  });
}
