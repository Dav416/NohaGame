// The dark where an obstacle meets the ground, soft at its edges.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never;
#include "common.gdshaderinc"
uniform float dark = .72;
void fragment() {
	vec2 k = 1. - smoothstep(vec2(.55, .15), vec2(1.), abs(UV * 2. - 1.));
	ALBEDO = (vec3(.035, .02, .015)); ALPHA = dark * k.x * k.y;
}
