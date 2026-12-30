import * as THREE from 'three';
import { SUN } from './park.js';

/** Layer 0: scenery, drawn at a resolution that adapts. Layer 1: whatever the player looks at, always drawn at full resolution. */
export const ACTORS = 1;
/** Layer 2: seen only by the sun. Simple bodies that cast the shadows of the characters. */
const CASTERS = 2;
export const toActors = (object) => { object.traverse((o) => o.layers.set(ACTORS)); return object; };

/**
 * What casts shadows wears one of these for them. three.js would share a single one among everything and prepare it again, in the middle of a run,
 * depending on what is drawn first: a thing with a picture or without it, with bones or without them.
 */
export const SHADOW = { still: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), bones: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) };

/**
 * Gives a character simpler versions of every part, and returns the switch between them:
 * 'full', to be seen up close; 'run', fewer triangles and the same materials; 'matte', materials without reflections; 'light', plain ones. Eyes and nose keep their shine: they are tiny.
 * Its shadow always comes from the simple parts, so it is not drawn whole twice.
 */
export function versionsOf(group, assets, mat) {
  const parts = [];
  group.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const { material: m } = o, shiny = m === mat.eye || m === mat.nose;
    parts.push([o, o.geometry, assets.geometry(o.geometry.name + 'Low'), { full: m, run: m, matte: shiny ? m : mat.matte(m), light: shiny ? m : mat.light(m) }]);
  });
  for (const [o, , simple, { full: material }] of parts) {
    if (!o.castShadow) continue;
    const m = new THREE.SkinnedMesh(simple, material); m.bind(o.skeleton, o.bindMatrix); m.castShadow = true; m.customDepthMaterial = SHADOW.bones; m.frustumCulled = false; m.layers.set(CASTERS);
    o.castShadow = false; o.parent.add(m);
  }
  return (version) => { for (const [o, whole, simple, looks] of parts) { o.geometry = version === 'full' ? whole : simple; o.material = looks[version]; } };
}

/**
 * Two pictures a frame: the scenery on its own, then the actors on the screen with the scenery filled in behind them.
 * The screen never needs the depth of the whole scenery, which phones pay dearly for: only `floor` is drawn again, painted with that same picture, to hide what is buried.
 */
