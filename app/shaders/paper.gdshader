// One colour, with neither light nor shade: globes of the lamps, pieces of the flag and bits of paper.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform vec3 color = vec3(1.);
uniform bool dyed = false; // each copy has its own
varying vec3 vColor;
varying float vDepth;
void vertex() { vColor = dyed ? INSTANCE_CUSTOM.rgb : color; vDepth = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.)).z; }
void fragment() { ALBEDO = (misty(screen(vColor), vDepth)); }
