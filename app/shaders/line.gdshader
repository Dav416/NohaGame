// The line around the bone: a bigger one, seen from inside.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_front;
#include "common.gdshaderinc"
uniform vec3 color = vec3(1.);
uniform float behind = 0.; // how much further it pretends to be, so that it stays behind what it surrounds
uniform bool dyed = false; // each copy has its own
varying vec3 vColor;
varying float vDepth;
void vertex() { vColor = dyed ? INSTANCE_CUSTOM.rgb : color; vDepth = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.)).z; }
void fragment() { ALBEDO = (misty(screen(vColor), vDepth)); }
