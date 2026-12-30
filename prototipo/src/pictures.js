import { SEASON, SUN } from './park.js';

/**
 * What is always far away is a picture made in Blender (tools/valley.py), with its final colours, light and shadows.
 */
const ARC = Math.PI, LOW = -0.42, HIGH = 0.33; // what the valley covers: around, and up and down as height over distance. The same as in tools/valley.py

/** The sky, with the valley in front of it; in winter, white mist and the snowy mountains. Only one is worked out, except while they change. */
export const SKY = `uniform sampler2D map,valley,winter;varying vec3 d;${SEASON}
vec2 at;
vec4 land(sampler2D from){return at.y<1.&&abs(at.x-.5)<.5?textureLod(from,vec2(at.x,max(at.y,.001)),0.):vec4(0.);}
vec3 evening(vec3 n){
  vec4 h=land(valley);if(h.a>.99)return h.rgb;
  gl_FragColor=vec4(textureLod(map,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5),0.).rgb,1.);
  #include <colorspace_fragment>
  return h.rgb+gl_FragColor.rgb*(1.-h.a);
}
vec3 cold(vec3 n){
  float sun=max(dot(n,vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')})),0.);
  vec3 mist=vec3(.76,.80,.87)+vec3(.20,.13,.04)*pow(sun,5.),c=mix(mist,vec3(.52,.64,.82),smoothstep(.16,.95,n.y))+vec3(.22,.16,.08)*pow(sun,24.);
  vec4 h=land(winter);return mix(h.rgb+c*(1.-h.a),mist,.75*exp(-abs(n.y+.02)*6.));
}
void main(){
  vec3 n=normalize(d),c=vec3(0.);
  at=vec2(atan(n.x,-n.z)/${ARC.toFixed(5)}+.5,(n.y/length(n.xz)-(${LOW.toFixed(2)}))/${(HIGH - LOW).toFixed(2)});
  if(snow.z<1.)c=evening(n);
  if(snow.z>0.)c=mix(c,cold(n),snow.z);
  gl_FragColor=vec4(c,1.);
}`;
