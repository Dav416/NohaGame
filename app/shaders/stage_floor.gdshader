// The picture of the scenery behind the characters: sharper in the middle, with streaks at the borders at speed and darker corners.
// While that picture is kept (see Stage.keep), the path takes from it the sunlight that moving things cover.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_back;
#include "common.gdshaderinc"
#include "far.gdshaderinc"
#include "stage.gdshaderinc"
uniform bool kept = false;
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D shadows : filter_nearest, repeat_disable;
varying vec2 vPark;
varying vec3 vShadow;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vPark = at.xz + FALL * at.y;
	vShadow = shadowed(at + vec3(0., .03, 0.));
}
void fragment() {
	vec3 c = developed(vec2(SCREEN_UV.x, 1. - SCREEN_UV.y));
	if (kept) {
		vec3 t = season(textureLod(park, parkAt(vPark), 0.), vPark).rgb, n = vec3(0., 1., 0.);
		float lit = t.r * t.g * t.b, left = live_shade(shadows, vShadow, lit, false);
		vec3 rest = skylight(n), direct = sunlight(n);
		if (left < lit) c *= pow((rest + direct * left) / (rest + direct * lit), vec3(.5)); // about what the curve of the screen leaves of it
	}
	ALBEDO = c;
}