export class Stage {
  constructor(renderer, scene, sun, floor, moving) {
    Object.assign(this, { renderer, scene, moving, still: false, scale: 0.8, speed: 0, triangles: 0, calls: 0 });
    renderer.autoClear = false; renderer.info.autoReset = false;
    scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
    // Shadows are drawn after three.js has chosen what is visible: from here on the actors count too,
    // so they cast shadows on the scenery without being drawn in the scenery pass.
    const shadow = sun.shadow, update = shadow.updateMatrices;
    shadow.updateMatrices = (light) => { this.camera.layers.enable(ACTORS); this.camera.layers.enable(CASTERS); update.call(shadow, light); };

    this.target = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace });
    // Same colour output as the screen, so materials shared by both passes need one shader, not two.
    this.target.isXRRenderTarget = true;
    this.target.texture.internalFormat = 'RGBA8'; // with smooth edges both copies of the picture must have the same format
    const uniforms = this.uniforms = { map: { value: this.target.texture }, pixel: { value: new THREE.Vector2() }, texel: { value: new THREE.Vector2() }, blur: { value: 0 }, aspect: { value: 1 }, sun: { value: new THREE.Vector3() } };
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const picture = (position, depthWrite, defines = {}) => new THREE.ShaderMaterial({
      uniforms, defines, depthWrite, toneMapped: false,
      vertexShader: `void main(){gl_Position=${position};}`,
      fragmentShader: `uniform sampler2D map;uniform vec2 pixel,texel;uniform float blur,aspect;uniform vec3 sun;
        void main(){
          vec2 u=gl_FragCoord.xy*pixel;vec3 c=texture2D(map,u).rgb;
          vec2 d=u-vec2(.5,.56);float r=dot(d*vec2(min(aspect,1.4),1.),d*vec2(min(aspect,1.4),1.)),edge=smoothstep(.16,.70,r);
          // Speed streaks at the borders only; the centre is sharpened instead.
          vec2 s=d*blur*edge;
          float k=smoothstep(0.,.25,edge*step(.0001,blur));vec3 raw=c;
          #ifndef SOFT
          if(k<1.){vec3 around=(textureLod(map,u+vec2(texel.x,0.),0.).rgb+textureLod(map,u-vec2(texel.x,0.),0.).rgb+textureLod(map,u+vec2(0.,texel.y),0.).rgb+textureLod(map,u-vec2(0.,texel.y),0.).rgb)*.25;
          c=clamp(c+(c-around)*.45,min(c,around)*.86,max(c,around)*1.12);}
          #endif
          if(k>0.)c=mix(c,(raw+textureLod(map,u-s*.34,0.).rgb+textureLod(map,u-s*.67,0.).rgb+textureLod(map,u-s,0.).rgb)*.25,k);
          #ifdef RICH
          // Smaller copies of the picture are already blurred: that is the glow, and it keeps the beams free of noise.
          vec3 glow=(textureLod(map,u,3.).rgb+textureLod(map,u,4.).rgb+textureLod(map,u,5.).rgb)/3.;
          c+=max(glow-.62,0.)*vec3(.34,.27,.18);
          if(sun.z>0.){
            vec2 to=(sun.xy-u)/14.,at=u;float beam=0.,left=1.;
            for(int i=0;i<14;i++){at+=to;float l=dot(textureLod(map,clamp(at,.002,.998),2.).rgb,vec3(.3,.5,.2));beam+=smoothstep(.70,.98,l)*left;left*=.93;}
            float away=length((u-sun.xy)*vec2(aspect,1.));
            c+=(1.-c)*vec3(1.,.72,.40)*beam*.062*sun.z*exp(-away*1.1);
          }
          #endif
          c*=1.-.30*smoothstep(.12,.75,r);
          gl_FragColor=vec4(c,1.);
        }`,
    });
    const flat = 'vec4(position.xy,1.,1.)', solid = 'projectionMatrix*modelViewMatrix*vec4(position,1.)';
    this.screen = new THREE.Mesh(triangle, picture(flat, false));
    // At the far end and after everything solid, so it only fills what the actors leave free; dust and other see-through things go on top.
    this.screen.frustumCulled = false; this.screen.renderOrder = 100;
    scene.add(toActors(this.screen));
    const painted = picture(solid, true), both = (defines) => [picture(flat, false, defines), picture(solid, true, defines)];
    this.looks = { normal: [this.screen.material, painted], light: both({ SOFT: 1 }), rich: both({ RICH: 1 }) }; this.style = 'normal';
    this.backdrop = [this.screen, ...floor.map((o) => { const m = new THREE.Mesh(o.geometry, painted); m.renderOrder = 99; o.add(toActors(m)); return m; })];
  }

  /**
   * light: the scenery is not sharpened, which reads it four more times for every pixel, and what moves casts no shadow.
   * rich: smooth edges, and the light of the sun spills over the picture. Call resize or setScale afterwards.
   */
  look(name) {
    if (name === this.style) return; this.style = name;
    this.still = name === 'light'; this.moving.value = !this.still;
    const rich = name === 'rich', [screen, floor] = this.looks[name], { target } = this;
    this.backdrop.forEach((m, i) => { m.material = i ? floor : screen; });
    target.dispose(); target.samples = rich ? 4 : 0;
    target.texture.generateMipmaps = rich; target.texture.minFilter = rich ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  }

  resize(width, height, ratio) {
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(width, height, false);
    this.width = Math.floor(width * ratio); this.height = Math.floor(height * ratio);
    this.uniforms.pixel.value.set(1 / this.width, 1 / this.height);
    this.setScale(this.scale);
  }

  setScale(scale) {
    this.scale = scale;
    const w = Math.max(2, Math.round(this.width * scale)), h = Math.max(2, Math.round(this.height * scale));
    this.target.setSize(w, h); this.uniforms.texel.value.set(1 / w, 1 / h); this.uniforms.aspect.value = w / h;
  }

  render(camera, shadows = true) {
    const { renderer, scene } = this;
    this.camera = camera; renderer.info.reset();
    this.uniforms.blur.value = this.speed;
    if (this.style === 'rich') { // where the sun is on the screen, and how much we face it
      const { value: sun } = this.uniforms.sun, facing = -sun.copy(SUN).transformDirection(camera.matrixWorldInverse).z;
      if (facing > 0.05) { sun.copy(SUN).multiplyScalar(1000).add(camera.position).project(camera); sun.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(facing, 0.05, 0.6)); } else sun.z = 0;
    }
    renderer.shadowMap.needsUpdate = shadows && !this.still;
    camera.layers.set(0);
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, camera);
    camera.layers.set(ACTORS); renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera);
    this.triangles = renderer.info.render.triangles; this.calls = renderer.info.render.calls;
  }
}
