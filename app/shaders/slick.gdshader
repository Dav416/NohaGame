// Ice, and puddles of the thaw, flat on the path. Only the sky ahead is mirrored, as a colour: the sun is ahead too, and gives the gleam that tells where it is.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled;
#include "common.gdshaderinc"
uniform vec2 size = vec2(1.6, 4.); // metres
uniform float ice = 0.;
uniform float which = 0.; // a number of its own, so that no two are alike
uniform vec3 heaven = vec3(.45, .68, 1.);
uniform sampler2D grains : filter_linear, repeat_enable, hint_default_black; // chance, one number for each whole place: see Materials.grains. Working it out here, a dozen times for each pixel, was what cost most on a phone
varying vec3 vAt;
varying float vDepth;
float grain(vec2 p) {
	vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return textureLod(grains, (i + f + .5) / 128., 0.).r;
}
vec2 chance(vec2 cell) { return textureLod(grains, (cell + .5) / 128., 0.).gb; }
void vertex() {
	vAt = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	vDepth = -(VIEW_MATRIX * vec4(vAt, 1.)).z;
}
void fragment() {
	vec2 p = (UV - .5) * size, own = p + which * 7.3;
	float edge, wet = 0.;
	if (ice < .5) {
		// A puddle: water that found the low part of the path, from side to side, with a winding shore and some drops on their own
		float shore = size.y * .5 - abs(p.y) - 1.25 * grain(vec2(own.x * .75, sign(p.y) * 3. + which)) - .42 * grain(vec2(own.x * 2.1, sign(p.y) * 5. + which)) - .10 * grain(own * 6.);
		float side = size.x * .5 - abs(p.x) - .30 * grain(vec2(own.y * .9, sign(p.x) * 4.)) + .06;
		edge = min(shore, side);
		vec2 c = floor(own * 1.5), r = chance(c);
		edge = max(edge, min(min(.05 + .17 * r.x - distance(fract(own * 1.5), .3 + .4 * r) / 1.5, side), size.y * .5 - abs(p.y) - .05));
		wet = smoothstep(-.16, .02, edge);
	} else {
	// Its edge: a rectangle with round corners that a slow noise eats
	vec2 q = abs(p) - size * .5 + .62;
	edge = -(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .62) - .26 * grain(own * vec2(1.3, .8)) - .06 * grain(own * 4.);
	}
	float inside = smoothstep(0., mix(.035, .10, ice), edge);
	if (max(inside, wet) < .01) discard;
	vec3 look = normalize(vAt - CAMERA_POSITION_WORLD);
	float near = 1. - smoothstep(12., 34., vDepth);
	float a = grain(own * 3.1 + seconds * .22 * (1. - ice)), b = grain(own.yx * 3.7 - seconds * .27 * (1. - ice) + 9.);
	vec3 n = normalize(vec3((a - .5) * mix(.10, .07, ice) * near, 1., (b - .5) * mix(.16, .10, ice) * near));
	float down = smoothstep(.28, .62, -look.y); // seen from above, as he jumps it, water lets the tiles through: with half of the screen of one colour nothing would go by, and the run would seem to stop
	float mirror = .06 + .94 * pow(1. - clamp(-dot(look, n), 0., 1.), mix(5., 4.2, ice));
	vec3 back = reflect(look, n);
	vec3 sky = mix(heaven, vec3(1.), .55 * pow(1. - clamp(back.y, 0., 1.), 5.)) * mix(.80, 1., ice);
	if (ice < .5) { // trees and mountains upside down along the far side, and the sky towards the player
		float far = .5 - p.y / size.y; // from 0, away from him, to 1
		float tops = .10 + .24 * grain(vec2(vAt.x * 1.3 + which, 2.)) + .10 * abs(fract(vAt.x * 1.1 + which) - .5) + n.z * .55 + .05 * smoothstep(1., 2.4, abs(vAt.x));
		sky = mix(vec3(.60, .73, .88), vec3(.13, .31, .64), smoothstep(.15, .95, far + n.x * 1.2));
		sky = mix(vec3(.040, .085, .055), sky, smoothstep(tops - .03, tops + .03, far));
		mirror = clamp(mirror * 1.6 + .42, 0., .90) * (1. - .45 * down);
	}
	float gleam = pow(max(dot(back, normalize(TO_SUN * vec3(1., .72, 1.))), 0.), mix(90., 46., ice));
	vec3 color; float thick;
	if (ice > .5) {
		// Long cracks: the borders between the cells of a few points, bent a little
		vec2 c = own * .85 + .22 * vec2(a, b), cell = floor(c); float first = 9., second = 9.;
		for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
			vec2 k = cell + vec2(float(i), float(j)); vec2 at = k + .15 + .7 * chance(k);
			float d = distance(c, at); if (d < first) { second = first; first = d; } else second = min(second, d);
		}
		float gap = second - first, crack = ((1. - smoothstep(.0, .028, gap)) * .8 + (1. - smoothstep(.0, .16, gap)) * .16) * near;
		float cloud = grain(own * 1.1 + 20.) * .6 + grain(own * 2.9) * .4;
		color = mix(vec3(.018, .095, .195), vec3(.10, .29, .44), cloud) + vec3(.50, .60, .66) * crack;
		color = mix(color, vec3(.92, .97, 1.), 1. - smoothstep(.0, .16, edge)); // frost at its edge
		thick = .90 * (1. - .30 * down);
	} else {
		color = mix(vec3(.10, .055, .035), vec3(.016, .020, .022), smoothstep(0., .30, edge)); // the wet stones, darker towards the middle
		thick = mix(.62, .86, smoothstep(0., .30, edge)) * (1. - .62 * down);
	}
	color = mix(color, sky, clamp(mirror, 0., 1.) * mix(.80, .38, ice)) * dim + vec3(1., .86, .62) * gleam * mix(2.2, 1.5, ice) * dim;
	color = mix(vec3(.030, .016, .010) * dim, color, inside);
	ALBEDO = misty(screen(color + lamplight(vAt.xz) * .12), vDepth);
	ALPHA = max(inside * min(1., thick + mirror * .5 + gleam), wet * .55);
}
