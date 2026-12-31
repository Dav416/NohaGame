// How far from the sun, in two bytes. What moves is drawn with this to know where its shadow falls.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
varying float vFar;
void vertex() { vFar = shadowed((MODEL_MATRIX * vec4(VERTEX, 1.)).xyz).z; }
void fragment() {
	if (texture(map, up(UV)).a < .5) discard;
	float d = floor(clamp(vFar, 0., 1.) * 65535. + .5), high = floor(d / 256.);
	ALBEDO = (vec3(high, d - high * 256., 0.) / 255.);
}
