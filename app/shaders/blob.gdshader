// The soft shade under Noha and the gnome.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never;
#include "common.gdshaderinc"
uniform float opacity = .55;
varying float vDepth;
void vertex() { vDepth = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.)).z; }
void fragment() {
	float r = length(UV * 2. - 1.);
	ALBEDO = (misty(vec3(0.), vDepth)); ALPHA = opacity * (r < .5 ? mix(.75, .35, r * 2.) : max(0., mix(.35, 0., r * 2. - 1.)));
}
