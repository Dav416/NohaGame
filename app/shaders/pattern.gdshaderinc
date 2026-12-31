// Patterns worked out from the place each point has at rest: wool, leather, stone. See Materials.
uniform highp sampler3D noise_map : filter_linear, repeat_enable;
const vec3 HEAD = vec3(0., 1.285, -.765); // where the head of Noha is, and its size: the same as in noha.json
const float HSC = 1.08;
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(noise_map, (i + f + .5) / 64., 0.).r; }
#define FINE(v, size) mix(v, .5, smoothstep(size * .35, size * 1.1, PX))
