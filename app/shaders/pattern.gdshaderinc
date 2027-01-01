// Patterns worked out from the place each point has at rest: wool, leather, stone. See Materials.
uniform highp sampler3D noise_map : filter_linear, repeat_enable;
uniform vec3 HEAD = vec3(0., 1.285, -.765); // where the head of the dog is, its size, and its right eye in it. Here, those of Noha, as in noha.json
uniform float HSC = 1.08;
uniform vec3 EYES = vec3(.0565, .0200, -.0725);
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(noise_map, (i + f + .5) / 64., 0.).r; }
#define FINE(v, size) mix(v, .5, smoothstep(size * .35, size * 1.1, PX))
