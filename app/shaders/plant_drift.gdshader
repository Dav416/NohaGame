// Leaves. Their light is worked out once per corner, already with the final colours, and every pixel only blends the result.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#define DRIFT
#include "plant.gdshaderinc"
