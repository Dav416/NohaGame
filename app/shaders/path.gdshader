// The path of the lower levels keeps its relief and every shadow, the moving ones too. How much sky is left, which changes slowly, is worked out per corner.
shader_type spatial;
render_mode unshaded, fog_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D relief : filter_linear_mipmap, repeat_enable;
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D shadows : filter_nearest, repeat_disable;
varying vec2 vPark;
varying vec2 vUv;
varying vec3 vShadow;
varying vec2 vOpenDepth;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vPark = at.xz + FALL * at.y; vUv = UV;
	vOpenDepth = vec2(skyLeft(park, vPark), -(VIEW_MATRIX * vec4(at, 1.)).z);
	vShadow = shadowed(at + vec3(0., .03, 0.));
}
void fragment() {
	vec3 t = season(texture(park, parkAt(vPark)), vPark).rgb;
	float lit = live_shade(shadows, vShadow, t.r * t.g * t.b, false);
	vec3 n = normalize(texture(relief, up(vUv)).xzy * vec3(2., 2., -2.) + vec3(-1., -1., 1.));
	vec3 c = to_linear(texture(map, up(vUv)).rgb);
	if (border.z + border.w > 0.) { float white = trodden(vPark, c); c = snowy(c, white); n = mix(n, vec3(0., 1., 0.), white * .8); }
	ALBEDO = (misty(screen(c * (sunlight(n) * lit + bounce(n) + hemisphere(n) * vOpenDepth.x) * RPI + c * lamplight(vPark)), vOpenDepth.y));
}
