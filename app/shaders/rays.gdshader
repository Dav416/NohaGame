// Rays of sun through the mist, between the trees. They stay where they are and appear and fade with the distance, so they can be used again ahead.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never, blend_add;
#include "common.gdshaderinc"
uniform vec4 piece; // metres where the snow in sight starts and ends, and how much of its light there is
varying vec2 vAt;
varying float vLeft;
void vertex() {
	const vec3 UPWARDS = vec3(-.50, .82, -.28); // steeper than the sun, or they would be seen from their end
	vec4 at = INSTANCE_CUSTOM;
	vec3 cam = CAMERA_POSITION_WORLD;
	float z = cam.z - 3. - mod(cam.z - 3. - at.y, 72.), far = cam.z - z;
	vec3 foot = vec3(at.x, -.2, z), p = foot + UPWARDS * (UV.y * 13.);
	p += normalize(cross(UPWARDS, cam - foot - UPWARDS * 4.)) * VERTEX.x * at.z * (1. + .5 * UV.y);
	float inside = step(piece.x, -z) * step(-z, piece.y);
	vLeft = piece.z * inside * smoothstep(5., 16., far) * (1. - smoothstep(42., 66., far)) * (.20 + .05 * sin(seconds * .5 + at.w * 6.)); vAt = vec2(VERTEX.x * 2., UV.y);
	POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.);
}
void fragment() {
	float k = 1. - vAt.x * vAt.x;
	ALBEDO = (vec3(1., .88, .68) * (vLeft * k * k * smoothstep(0., .12, vAt.y) * (1. - smoothstep(.45, 1., vAt.y)))); ALPHA = 1.;
}
