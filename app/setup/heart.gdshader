// A heart of polished glass. Only setup/build_hearts.gd uses it: the game shows the pictures.
shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D balloon : filter_linear, repeat_disable; // how far it is blown up at each point, see build_hearts.gd
uniform float left = 1.; // 1 red, 0 empty: each half has its own
uniform float right = 1.;
uniform vec2 room = vec2(1.); // how many hearts fit in the picture, across and down
uniform float dark = .5; // shadow around it

// Two round lobes and two long arcs down to the tip. Keep it the same as in build_hearts.gd
float outline(vec2 p) {
	p.y = p.y * .93 - .005;
	p.x = sqrt(p.x * p.x + .0100 * smoothstep(.10, -.42, p.y)); // a blunt tip
	const vec2 LOBE = vec2(.245, .200), OUT = vec2(.8829, -.4695);
	const float R = .285, MORE = 1.18;
	vec2 q = p - LOBE;
	return OUT.x * q.y - OUT.y * q.x > 0. ? length(q) - R : length(q + OUT * MORE) - R - MORE;
}
float lamp(vec2 p, vec2 at, vec2 size, float round_, float soft) {
	vec2 d = abs(p - at) - size + round_;
	return 1. - smoothstep(-soft, soft, length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round_);
}
vec3 studio(vec2 p) { // lamps around it, as they are seen in a ball
	float top = lamp(p, vec2(0., .64), vec2(.80, .22), .20, .02) * mix(.16, .86, smoothstep(.44, .88, p.y));
	float window = lamp(p, vec2(.72, .08), vec2(.13, .30), .05, .015) * mix(.45, 1., smoothstep(-.2, .3, p.y));
	float edge = lamp(p, vec2(-.84, -.02), vec2(.05, .40), .05, .04) * .5;
	float low = lamp(p, vec2(.16, -.62), vec2(.50, .13), .12, .03) * .22;
	return vec3(1., .96, .95) * (top + window * .9 + edge + low);
}
float blown(vec2 p) { return texture(balloon, vec2(p.x, -p.y) / 1.2 + .5).r; }
void fragment() {
	vec2 at = (UV - .5) * room * 1.085;
	at.y = .046 - at.y;
	float d = outline(at), far = max(outline(at + vec2(0., .03)), 0.);
	vec4 c = vec4(0., 0., 0., dark * exp(-far * far * 28.));
	if (d < 0.) {
		vec2 e = vec2(.006, 0.);
		float u = max(blown(at), 0.);
		vec2 slope = vec2(blown(at + e.xy) - blown(at - e.xy), blown(at + e.yx) - blown(at - e.yx)) / (2. * e.x);
		vec3 n = vec3(-slope * 1.05, sqrt(u) + .004);
		vec2 out_ = normalize(vec2(outline(at + e.xy) - outline(at - e.xy), outline(at + e.yx) - outline(at - e.yx)));
		n = normalize(mix(normalize(vec3(out_, .12)), normalize(n), smoothstep(0., .035, -d))); // the grid is too coarse for the very edge
		float facing = clamp(n.z, 0., 1.), rim = pow(1. - facing, 4.), high = smoothstep(-.5, .5, at.y);
		float full = at.x < 0. ? left : right;
		vec3 red = mix(vec3(.46, .0, .015), vec3(.98, .03, .045), high * .75 + .25 * clamp(dot(n, normalize(vec3(.5, .6, .6))), 0., 1.));
		red += vec3(.42, .10, .08) * exp(-9. * dot(at - vec2(.02, .14), at - vec2(.02, .14))); // light inside the glass
		red = mix(red, vec3(.34, 0., .015), smoothstep(.35, .95, 1. - facing) * (1. - high));
		red = mix(red, vec3(.80, .10, .10), rim * .5);
		vec3 none = mix(vec3(.10, .07, .08), vec3(.27, .22, .23), high) + rim * .14;
		c = vec4(mix(none, red, full) + smoothstep(.0, .15, length(at - vec2(0., .37))) * studio(normalize(n + vec3(.05, .03, 0.)).xy * 1.02) * mix(.42, .88, full), mix(.82, 1., full));
	}
	COLOR = c;
}
