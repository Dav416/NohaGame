// What is always far away is a picture made in Blender, with its final colours: the sky, with the land of each landscape in front of it.
// Only the landscapes before and after the nearest border are drawn, and the two of them only while the light changes.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "common.gdshaderinc"
#include "far.gdshaderinc"
uniform sampler2D map : filter_linear, repeat_disable; // the sky of the evening. Its clouds serve for other skies
uniform sampler2D here : filter_linear, repeat_disable;
uniform sampler2D there : filter_linear, repeat_disable;
uniform int here_sky = 0; // 0: the evening as it was painted. 1: white mist. 2: a clear sky, with the colours below
uniform int there_sky = 0;
uniform mat4 here_air; // columns: colour near the horizon, colour above, glow of the sun and how narrow it is, colour of the clouds and how many. The fourth number of the first one: how many stars
uniform mat4 there_air;
uniform float veil = 0.; // mist over the land while one gives way to the other, so that a city never shows through the water
varying vec3 vWay;
vec4 land(sampler2D from, vec2 at) { return at.y < 1. && abs(at.x - .5) < .5 ? textureLod(from, up(vec2(at.x, max(at.y, .001))), 0.) : vec4(0.); }
vec3 painted(vec3 n, float turn) { return textureLod(map, up(vec2(fract(atan(n.z, n.x) * .15915494 + .5 + turn), asin(clamp(n.y, -1., 1.)) * .31830989 + .5)), 0.).rgb; }
vec3 heaven(int kind, mat4 air, vec3 n, vec4 h) {
	if (h.a > .99 && kind != 1) return h.rgb;
	if (kind == 0) return h.rgb + painted(n, 0.) * (1. - h.a);
	float sun = max(dot(n, TO_SUN), 0.);
	if (kind == 1) {
		vec3 mist = vec3(.76, .80, .87) + vec3(.20, .13, .04) * pow(sun, 5.), c = mix(mist, vec3(.52, .64, .82), smoothstep(.16, .95, n.y)) + vec3(.22, .16, .08) * pow(sun, 24.);
		return mix(h.rgb + c * (1. - h.a), mist, .75 * exp(-abs(n.y + .02) * 6.));
	}
	vec3 c = mix(air[0].rgb, air[1].rgb, smoothstep(-.02, .62, n.y));
	c = mix(c, air[3].rgb, air[3].a * smoothstep(.36, .80, painted(n, .36).r) * smoothstep(.14, .28, n.y)); // turned, so that the sun painted in it is never in sight
	if (air[0].a > 0. && n.y > .02) { // stars: one here and there in a net over the sky
		vec2 net = vec2(atan(n.x, -n.z) * 46., asin(n.y) * 46.), cell = floor(net), at = fract(net) - .5;
		vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
		float far = length((at - (dice.xy - .5) * .7) * vec2(cos(asin(n.y)), 1.));
		c += vec3(.85, .92, 1.) * step(1. - air[0].a, dice.z) * (.25 + .75 * dice.x) * (1. - smoothstep(.02, .075, far)) * smoothstep(.02, .20, n.y);
	}
	return h.rgb + (c + air[2].rgb * pow(sun, air[2].a)) * (1. - h.a);
}
void vertex() {
	vec4 p = INV_PROJECTION_MATRIX * vec4(VERTEX.xy, 1., 1.);
	vWay = mat3(INV_VIEW_MATRIX) * (p.xyz / p.w);
	POSITION = vec4(VERTEX.xy, FAR_Z, 1.);
}
void fragment() {
	vec3 n = normalize(vWay), c = vec3(0.);
	vec2 at = vec2(atan(n.x, -n.z) / 3.14159 + .5, (n.y / length(n.xz) + .42) / .75);
	if (border.y < 1.) c = heaven(here_sky, here_air, n, land(here, at));
	if (border.y > 0.) c = mix(c, heaven(there_sky, there_air, n, land(there, at)), border.y);
	if (veil > 0.) c = mix(c, to_screen(fog_air.rgb), veil * exp(-max(n.y - .02, 0.) * 9.));
	ALBEDO = (c);
}
