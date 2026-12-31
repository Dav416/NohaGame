// Fallen leaves all over the ground. A second copy, turned, takes turns with the first in large patches, so that nobody sees it repeat; some patches are redder.
shader_type spatial;
render_mode unshaded, fog_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 vSun;
varying vec3 vSky;
varying vec4 vPlace; // and how far
varying vec2 vUv;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vSun = sunlight(NORMAL) * RPI; vSky = skylight(NORMAL) * RPI; vPlace = vec4(at, -(VIEW_MATRIX * vec4(at, 1.)).z); vUv = UV;
}
void fragment() {
	vec2 g = vPlace.xz;
	float patches = sin(g.x * .55 + 1.7 * sin(g.y * .21)) + sin(g.y * .37 + 1.3 * sin(g.x * .33));
	vec3 c = mix(to_linear(texture(map, up(vUv)).rgb), to_linear(texture(map, up(vUv.yx + .37)).rgb), smoothstep(-.2, .2, patches)) * mix(vec3(.80, .60, .50), vec3(1.), .5 + .25 * patches);
	c = mix(c, vec3(.80, .85, .94) * (.90 + .14 * smoothstep(.02, .22, to_linear(texture(map, up(vUv * .4), 2.).rgb).g)), snowAt(g));
	vec2 f = g + FALL * vPlace.y;
	vec4 t = season(textureLod(park, parkAt(f), 1.), f);
	float lit = mix(t.r * t.g * t.b, 1., smoothstep(14., 16., abs(f.x)));
	ALBEDO = (misty(screen(c * (vSun * lit + vSky * skyLeft(park, f))), vPlace.w));
}
