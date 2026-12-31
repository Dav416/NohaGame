// One flat picture for each tree, always turned to the player. The light is already in it. Each one wears its kind, whether it is mirrored, and how dark it is.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 sizes; // pixels across of the tall ones and of the small ones, and metres that a small one covers
uniform vec3 evening; // tint it takes in each light, so that it still belongs when it is seen from the next landscape
uniform vec3 winter;
uniform float reach = 130.; // metres where the first of each tree is seen: it fills in as it comes closer
varying vec2 vAt;
varying vec3 vToneDepth; // and how much of it is missing
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz;
	float s = length(MODEL_MATRIX[0].xyz), kind = INSTANCE_CUSTOM.r, tiny = step(2.5, kind);
	vec2 size = mix(vec2(sizes.x / 102.4, 10.), vec2(sizes.z), tiny), c = normalize(CAMERA_POSITION_WORLD.xz - o.xz);
	float x = (UV.x - .5) * size.x * s, u = mix(.004, .996, mix(UV.x, 1. - UV.x, INSTANCE_CUSTOM.g));
	vec4 mv = VIEW_MATRIX * vec4(o + vec3(c.y * x, (UV.y - .02) * size.y * s, -c.x * x), 1.);
	POSITION = PROJECTION_MATRIX * mv;
	vAt = mix(vec2((kind + u) * sizes.x / 2048., UV.y), vec2(sizes.x * 3. / 2048. + u * sizes.y / 2048., (kind - 3. + mix(.004, .996, UV.y)) * sizes.y / 1024.), tiny);
	vToneDepth = vec3(1. - INSTANCE_CUSTOM.b, -mv.z, smoothstep(reach - 35., reach, CAMERA_POSITION_WORLD.z - o.z));
}
void fragment() {
	vec4 t = texture(map, up(vAt), -.5);
	if (t.a < mix(.42, 1.01, vToneDepth.z)) discard;
	ALBEDO = (misty(t.rgb / t.a * vToneDepth.x * mix(evening, winter, snow.z), vToneDepth.y));
}
