// Obstacles wear a picture with their light already in it: the shade of the park dims them only a little, all at once.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
varying vec2 vUv;
varying vec3 vLight; // how lit, how snowy and how far
varying vec3 vNormal;
varying vec3 vShine;
void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vec2 g = MODEL_MATRIX[3].xz;
	vec4 t = season(textureLod(park, parkAt(g), 4.), g);
	vShine = lamplight(at.xz);
	vLight = vec3(mix(.80, 1.05, t.r * t.g), snowAt(g), -(VIEW_MATRIX * vec4(at, 1.)).z); vUv = UV; vNormal = at - CAMERA_POSITION_WORLD;
}
void fragment() {
	vec3 c = to_linear(texture(map, up(vUv)).rgb), face = cross(dFdx(vNormal), dFdy(vNormal));
	if (dot(face, vNormal) > 0.) face = -face; // the side that is seen, whichever way the card counts the lines
	c = mix(c * (1. - .76 * vLight.y), vec3(.74, .80, .90), vLight.y * smoothstep(.62, .88, face.y / max(length(face), 1e-9))); // damp and dark, with snow on top
	ALBEDO = (misty(screen(c * (vLight.x * dim + vShine)), vLight.z));
}
