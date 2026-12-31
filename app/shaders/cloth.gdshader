// The banner of the record. It hangs from the top; its folds are drawn as light and shade, because it has no other light.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
uniform float at;
varying vec2 vLightDepth;
void vertex() {
	float loose = (4.75 - VERTEX.y) / 2.13, a = at * 5. - VERTEX.x * 2.6, b = at * 3.1 + VERTEX.x * 1.3;
	VERTEX.z = loose * (.2 * sin(a) + .12 * sin(b));
	vLightDepth = vec2(1. + (.06 + .2 * loose) * cos(a) + .08 * loose * cos(b), -(MODELVIEW_MATRIX * vec4(VERTEX, 1.)).z);
}
void fragment() {
	vec4 t = texture(map, vec2(UV.x, 1. - UV.y));
	if (t.a < .5) discard;
	ALBEDO = (misty(screen(to_linear(t.rgb) * vLightDepth.x), vLightDepth.y));
}
