import * as THREE from 'three';

/** Layer 0: scenery, drawn at a resolution that adapts. Layer 1: whatever the player looks at, always drawn at full resolution. */
export const ACTORS = 1;
export const toActors = (object) => { object.traverse((o) => o.layers.set(ACTORS)); return object; };

/**
 * Two pictures a frame: the scenery on its own, then the actors on the screen with the scenery filled in behind them.
 * The screen never needs the depth of the whole scenery, which phones pay dearly for: only `floor` is drawn again, painted with that same picture, to hide what is buried.
 */
export class Stage {
  constructor(renderer, scene, sun, floor) {
    Object.assign(this, { renderer, scene, scale: 0.8, speed: 0, triangles: 0, calls: 0 });
    renderer.autoClear = false; renderer.info.autoReset = false;
    scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
    // Shadows are drawn after three.js has chosen what is visible: from here on the actors count too,
    // so they cast shadows on the scenery without being drawn in the scenery pass.
    const shadow = sun.shadow, update = shadow.updateMatrices;
    shadow.updateMatrices = (light) => { this.camera.layers.enable(ACTORS); update.call(shadow, light); };

    this.target = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace });
    // Same colour output as the screen, so materials shared by both passes need one shader, not two.
    this.target.isXRRenderTarget = true;
    const uniforms = this.uniforms = { map: { value: this.target.texture }, pixel: { value: new THREE.Vector2() }, texel: { value: new THREE.Vector2() }, blur: { value: 0 }, aspect: { value: 1 } };
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const picture = (position, depthWrite) => new THREE.ShaderMaterial({
      uniforms, depthWrite, toneMapped: false,
      vertexShader: `void main(){gl_Position=${position};}`,
      fragmentShader: `uniform sampler2D map;uniform vec2 pixel,texel;uniform float blur,aspect;
        void main(){
          vec2 u=gl_FragCoord.xy*pixel;vec3 c=texture2D(map,u).rgb;
          vec2 d=u-vec2(.5,.56);float r=dot(d*vec2(min(aspect,1.4),1.),d*vec2(min(aspect,1.4),1.)),edge=smoothstep(.16,.70,r);
          // Speed streaks at the borders only; the centre is sharpened instead.
          vec2 s=d*blur*edge;
          float k=smoothstep(0.,.25,edge*step(.0001,blur));vec3 raw=c;
          if(k<1.){vec3 around=(textureLod(map,u+vec2(texel.x,0.),0.).rgb+textureLod(map,u-vec2(texel.x,0.),0.).rgb+textureLod(map,u+vec2(0.,texel.y),0.).rgb+textureLod(map,u-vec2(0.,texel.y),0.).rgb)*.25;
          c=clamp(c+(c-around)*.45,min(c,around)*.86,max(c,around)*1.12);}
          if(k>0.)c=mix(c,(raw+textureLod(map,u-s*.34,0.).rgb+textureLod(map,u-s*.67,0.).rgb+textureLod(map,u-s,0.).rgb)*.25,k);
          c*=1.-.30*smoothstep(.12,.75,r);
          gl_FragColor=vec4(c,1.);
        }`,
    });
    this.screen = new THREE.Mesh(triangle, picture('vec4(position.xy,1.,1.)', false));
    // At the far end and after everything solid, so it only fills what the actors leave free; dust and other see-through things go on top.
    this.screen.frustumCulled = false; this.screen.renderOrder = 100;
    scene.add(toActors(this.screen));
    const painted = picture('projectionMatrix*modelViewMatrix*vec4(position,1.)', true);
    this.backdrop = [this.screen, ...floor.map((o) => { const m = new THREE.Mesh(o.geometry, painted); m.renderOrder = 99; o.add(toActors(m)); return m; })];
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
    const { renderer, scene } = this, background = scene.background;
    this.camera = camera; renderer.info.reset();
    this.uniforms.blur.value = this.speed;
    renderer.shadowMap.needsUpdate = shadows;
    camera.layers.set(0);
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, camera);
    camera.layers.set(ACTORS); scene.background = null; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera);
    scene.background = background;
    this.triangles = renderer.info.render.triangles; this.calls = renderer.info.render.calls;
  }
}
