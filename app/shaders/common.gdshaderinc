// What every shader of the game shares. What they write reaches the screen as it is: with no environment, Godot 4.8 converts nothing in this renderer. Each one works out its final colour, as in prototipo/src/quick.js, park.js and materials.js: Godot adds no light, fog nor tone of its own.
// Coordinates are those of the prototype, where v grows upwards: up() turns them for the pictures, whose first row is the top one here.

// Only two landscapes are ever in sight: the one before the nearest border, and the one after it. See Landscapes and World._weather().
global uniform vec4 border; // the metre where it is, how much of the light belongs to the one after, and whether there is snow before and after
global uniform vec4 cast; // which trees give their shade before and after: 1 for the pines of the snow, 0 for those of autumn; and whether there are none
global uniform vec2 fresh; // whether it is spring before and after
global uniform vec3 sun_light; // the light in this very moment
global uniform vec3 bounce_light;
global uniform vec3 ground_light;
global uniform vec3 sky_light;
global uniform vec3 dim; // what is left of the lights that are painted or always on: 1 by day
global uniform float lamps; // how much the lamps of the path light
global uniform float seconds;
global uniform vec4 fog_air; // colour and thickness
global uniform float moving; // 1 while what moves casts shadows
global uniform vec3 shadow_at; // see World.shadows()
global uniform vec4 shadow_box; // left, bottom, width and height
global uniform vec2 shadow_texel;
global uniform float safe; // how much the gnome glows

const vec3 TO_SUN = vec3(-0.4215839, 0.4015085, -0.8130547);
const vec3 TO_BOUNCE = vec3(0.2544567, 0.2544567, 0.9330078);
const vec3 SUN_RIGHT = vec3(-0.8877545, 0.0, 0.4603172); // the axes of the sun as a camera
const vec3 SUN_UP = vec3(0.1848212, 0.9158553, 0.3564410);
const vec2 FALL = vec2(1.05, 2.025); // follows the sun from a point down to the height of the path
const float WIDE = 32.0;
const float LOOP = 160.0;
const float RPI = 0.3183098861837907;

// How much a point of the ground belongs to the landscape after the border, which is not a straight line.
float beyond(vec2 p) {
	float m = -p.y + 2.6 * sin(p.x * .8 + 1.) + 1.4 * sin(p.x * 2.3 + p.y * .9);
	return smoothstep(border.x - 6., border.x + 6., m);
}
float snowAt(vec2 p) { return mix(border.z, border.w, beyond(p)); }
vec4 season(vec4 t, vec2 p) {
	vec2 c = mix(cast.xz, cast.yw, beyond(p));
	return mix(t, vec4(1., mix(t.a, 1., c.y), t.b, 1.), max(c.x, c.y));
}
vec2 parkAt(vec2 g) { return vec2(g.x / WIDE + .5, -g.y / LOOP); }
float skyLeft(sampler2D park, vec2 g) {
	vec4 t = season(textureLod(park, parkAt(g), 5.), g);
	return mix(.45 + .55 * t.g * mix(t.b, 1., .4), 1., smoothstep(11., 16., abs(g.x)));
}

vec3 sunlight(vec3 n) { return sun_light * max(dot(n, TO_SUN), 0.); }
vec3 bounce(vec3 n) { return bounce_light * max(dot(n, TO_BOUNCE), 0.); }
vec3 hemisphere(vec3 n) { return mix(ground_light, sky_light, n.y * .5 + .5) * 1.25; }
vec3 skylight(vec3 n) { return bounce(n) + hemisphere(n); }

// Pools of warm light under the lamps, which stand every 20 m on each side, one side halfway between those of the other. See World._roadside().
vec3 lamplight(vec2 p) {
	if (lamps <= 0.) return vec3(0.);
	vec2 near = mod(vec2(p.y + 10., p.y), 20.) - 10., d = vec2(p.x - 3.05, p.x + 3.05);
	vec2 far = d * d + near * near;
	return vec3(1.15, .66, .27) * lamps * dot(1. / (1. + far * .13 + far * far * .010), vec2(1.));
}

