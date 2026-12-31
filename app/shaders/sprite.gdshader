// A soft round spot that always looks at the camera: dust, and the glow behind the bone.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "common.gdshaderinc"
uniform vec3 color;
uniform vec4 stops; // where the two middle steps are, and how much there is at each. It starts with `core` and ends with nothing
uniform float core;
uniform float opacity = 1.;
uniform float turn = 0.;
varying float vDepth;
void vertex() {
	vec4 mv = MODELVIEW_MATRIX[3];
	vec2 p = VERTEX.xy * vec2(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz));
	mv.xy += vec2(cos(turn) * p.x - sin(turn) * p.y, sin(turn) * p.x + cos(turn) * p.y);
	vDepth = -mv.z; POSITION = PROJECTION_MATRIX * mv;
}
void fragment() {
	float r = length(UV * 2. - 1.), a = r < stops.x ? mix(core, stops.z, r / stops.x) : r < stops.y ? mix(stops.z, stops.w, (r - stops.x) / (stops.y - stops.x)) : max(0., stops.w * (1. - r) / (1. - stops.y));
	ALBEDO = (misty(screen(color), vDepth)); ALPHA = a * opacity;
}
