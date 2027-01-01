// The two lit materials of three.js, MeshStandardMaterial and (MATTE) MeshLambertMaterial, with what prototipo/src/materials.js adds to them.
// Which parts there are is decided by the names that Materials defines before including this.
uniform vec3 color = vec3(1.);
#ifndef MATTE
uniform float rough = .8;
uniform float reflect_much = .5;
#ifdef MIRROR
uniform sampler2D mirror : filter_linear, repeat_disable; // the sky as every roughness reflects it
#endif
#endif
#ifdef MAP
uniform sampler2D map : filter_linear_mipmap_anisotropic, repeat_enable;
#endif
#ifdef RELIEF
uniform sampler2D relief : filter_linear_mipmap, repeat_enable;
uniform float relief_much = 1.;
#endif
#ifdef ROUGHS
uniform sampler2D roughs : filter_linear_mipmap, repeat_enable;
#endif
#ifdef UNDER
uniform sampler2D park : filter_linear_mipmap_anisotropic, repeat_enable;
#endif
#ifdef LIVE
uniform sampler2D shadows : filter_nearest, repeat_disable;
#endif
varying vec3 vP;
varying vec3 vNormal;
varying vec4 vAt; // place and how far
varying vec2 vUv;
varying vec2 vPark;
varying vec3 vShadow;
#ifdef COLORS
varying vec3 vColor;
#endif
#ifdef LIES
varying vec2 vWhite;
#endif

void vertex() {
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	mat3 m = mat3(MODEL_MATRIX);
	vNormal = normalize(m * (NORMAL / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
	vAt = vec4(at, -(VIEW_MATRIX * vec4(at, 1.)).z); vUv = UV; vPark = at.xz + FALL * at.y; vShadow = shadowed(at + vNormal * .03);
#ifdef REST
	vP = CUSTOM0.xyz;
#else
	vP = VERTEX;
#endif
#ifdef COLORS
	vColor = CUSTOM1.rgb;
#endif
#ifdef LIES
	// Snow lies on what looks up. x: how much; y: whether it snows there, where everything is damp and darker, to stand out from the white
	vWhite = snowAt(at.xz) * vec2(smoothstep(.35, .85, NORMAL.y), 1.);
#ifdef LIES_ALL
	vWhite.x = mix(vWhite.x, vWhite.y, .55);
#endif
#endif
}

vec3 bmp(vec3 N, vec3 px, vec3 py, float hx, float hy) {
	vec3 a = cross(py, N), b = cross(N, px);
	float det = dot(px, a);
	return normalize(abs(det) * N - sign(det) * (hx * a + hy * b));
}

#ifndef MATTE
vec3 shine(vec3 l, vec3 v, vec3 n, float r) {
	float alpha = r * r, a2 = alpha * alpha;
	vec3 h = normalize(l + v);
	float nl = clamp(dot(n, l), 0., 1.), nv = clamp(dot(n, v), 0., 1.), nh = clamp(dot(n, h), 0., 1.), vh = clamp(dot(v, h), 0., 1.);
	float fresnel = exp2((-5.55473 * vh - 6.98316) * vh), under = nh * nh * (a2 - 1.) + 1.;
	float V = .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), 1e-6);
	return vec3((.04 * (1. - fresnel) + fresnel) * V * RPI * a2 / (under * under));
}
#ifdef MIRROR
vec3 one_mirror(vec3 d, float mip) {
	vec3 a = abs(d);
	float face = a.x > a.z ? (a.x > a.y ? (d.x > 0. ? 0. : 3.) : (d.y > 0. ? 1. : 4.)) : (a.z > a.y ? (d.z > 0. ? 2. : 5.) : (d.y > 0. ? 1. : 4.));
	vec2 u = face == 0. ? vec2(d.z, d.y) / a.x : face == 1. ? vec2(-d.x, -d.z) / a.y : face == 2. ? vec2(-d.x, d.y) / a.z : face == 3. ? vec2(-d.z, d.y) / a.x : face == 4. ? vec2(-d.x, d.z) / a.y : vec2(d.x, d.y) / a.z;
	float more = max(4. - mip, 0.), size = exp2(max(mip, 4.));
	u = .5 * (u + 1.) * (size - 2.) + 1.;
	if (face > 2.) { u.y += size; face -= 3.; }
	u.x += face * size + more * 48.; u.y += 4. * (512. - size);
	return textureLod(mirror, u / vec2(1536., 2048.), 0.).rgb;
}
vec3 mirrored(vec3 d, float r) {
	float mip = r >= .8 ? (1. - r) / .2 - 2. : r >= .4 ? (.8 - r) * 3. / .4 - 1. : r >= .305 ? (.4 - r) / .095 + 2. : r >= .21 ? (.305 - r) / .095 + 3. : -2. * log2(1.16 * r);
	mip = clamp(mip, -2., 9.);
	return mix(one_mirror(d, floor(mip)), one_mirror(d, floor(mip) + 1.), fract(mip));
}
#endif
#endif

