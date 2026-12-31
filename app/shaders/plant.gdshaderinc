#include "common.gdshaderinc"
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_disable;
#ifdef DRIFT
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float reach = 68.; // metres where the first of each leaf is seen: it grows as it comes closer
#endif
varying vec3 vFront;
varying vec3 vBack;
varying vec3 vAtDepth;
const float REF = .36; // the middle tone of the leaf picture: colours are exact there, and very close elsewhere
void vertex() {
	vec2 place = MODEL_MATRIX[3].xz;
	float bloom = mix(fresh.x, fresh.y, beyond(place));
#ifdef DRIFT
	float chance = fract(INSTANCE_CUSTOM.r * 57.3 + INSTANCE_CUSTOM.g * 91.7); // in spring they are petals: smaller, and not as many
	vec3 at = (MODEL_MATRIX * vec4(VERTEX * mix(1., .55 * step(chance, .6), bloom) * (1. - smoothstep(reach * .55, reach, CAMERA_POSITION_WORLD.z - place.y)), 1.)).xyz;
#else
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
#endif
	mat3 m = mat3(MODEL_MATRIX);
	vec3 n = normalize(m * (NORMAL / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
	float back = pow(max(dot(normalize(CAMERA_POSITION_WORLD - at), -TO_SUN), 0.), 3.), lit = 1., open = 1.;
#ifdef DRIFT
	vec3 color = mix(INSTANCE_CUSTOM.rgb, chance < .25 ? vec3(1.9, 1.8, 1.7) : vec3(1.9, .95, 1.25), bloom), across = vec3(1.25, 1., .45) * 1.12 * (.25 + back);
	vec2 g = at.xz + FALL * at.y;
	vec4 t = season(textureLod(park, parkAt(g), 1.), g);
	lit = mix(t.r * t.g * t.b, 1., smoothstep(14., 16., abs(g.x))); open = skyLeft(park, g);
#else
	float cold = snowAt(place);
	vec3 color = mix(mix(CUSTOM1.rgb, vec3(.34, .68, .14) * (.75 + .5 * fract(dot(floor(VERTEX * 5.), vec3(.37, .71, .53)))), bloom), mix(vec3(.16, .30, .22), vec3(2.1, 2.25, 2.5), smoothstep(-.1, .75, abs(n.y) + .35 * sin(VERTEX.x * 9. + VERTEX.y * 7. + VERTEX.z * 8.))), cold);
	vec3 across = vec3(1.25, 1., .45) * 1.52 * (.25 + back) * (1. - .85 * cold);
#endif
	vec3 tone = color * REF, shine = lamplight(at.xz);
	across *= dim;
	vFront = screen(tone * ((sunlight(n) * lit + skylight(n) * open) * RPI + across + shine)) / .6;
	vBack = screen(tone * ((sunlight(-n) * lit + skylight(-n) * open) * RPI + across + shine)) / .6;
	vec4 mv = VIEW_MATRIX * vec4(at, 1.);
	vAtDepth = vec3(UV, -mv.z); POSITION = PROJECTION_MATRIX * mv;
#ifdef DRIFT
	if (snowAt(place) + mix(cast.z, cast.w, beyond(place)) > .5) POSITION = vec4(2., 2., 2., 1.); // there are none where it snows, nor where there are no trees
#endif
}
void fragment() {
	vec4 t = texture(map, up(vAtDepth.xy));
	if (t.a < .5) discard;
	ALBEDO = (misty((FRONT_FACING ? vFront : vBack) * sqrt(to_linear(t.rgb)), vAtDepth.z));
}
