import * as THREE from 'three';

/**
 * What is always far away, drawn once while loading and shown as a picture during the run.
 * Both pictures keep the final colours, with light and shadows, so they match the models they stand for.
 */
export const TURNS = 8; // directions a tree can face, one picture each
const TILE = [256, 320]; // pixels of each tree
const ARC = (160 * Math.PI) / 180, LOW = -0.42, HIGH = 0.33; // what the horizon covers: around, and up and down as height over distance
const SLICES = 32;

/** Whether the picture of the horizon fills the view. `yaw`: how far from straight ahead it looks. `half`: half its width. In radians. */
export const covers = (yaw, half) => Math.abs(yaw) + half < ARC / 2 - 0.05;

/** Same colour output as the screen: see Stage. */
function canvas(width, height, options) {
  const target = new THREE.WebGLRenderTarget(width, height, { colorSpace: THREE.SRGBColorSpace, ...options });
  target.isXRRenderTarget = true; target.texture.internalFormat = 'RGBA8'; return target;
}

/** Draws each [camera, x, y, before] of `list` on its own piece of `target`, with only `subjects` in sight. */
function paint(renderer, scene, subjects, target, [w, h], list) {
  const hidden = scene.children.filter((o) => !o.isLight && !subjects.includes(o) && o.visible);
  const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), { density } = scene.fog;
  for (const o of hidden) o.visible = false;
  scene.fog.density = 0; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.clear(); target.scissorTest = true;
  for (const [camera, x, y, before] of list) {
    before?.(); target.viewport.set(x, y, w, h); target.scissor.copy(target.viewport);
    renderer.setRenderTarget(target); renderer.render(scene, camera);
  }
  target.scissorTest = false; target.viewport.set(0, 0, target.width, target.height); target.scissor.copy(target.viewport);
  renderer.setRenderTarget(null); renderer.setClearColor(color, alpha); scene.fog.density = density;
  for (const o of hidden) o.visible = true;
}

/** Valley and city seen from the path, in narrow slices so straight lines stay straight. `far`: the group that holds `meshes`. */
export function bakeHorizon(renderer, scene, far, meshes) {
  const wide = Math.min(4096, renderer.capabilities.maxTextureSize), high = wide / 4, w = wide / SLICES, half = Math.tan(ARC / SLICES / 2);
  const target = canvas(wide, high), others = far.children.filter((o) => !meshes.includes(o) && o.visible), was = far.position.clone();
  for (const o of others) o.visible = false;
  far.position.set(0, 0, 0);
  paint(renderer, scene, [far], target, [w, high], Array.from({ length: SLICES }, (_, i) => {
    const camera = new THREE.Camera(); camera.position.set(0, 2.6, 5); camera.rotation.y = -((i + 0.5) / SLICES - 0.5) * ARC; camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective(-half, half, HIGH, LOW, 1, 4000); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return [camera, i * w, 0];
  }));
  for (const o of others) o.visible = true;
  far.position.copy(was); return target.texture;
}

/** The sky, with the picture of the horizon in front of it when `far` is on. */
export const SKY = `uniform sampler2D map,horizon;uniform bool far;varying vec3 d;
void main(){
  vec3 n=normalize(d);vec4 h=vec4(0.);
  if(far){
    vec2 at=vec2(atan(n.x,-n.z)/${ARC.toFixed(5)}+.5,(n.y/length(n.xz)-(${LOW.toFixed(2)}))/${(HIGH - LOW).toFixed(2)});
    if(at.y<1.)h=textureLod(horizon,clamp(at,.0005,.9995),0.);
    if(h.a>.99){gl_FragColor=h;return;}
  }
  gl_FragColor=vec4(textureLod(map,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5),0.).rgb,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb=h.rgb+gl_FragColor.rgb*(1.-h.a);
}`;

/** Flat stand-ins for trees. `kinds`: the parts each kind of tree is made of, as { geometry, material, receive }. */
export class TreePictures {
  constructor(kinds) {
    this.kinds = kinds; let side = 0, top = 0;
    for (const { geometry } of kinds.flat()) {
      geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox;
      side = Math.max(side, Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z))); top = Math.max(top, max.y);
    }
    this.box = [side, -0.4, top + 0.1];
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: null } }, fog: true, toneMapped: false,
      vertexShader: `attribute float kind;varying vec2 vAt;
        #include <fog_pars_vertex>
        void main(){
          vec3 o=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;float s=length(instanceMatrix[0].xyz);
          float turn=mod(floor(atan(-instanceMatrix[0].z,instanceMatrix[0].x)*${(TURNS / (2 * Math.PI)).toFixed(6)}+.5),${TURNS}.);
          vec2 c=normalize(cameraPosition.xz-o.xz);
          vec4 mvPosition=viewMatrix*vec4(o+vec3(c.y,0.,-c.x)*position.x*s+vec3(0.,position.y*s,0.),1.);
          vAt=vec2((turn+uv.x)/${TURNS}.,(kind+uv.y)/${kinds.length}.);gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map;varying vec2 vAt;
        #include <fog_pars_fragment>
        void main(){
          vec4 t=texture2D(map,vAt,-.6);if(t.a<.4)discard;
          gl_FragColor=vec4(t.rgb/t.a,1.);
          #include <fog_fragment>
        }`,
    });
  }

  /** The flat shape for one kind of tree. */
  shape(kind) {
    const [side, low, top] = this.box, g = new THREE.PlaneGeometry(side * 2, top - low); g.translate(0, (top + low) / 2, 0);
    g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(4).fill(kind), 1)); return g;
  }

  /** `places`: where a real tree of each kind stands, so its own shade is on it. `frame(camera)`: prepares the light for a view. */
  bake(renderer, scene, places, frame) {
    const [side, low, top] = this.box, [w, h] = TILE, list = [], models = [], turn = new THREE.Matrix4();
    const target = canvas(w * TURNS, h * this.kinds.length, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 });
    this.kinds.forEach((parts, kind) => {
      const at = new THREE.Vector3().setFromMatrixPosition(places[kind]), camera = new THREE.OrthographicCamera(-side, side, top, low, 1, 100);
      camera.position.set(at.x, at.y, at.z + 50); camera.updateMatrixWorld();
      const own = parts.map(({ geometry, material, receive }) => {
        const m = new THREE.InstancedMesh(geometry, material, 1); m.receiveShadow = receive; m.frustumCulled = false; scene.add(m); models.push([kind, m]); return m;
      });
      for (let k = 0; k < TURNS; k++) list.push([camera, k * w, kind * h, () => {
        frame(camera); for (const [of, m] of models) m.visible = of === kind;
        for (const m of own) { m.setMatrixAt(0, turn.makeRotationY((k / TURNS) * 2 * Math.PI).setPosition(at)); m.instanceMatrix.needsUpdate = true; }
      }]);
    });
    paint(renderer, scene, models.map(([, m]) => m), target, TILE, list);
    for (const [, m] of models) { scene.remove(m); m.dispose(); }
    this.material.uniforms.map.value = target.texture;
  }
}
