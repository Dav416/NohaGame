// Snow in the air. The card moves every flake by itself: they live in a box that travels with the camera.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "common.gdshaderinc"
uniform vec4 piece; // metres where the snow in sight starts and ends, and how much of its light there is
varying vec2 vAt;
varying float vLeft;
void vertex() {
	const vec3 BOX = vec3(16., 7., 30.);
	vec4 at = INSTANCE_CUSTOM;
	vec3 p = at.xyz * BOX + vec3(sin(seconds * (.6 + at.w) + at.x * 40.) * .7 + seconds * .5, -seconds * (.8 + .7 * at.w), 0.);
	vec3 from = CAMERA_POSITION_WORLD - vec3(8., 3.5, 29.); p = from + mod(p - from, BOX);
	vec4 e = VIEW_MATRIX * vec4(p, 1.);
	vLeft = piece.z * (1. - smoothstep(-2.5, -.8, e.z)) * smoothstep(-29., -18., e.z) * .85; vAt = VERTEX.xy * 2.;
	e.xy += VERTEX.xy * (.035 + .045 * at.w); POSITION = PROJECTION_MATRIX * e;
}
void fragment() { ALBEDO = (vec3(.96, .98, 1.)); ALPHA = vLeft * (1. - smoothstep(.3, 1., length(vAt))); }
