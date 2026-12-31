// Stone houses, folded out of one picture that already has its light. They come out little by little far away, as the trees do.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 tint = vec3(1.); // see tree.gdshader
uniform float reach = 130.;
varying vec2 vUv;
varying vec4 vShineFar;
varying float vMissing;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vUv = UV;
	vShineFar = vec4(lamplight(at.xz) * .8, -(VIEW_MATRIX * vec4(at, 1.)).z);
	vMissing = smoothstep(reach - 35., reach, CAMERA_POSITION_WORLD.z - MODEL_MATRIX[3].z);
}
void fragment() {
	if (fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715)))) < vMissing) discard;
	ALBEDO = (misty(texture(map, vUv).rgb * (tint + vShineFar.rgb), vShineFar.a));
}