void fragment() {
	vec3 eye = normalize(CAMERA_POSITION_WORLD - vAt.xyz), n = normalize(vNormal), dc = color, px = dFdx(vAt.xyz), py = dFdy(vAt.xyz);
#ifdef DOUBLE
	if (!FRONT_FACING) n = -n;
#endif
#ifdef MAP
	dc *= to_linear(texture(map, up(vUv)).rgb);
#endif
#ifdef COLORS
	dc *= vColor;
#endif
	float H = 0., RG = 1.;
#ifdef PATTERN
	pattern(vP, length(fwidth(vP)), dc, H, RG);
#endif
#ifdef LIES
	dc = mix(dc * (1. - vWhite.y * .74), vec3(.80, .85, .94), vWhite.x);
#endif
#ifdef LIES_PATH
	dc = snowy(dc, trodden(vPark, dc));
#endif
#ifndef MATTE
	float r = rough;
#ifdef ROUGHS
	r *= texture(roughs, up(vUv)).g;
#endif
	r = clamp(r * RG, .05, 1.);
	vec3 turned = (VIEW_MATRIX * vec4(n, 0.)).xyz, bend = max(abs(dFdx(turned)), abs(dFdy(turned)));
	r = min(max(r, .0525) + max(max(bend.x, bend.y), bend.z), 1.);
#endif
#ifdef RELIEF
	{
		float way = dot(cross(px, py), eye) < 0. ? -1. : 1.; // as if the picture were drawn upwards, whichever way the card does it
		vec2 s0 = dFdx(vUv), s1 = dFdy(vUv) * way;
		vec3 q1 = cross(py * way, n), q0 = cross(n, px), T = q1 * s0.x + q0 * s1.x, B = q1 * s0.y + q0 * s1.y;
		float det = max(dot(T, T), dot(B, B)), k = det == 0. ? 0. : inversesqrt(det);
#ifdef DOUBLE
		if (!FRONT_FACING) k = -k;
#endif
		vec3 t = texture(relief, up(vUv)).xyz * 2. - 1.;
		n = normalize(T * (k * t.x * relief_much) + B * (k * t.y * relief_much) + n * t.z);
	}
#endif
#ifdef BUMP
	n = bmp(n, px, py, dFdx(H), dFdy(H));
#endif

	float lit = 1., open = 1.;
#ifdef UNDER
	{
		vec4 t = season(texture(park, parkAt(vPark)), vPark);
		lit = mix(UNDER, 1., smoothstep(14., 16., abs(vPark.x)));
	}
#endif
#ifdef LIVE
	lit = live_shade(shadows, vShadow, lit, LIVE);
#endif
#ifdef SKY_COVERED
	open = skyLeft(park, vPark);
#endif
	vec3 sun = sunlight(n) * lit, back = bounce(n), sky = hemisphere(n) * open, c = dc * (sun + back + sky) * RPI + dc * lamplight(vAt.xz);
	float ahead = clamp(dot(n, eye), 0., 1.);
#ifndef MATTE
	{
		vec3 direct = sun * shine(TO_SUN, eye, n, r) + back * shine(TO_BOUNCE, eye, n, r);
#ifdef GLEAM
		direct = min(direct, GLEAM);
#endif
#ifdef METAL
		c = min(direct * 25., vec3(2.5)) * dc; // no colour of its own but that of what it mirrors
#else
		c += direct;
#endif
#ifdef MIRROR
		vec3 around = mirrored(n, 1.) * reflect_much * dim, seen = mirrored(normalize(mix(reflect(-eye, n), n, r * r)), r) * reflect_much * dim;
		vec4 k = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
		float a004 = min(k.x * k.x, exp2(-9.28 * ahead)) * k.x + k.y;
		vec2 fab = vec2(-1.04, 1.04) * a004 + k.zw;
		float single = .04 * fab.x + fab.y, Ems = 1. - (fab.x + fab.y), Favg = .04 + .96 * .047619, multi = single * Favg / (1. - Ems * Favg) * Ems;
#ifdef METAL
		c += seen * (dc * fab.x + fab.y) + around * dc * .25;
#else
		c += seen * single + multi * around + dc * (1. - (single + multi)) * around;
#endif
#endif
	}
#endif
#ifdef EMISSIVE
	c += EMISSIVE;
#endif
#ifdef RIM
	c += vec3(1., .68, .38) * pow(1. - ahead, 3.) * dim * RIM * smoothstep(-.95, -.15, n.y) * (.25 + .75 * max(dot(n, TO_SUN), 0.));
#endif
#ifdef FILL
	c += dc * dim * FILL;
#endif
#ifdef THROUGH
	c += dc * vec3(1.25, 1., .45) * dim * THROUGH * (.25 + pow(max(dot(eye, -TO_SUN), 0.), 3.)) * .8;
#endif
#ifdef LIFT
	c += (dc * vec3(1., .93, .80) * (.35 + .65 * ahead) + vec3(.10, .065, .03) * ((1. - ahead) * (1. - ahead))) * dim * LIFT;
#endif
#ifdef SAFE
	c += (c * 1.5 + vec3(.42, .24, .07)) * safe;
#endif
	ALBEDO = (misty(screen(c), vAt.w));
}
