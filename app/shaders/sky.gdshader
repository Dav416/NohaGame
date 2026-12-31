// What is always far away is a picture made in Blender, with its final colours. The sky, with the valley in front of it; in winter, white mist and the snowy mountains.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "common.gdshaderinc"
#include "far.gdshaderinc"
uniform sampler2D map : filter_linear, repeat_disable;
uniform sampler2D valley : filter_linear, repeat_disable;
uniform sampler2D cold_valley : filter_linear, repeat_disable;
varying vec3 vWay;
vec4 land(sampler2D from, vec2 at) { return at.y < 1. && abs(at.x - .5) < .5 ? textureLod(from, up(vec2(at.x, max(at.y, .001))), 0.) : vec4(0.); }
void vertex() {
	vec4 p = INV_PROJECTION_MATRIX * vec4(VERTEX.xy, 1., 1.);
	vWay = mat3(INV_VIEW_MATRIX) * (p.xyz / p.w);
	POSITION = vec4(VERTEX.xy, FAR_Z, 1.);
}
void fragment() {
	vec3 n = normalize(vWay), c = vec3(0.);
	vec2 at = vec2(atan(n.x, -n.z) / 3.14159 + .5, (n.y / length(n.xz) + .42) / .75);
	if (snow.z < 1.) {
		vec4 h = land(valley, at);
		c = h.a > .99 ? h.rgb : h.rgb + textureLod(map, up(vec2(atan(n.z, n.x) * .15915494 + .5, asin(clamp(n.y, -1., 1.)) * .31830989 + .5)), 0.).rgb * (1. - h.a);
	}
	if (snow.z > 0.) {
		float sun = max(dot(n, TO_SUN), 0.);
		vec3 mist = vec3(.76, .80, .87) + vec3(.20, .13, .04) * pow(sun, 5.), air = mix(mist, vec3(.52, .64, .82), smoothstep(.16, .95, n.y)) + vec3(.22, .16, .08) * pow(sun, 24.);
		vec4 h = land(cold_valley, at);
		c = mix(c, mix(h.rgb + air * (1. - h.a), mist, .75 * exp(-abs(n.y + .02) * 6.)), snow.z);
	}
	ALBEDO = (c);
}
