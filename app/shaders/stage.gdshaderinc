uniform sampler2D map : filter_linear, repeat_disable;
uniform vec2 texel;
uniform float blur = 0.;
uniform float aspect = 1.;
uniform bool crisp = true; // sharpened
uniform int style = 0; // 0 normal; 1 light; 2 rich, with the light of the sun spilling over
uniform vec3 sun; // where it is on the screen, and how much we face it
uniform sampler2D glow3 : filter_linear, repeat_disable; // smaller copies of the picture, already blurred
uniform sampler2D glow4 : filter_linear, repeat_disable;
uniform sampler2D glow5 : filter_linear, repeat_disable;
uniform sampler2D beams : filter_linear, repeat_disable;
vec3 seen(vec2 u) { return textureLod(map, up(u), 0.).rgb; }
vec3 developed(vec2 u) {
	vec3 c = seen(u);
	vec2 d = u - vec2(.5, .56), e = d * vec2(min(aspect, 1.4), 1.);
	float r = dot(e, e), edge = smoothstep(.16, .70, r);
	vec2 s = d * blur * edge;
	float k = smoothstep(0., .25, edge * step(.0001, blur));
	vec3 raw = c;
	if (crisp && k < 1.) {
		vec3 around = (seen(u + vec2(texel.x, 0.)) + seen(u - vec2(texel.x, 0.)) + seen(u + vec2(0., texel.y)) + seen(u - vec2(0., texel.y))) * .25;
		c = clamp(c + (c - around) * .45, min(c, around) * .86, max(c, around) * 1.12);
	}
	if (k > 0.) c = mix(c, (raw + seen(u - s * .34) + seen(u - s * .67) + seen(u - s)) * .25, k);
	if (style == 2) {
		vec3 glow = (textureLod(glow3, up(u), 0.).rgb + textureLod(glow4, up(u), 0.).rgb + textureLod(glow5, up(u), 0.).rgb) / 3.;
		c += max(glow - .62, 0.) * vec3(.34, .27, .18);
		if (sun.z > 0.) {
			vec2 to = (sun.xy - u) / 14., at = u;
			float beam = 0., left = 1.;
			for (int i = 0; i < 14; i++) { at += to; beam += smoothstep(.70, .98, dot(textureLod(beams, up(clamp(at, .002, .998)), 0.).rgb, vec3(.3, .5, .2))) * left; left *= .93; }
			c += (1. - c) * vec3(1., .72, .40) * beam * .062 * sun.z * exp(-length((u - sun.xy) * vec2(aspect, 1.)) * 1.1);
		}
	}
	return c * (1. - .30 * smoothstep(.12, .75, r));
}
