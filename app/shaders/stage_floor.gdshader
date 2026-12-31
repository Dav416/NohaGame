// The picture of the scenery behind the characters: sharper in the middle, with streaks at the borders at speed and darker corners.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_back;
#include "common.gdshaderinc"
#include "far.gdshaderinc"
#include "stage.gdshaderinc"
void fragment() { ALBEDO = (developed(vec2(SCREEN_UV.x, 1. - SCREEN_UV.y))); }
