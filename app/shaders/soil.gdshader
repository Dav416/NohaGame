// What covers the ground of each landscape: fallen leaves, a meadow. A second copy, turned, takes turns with the first in large patches, so that nobody sees it repeat; some patches have another tone.
shader_type spatial;
render_mode unshaded, fog_disabled;
#include "common.gdshaderinc"
uniform sampler2D here : filter_linear_mipmap_anisotropic, repeat_enable; // before the nearest border
uniform sampler2D there : filter_linear_mipmap_anisotropic, repeat_enable; // and after it
uniform vec3 here_worn = vec3(.80, .60, .50); // tone of the patches
uniform vec3 there_worn = vec3(.80, .60, .50);
uniform vec2 drop = vec2(0.); // how much more the ground falls on the left, before and after: it lets the water be seen
uniform int seen = 0; // which of the two is in sight: 0 before, 1 after, 2 both. Only then are both read
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 vSun;
varying vec3 vSky;
varying vec4 vPlace; // and how far
varying vec2 vUv;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	at.y -= (drop.x * (1. - smoothstep(border.x - 64., border.x - 24., -at.z)) + drop.y * smoothstep(border.x + 24., border.x + 64., -at.z)) * pow(max(-at.x - 7.2, 0.), 1.25);
	VERTEX.y += at.y - (MODEL_MATRIX * vec4(VERTEX, 1.)).y; // the ground is never turned nor stretched
	vSun = sunlight(NORMAL) * RPI; vSky = skylight(NORMAL) * RPI; vPlace = vec4(at, -(VIEW_MATRIX * vec4(at, 1.)).z); vUv = UV;
}
vec3 cover(sampler2D map, vec2 uv, float patches, vec3 worn) {
	return mix(to_linear(texture(map, up(uv)).rgb), to_linear(texture(map, up(uv.yx + .37)).rgb), smoothstep(-.2, .2, patches)) * mix(worn, vec3(1.), .5 + .25 * patches);
}
void fragment() {
	vec2 g = vPlace.xz;
	float patches = sin(g.x * .55 + 1.7 * sin(g.y * .21)) + sin(g.y * .37 + 1.3 * sin(g.x * .33));
	vec3 c;
	if (seen == 0) c = cover(here, vUv, patches, here_worn);
	else if (seen == 1) c = cover(there, vUv, patches, there_worn);
	else c = mix(cover(here, vUv, patches, here_worn), cover(there, vUv, patches, there_worn), beyond(g));
	if (border.z + border.w > 0.) c = mix(c, vec3(.80, .85, .94) * (.90 + .14 * smoothstep(.02, .22, to_linear(texture(here, up(vUv * .4), 2.).rgb).g)), snowAt(g));
	vec2 f = g + FALL * vPlace.y;
	vec4 t = season(textureLod(park, parkAt(f), 1.), f);
	float lit = mix(t.r * t.g * t.b, 1., smoothstep(14., 16., abs(f.x)));
	ALBEDO = (misty(screen(c * (vSun * lit + vSky * skyLeft(park, f) + lamplight(g))), vPlace.w));
}
