import * as THREE from 'three';
import { FALL, LOOP, SEASON, SKY_LEFT, SUN, WIDE, liveShade } from './park.js';

/**
 * Plants and soil fill most of the screen, and the light hardly changes within a leaf. Here it is worked out once per corner,
 * already with the final colours, and every pixel only blends the result. What moves casts no shadow on them.
 */
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(',')})`;
const BOUNCE = new THREE.Vector3(3, 3, 11).normalize();
/** The same lights as World.weather(), for plain matte surfaces. */
const LIGHT = `${SEASON}
const vec3 TO_SUN=${v3(SUN.toArray())},TO_BOUNCE=${v3(BOUNCE.toArray())};
vec3 sunlight(vec3 n){return mix(vec3(5.2,3.744,2.236),vec3(3.9,3.24,2.57),snow.z)*max(dot(n,TO_SUN),0.);}
vec3 bounce(vec3 n){return mix(vec3(1.15,.989,.805),vec3(.85,.94,1.05),snow.z)*max(dot(n,TO_BOUNCE),0.);}
vec3 hemisphere(vec3 n){return mix(mix(vec3(.36,.27,.15),vec3(.55,.60,.72),snow.z),vec3(.62,.74,1.),n.y*.5+.5)*1.25;}
vec3 skylight(vec3 n){return bounce(n)+hemisphere(n);}
vec3 screen(vec3 c){c=ACESFilmicToneMapping(c);return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
`;
const SHADE = `uniform sampler2D park;
${SKY_LEFT}
float parkShade(vec3 at){vec2 g=at.xz+${FALL}*at.y;vec4 t=season(textureLod(park,vec2(g.x/${WIDE.toFixed(1)}+.5,-g.y/${LOOP.toFixed(1)}),1.),g);
  return mix(t.r*t.g*t.b,1.,smoothstep(${(WIDE / 2 - 2).toFixed(1)},${(WIDE / 2).toFixed(1)},abs(g.x)));}`;
const SNOW = 'vec3(.80,.85,.94)';
/** Snow on the path at `at`: whole at the edges, and trodden towards the middle, where it only stays between the stones. c: colour of the stones. Goes after SEASON. */
export const TRODDEN = `float trodden(vec2 at,vec3 c){float l=dot(c,vec3(.33));
  return snowAt(at)*clamp(smoothstep(1.5,2.45,abs(at.x)+.22*sin(at.y*1.3)+.16*sin(at.y*3.1+at.x*2.))+.03+.62*(1.-smoothstep(.08,.24,l)),0.,1.);}
vec3 snowy(vec3 c,float much){return mix(c*mix(vec3(1.),vec3(.50,.58,.72),min(much*30.,1.)),${SNOW},much);}`;
const REF = 0.36; // the middle tone of the leaf picture: colours are exact there, and very close elsewhere

/** through: light that comes across the leaf. map: a picture cut out by its transparency. shaded: the park casts shadows on it. melts: there is none where it snows. frost: it carries snow there. */
export function quickPlant({ through, map, shaded, vertex = '', attributes = '', uniforms = {}, park, colors = true, melts, frost }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: colors, fog: true, toneMapped: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map ?? null }, park, snow: park.snow, ...uniforms },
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
        ${melts ? 'if(snowAt(place[3].xz)>.5){gl_Position=vec4(2.,2.,2.,1.);return;}' : ''}
        vec3 transformed=position;${vertex}
        vec4 at=place*vec4(transformed,1.),mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        mat3 m=mat3(place);vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        float lit=${shaded ? 'parkShade(at.xyz)' : '1.'},open=${shaded ? `skyLeft(at.xz+${FALL}*at.y)` : '1.'},back=pow(max(dot(normalize(cameraPosition-at.xyz),-TO_SUN),0.),3.);
        ${frost ? 'float cold=snowAt(place[3].xz);vColor=mix(vColor,mix(vec3(.16,.30,.22),vec3(2.1,2.25,2.5),smoothstep(-.1,.75,abs(n.y)+.35*sin(position.x*9.+position.y*7.+position.z*8.))),cold);' : ''}
        vec3 across=vec3(1.25,1.,.45)*${(through * 0.8).toFixed(3)}*(.25+back)${frost ? '*(1.-.85*cold)' : ''},tone=vColor${map ? `*${REF}` : ''};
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

/**
 * The path keeps its relief and every shadow, the moving ones too. It is flat, so its relief needs no turning, and how much sky is left,
 * which changes slowly, is worked out per corner: its mesh needs one about every metre.
 */
export function quickPath({ map, normalMap, park }) {
  const { fog, lights } = THREE.UniformsLib;
  return new THREE.ShaderMaterial({
    fog: true, toneMapped: false, lights: true, // the lights bring the map of the moving shadows
    uniforms: { ...THREE.UniformsUtils.clone(fog), ...THREE.UniformsUtils.clone(lights), map: { value: map }, relief: { value: normalMap }, park, snow: park.snow, moving: park.moving },
    vertexShader: `varying vec2 vPark,vMapUv;varying float vOpen;uniform sampler2D park;
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      ${SEASON}${SKY_LEFT}
      void main(){
        vec4 at=modelMatrix*vec4(position,1.),mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        vPark=at.xz+${FALL}*at.y;vMapUv=uv;vOpen=skyLeft(vPark);
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(at+vec4(normal*directionalLightShadows[0].shadowNormalBias,0.));
        #endif
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vPark,vMapUv;varying float vOpen;uniform sampler2D map,relief,park;uniform bool moving;
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <tonemapping_pars_fragment>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      ${LIGHT}${TRODDEN}
      ${liveShade(true)}
      void main(){
        vec3 t=season(texture2D(park,vec2(vPark.x/${WIDE.toFixed(1)}+.5,-vPark.y/${LOOP.toFixed(1)})),vPark).rgb;float lit=t.r*t.g*t.b;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          lit=liveShade(directionalShadowMap[0],directionalLightShadows[0],vDirectionalShadowCoord[0].xyz,lit);
        #endif
        vec3 n=normalize(texture2D(relief,vMapUv).xzy*vec3(2.,2.,-2.)+vec3(-1.,-1.,1.));
        vec3 c=texture2D(map,vMapUv).rgb;if(snow.y>0.){float white=trodden(vPark,c);c=snowy(c,white);n=mix(n,vec3(0.,1.,0.),white*.8);}
        gl_FragColor=vec4(screen(c*(sunlight(n)*lit+bounce(n)+hemisphere(n)*vOpen)*RECIPROCAL_PI),1.);
        #include <fog_fragment>
      }`,
  });
}

/**
 * Obstacles wear a picture with their light already in it (tools/obstacles.py), so they are cheap and never get lost in the dark:
 * the shade of the park dims them only a little, all at once, so they still belong to the place where they stand.
 */
export function quickProp({ map, park, gain = 1 }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: true, toneMapped: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map }, park, snow: park.snow },
    vertexShader: `varying vec2 vMapUv;varying float vLit,vCold;varying vec3 vWhere;uniform sampler2D park;${SEASON}
      #include <common>
      #include <fog_pars_vertex>
      void main(){
        vec4 at=modelMatrix*vec4(position,1.),mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        vec2 g=modelMatrix[3].xz;vec4 t=season(textureLod(park,vec2(g.x/${WIDE.toFixed(1)}+.5,-g.y/${LOOP.toFixed(1)}),4.),g);
        vCold=snowAt(g);vWhere=at.xyz;
        vLit=${gain.toFixed(2)}*mix(.80,1.05,t.r*t.g);vMapUv=uv;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vMapUv;varying float vLit,vCold;varying vec3 vWhere;uniform sampler2D map;
      #include <common>
      #include <fog_pars_fragment>
      #include <tonemapping_pars_fragment>
      ${LIGHT}
      void main(){
        vec3 c=texture2D(map,vMapUv).rgb,face=cross(dFdx(vWhere),dFdy(vWhere));
        c=mix(c*(1.-.76*vCold),vec3(.74,.80,.90),vCold*smoothstep(.62,.88,face.y/max(length(face),1e-9))); // damp and dark, to stand out from the white, with snow on top
        gl_FragColor=vec4(screen(c*vLit),1.);
        #include <fog_fragment>
      }`,
  });
}

/** The dark where an obstacle meets the ground, soft at its edges. The lower levels draw no moving shadows, and without it obstacles look afloat. */
export const quickFoot = (dark = 0.72) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vAt;void main(){vAt=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vAt;void main(){vec2 k=1.-smoothstep(vec2(.55,.15),vec2(1.),abs(vAt));gl_FragColor=vec4(.035,.02,.015,${dark}*k.x*k.y);}`,
});

/** Fallen leaves all over the ground. A second copy, turned, takes turns with the first in large patches, so that nobody sees it repeat; some patches are redder.
 * The picture fits a whole number of times in 20 m, the length the ground moves at once; the patches stay where they are. */
const FALLEN = `vec2 g=vPlace.xz;float patches=sin(g.x*.55+1.7*sin(g.y*.21))+sin(g.y*.37+1.3*sin(g.x*.33));
 diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,vMapUv.yx+.37).rgb,smoothstep(-.2,.2,patches))*mix(vec3(.80,.60,.50),vec3(1.),.5+.25*patches);`;

/** Soil: its light changes slowly, and leaves cover it, so it keeps its picture and the shade of the trees and loses the fine relief. */
export function quickSoil({ map, park }) {
  return new THREE.ShaderMaterial({
    fog: true, toneMapped: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map }, park, snow: park.snow },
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
        vec4 diffuseColor=texture2D(map,vMapUv);{${FALLEN}}
        float white=snowAt(vPlace.xz);diffuseColor.rgb=mix(diffuseColor.rgb,${SNOW}*(.90+.14*smoothstep(.02,.22,texture2D(map,vMapUv*.4,2.).g)),white);
        gl_FragColor=vec4(screen(diffuseColor.rgb*(vSun*parkShade(vPlace)+vSky*skyLeft(vPlace.xz+${FALL}*vPlace.y))),1.);
        #include <fog_fragment>
      }`,
  });
}