vec2 up(vec2 u) { return vec2(u.x, 1. - u.y); }
vec3 to_linear(vec3 c) { return mix(pow(c * .9478672986 + .0521327014, vec3(2.4)), c * .0773993808, vec3(lessThanEqual(c, vec3(.04045)))); }
vec3 to_screen(vec3 c) { return mix(pow(c, vec3(.41666)) * 1.055 - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308)))); }
vec3 aces(vec3 color) {
	const mat3 INTO = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
	const mat3 BACK = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
	vec3 v = INTO * (color / 0.6);
	return clamp(BACK * ((v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)), 0., 1.);
}
vec3 screen(vec3 c) { return to_screen(aces(c)); }
vec3 misty(vec3 c, float depth) { return mix(c, to_screen(fog_air.rgb), 1. - exp(-fog_air.a * fog_air.a * depth * depth)); }

// The map of what moves: see depth.gdshader. x, y: place in it; z: how far from the sun, from 0 to 1.
vec3 shadowed(vec3 p) {
	vec3 d = p - shadow_at;
	return vec3((vec2(dot(d, SUN_RIGHT), dot(d, SUN_UP)) - shadow_box.xy) / shadow_box.zw, (34. - dot(d, TO_SUN) - 1.) / 69.);
}
float at_shadow(sampler2D m, vec3 at, vec2 more) {
	vec2 t = texture(m, vec2(at.x + more.x, 1. - at.y - more.y)).rg;
	return step(at.z, (t.r * 255. * 256. + t.g * 255.) / 65535.);
}
// Takes from the light `lit` what moving things cover. quick: harder edges, with one reading instead of up to thirteen.
float live_shade(sampler2D m, vec3 at, float lit, bool quick) {
	at.z -= .0004;
	if (moving < .5 || lit < .004 || at.x < 0. || at.x > 1. || at.y < 0. || at.y > 1. || at.z > 1.) return lit; // under a tree there is no light left to take away
	vec2 edge = min(at.xy, 1. - at.xy);
	float gone = 1. - smoothstep(0., .1, min(edge.x, edge.y)); // towards the end of the map they fade, so that none comes out of nowhere
	if (quick) return lit * max(at_shadow(m, at, vec2(0.)), gone);
	vec2 r = 3. * shadow_texel, h = r * .5;
	float s = at_shadow(m, at, -r) + at_shadow(m, at, vec2(r.x, -r.y)) + at_shadow(m, at, vec2(-r.x, r.y)) + at_shadow(m, at, r) + at_shadow(m, at, vec2(0.));
	if (s > 4.5) return lit;
	if (s < .5) return lit * gone; // all agree: only the edge of a shadow needs the rest
	return lit * max(gone, (s + at_shadow(m, at, vec2(0., -r.y)) + at_shadow(m, at, vec2(-r.x, 0.)) + at_shadow(m, at, vec2(r.x, 0.)) + at_shadow(m, at, vec2(0., r.y))
		+ at_shadow(m, at, -h) + at_shadow(m, at, vec2(h.x, -h.y)) + at_shadow(m, at, vec2(-h.x, h.y)) + at_shadow(m, at, h)) / 13.);
}

// Snow on the path: whole at the edges, and trodden towards the middle, where it only stays between the stones. c: colour of the stones.
float trodden(vec2 at, vec3 c) {
	float l = dot(c, vec3(.33));
	return snowAt(at) * clamp(smoothstep(1.5, 2.45, abs(at.x) + .22 * sin(at.y * 1.3) + .16 * sin(at.y * 3.1 + at.x * 2.)) + .03 + .62 * (1. - smoothstep(.08, .24, l)), 0., 1.);
}
vec3 snowy(vec3 c, float much) { return mix(c * mix(vec3(1.), vec3(.50, .58, .72), min(much * 30., 1.)), vec3(.80, .85, .94), much); }
