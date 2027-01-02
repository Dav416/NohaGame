// Draws the medals, the trophies and the kibble as pictures of the app. It needs `npm install` in prototipo, for sharp.
//   node app/tools/badges.mjs [folder that has node_modules/sharp] [names, to make only those]
import { createRequire } from 'node:module';
import path from 'node:path';

const here = import.meta.dirname, out = path.join(here, '..', 'assets', 'ui');
const sharp = createRequire(path.join(path.resolve(process.argv[2] ?? path.join(here, '..', '..', 'prototipo')), 'x.js'))('sharp');
const METALS = { bronze: ['#ffd9ae', '#d98a4a', '#8a4519', '#5e2b0d'], silver: ['#ffffff', '#c3cbd3', '#7d8791', '#4b535c'], gold: ['#fff3b8', '#ffc42e', '#d07f12', '#7d4506'], platinum: ['#c9fbff', '#3fa9b5', '#15626f', '#072f3b'] };
const ICE = ['#ffffff', '#d9ecf2', '#86aebd', '#31505f']; // the metal of the diamond
const RIBBONS = { free: ['#5fb05a', '#2f7436'], competitive: ['#ef5a36', '#a32414'] }, AMBER = ['#ffc46b', '#a8641c'];
const paw = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><path d="M0 3c-9 0-17 9-17 17 0 7 6 9 10 8 3-1 5-1 7-1s4 0 7 1c4 1 10-1 10-8C17 12 9 3 0 3z"/><ellipse cx="-19" cy="1" rx="6" ry="8.5" transform="rotate(-24 -19 1)"/><ellipse cx="19" cy="1" rx="6" ry="8.5" transform="rotate(24 19 1)"/><ellipse cx="-8" cy="-11" rx="6.4" ry="9.4" transform="rotate(-7 -8 -11)"/><ellipse cx="8" cy="-11" rx="6.4" ry="9.4" transform="rotate(7 8 -11)"/></g>`;
const shades = (m) => `<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".42" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>
<linearGradient id="n" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${m[0]}"/><stop offset=".5" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${m[2]}"/><stop offset=".25" stop-color="${m[0]}"/><stop offset=".5" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>`;
const svg = (body, box = '0 0 200 240') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;

// ---------- the shapes. m: the metal. o.fill: what goes inside, cut to the shape, and o.stem under the cup when it is not the same; o.edge, o.mark and o.light: its line, the paw and the light of the paw
const medal = (m, r, o = {}) => `<defs>${shades(m)}<clipPath id="in"><circle cx="100" cy="164" r="52"/></clipPath></defs>
<path d="M38 4h44l40 92-34 16z" fill="${r[1]}"/><path d="M162 4h-44L78 96l34 16z" fill="${r[0]}"/><path d="M151 4h-12L99 98l11 5z" fill="#fff6e6" opacity=".55"/>
<rect x="84" y="82" width="32" height="20" rx="8" fill="url(#c)" stroke="${m[3]}" stroke-width="4"/>
<circle cx="100" cy="164" r="68" fill="url(#m)" stroke="${m[3]}" stroke-width="5"/>${o.fill ? `<g clip-path="url(#in)">${o.fill}</g>` : ''}<circle cx="100" cy="164" r="52" fill="${o.fill ? 'none' : 'url(#n)'}" stroke="${o.edge ?? m[2]}" stroke-width="3"/>
${paw(101.5, 160.5, 1.5, o.light ?? m[0])}${paw(100, 158, 1.5, o.mark ?? m[3])}
<path d="M46 142a58 58 0 0 1 42-36" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/>`;
const CUP = 'M42 20h116c2 66-14 128-58 128S40 86 42 20z', STEM = 'M86 140h28l6 44H80z', HANDLES = 'M50 42H18c0 44 18 66 46 70M150 42h32c0 44-18 66-46 70', FOOT = 'M50 194h100l8 40H42z';
const trophy = (m, r, o = {}) => `<defs>${shades(m)}<clipPath id="cup"><path d="${CUP}"/></clipPath><clipPath id="stem"><path d="${STEM}"/></clipPath>${o.defs ?? ''}</defs>${o.behind ?? ''}
${o.wings ? '' : `<g fill="none" stroke-linecap="round"><path d="${HANDLES}" stroke="${m[3]}" stroke-width="20"/><path d="${HANDLES}" stroke="${m[1]}" stroke-width="11"/></g>`}
${[[STEM, 'stem', 60], [CUP, 'cup', 0]].map(([d, clip, down]) => `<path d="${d}" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>${o.fill ? `<g clip-path="url(#${clip})"><g transform="translate(0 ${down})">${clip === 'stem' && o.stem ? o.stem : o.fill}</g></g><path d="${d}" fill="none" stroke="${o.edge}" stroke-width="5"/>` : ''}`).join('')}
<rect x="34" y="8" width="132" height="22" rx="11" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
${paw(101.5, 82.5, 1.5, o.light ?? m[0])}${paw(100, 80, 1.5, o.mark ?? m[3])}
<path d="M62 44c0 34 6 56 16 72" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>
<rect x="62" y="178" width="76" height="16" rx="7" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
<path d="${FOOT}" fill="#5a3218" stroke="#2f170a" stroke-width="5" stroke-linejoin="round"/><rect x="72" y="205" width="56" height="17" rx="4" fill="${r[0]}" stroke="${r[1]}" stroke-width="3"/>${o.over ?? ''}`;

// ---------- what the rare ones are made of
const star = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-10C1-2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10z" fill="#fff"/>`;
const blur = (much) => `<filter id="blur"><feGaussianBlur stdDeviation="${much}"/></filter>`;
/** A glow that ends inside the picture. */
const glow = (a, b) => ({ defs: `<radialGradient id="glow"><stop offset=".35" stop-color="${a}" stop-opacity=".8"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`, behind: '<circle cx="100" cy="100" r="100" fill="url(#glow)"/>' });
/** A cut stone: a table in the middle and faces around it, each with its own light. */
function cut(c) {
  const o = [[38, 18], [72, 18], [100, 18], [128, 18], [162, 18], [160, 62], [148, 106], [122, 140], [100, 150], [78, 140], [52, 106], [40, 62]], i = [[70, 46], [100, 38], [130, 46], [138, 80], [122, 114], [100, 124], [78, 114], [62, 80]];
  const faces = [[o[0], o[1], i[0]], [o[1], o[2], i[1], i[0]], [o[2], o[3], i[2], i[1]], [o[3], o[4], i[2]], [o[4], o[5], i[3], i[2]], [o[5], o[6], i[3]], [o[6], o[7], i[4], i[3]], [o[7], o[8], i[5], i[4]], [o[8], o[9], i[6], i[5]], [o[9], o[10], i[7], i[6]], [o[10], o[11], i[7]], [o[11], o[0], i[0], i[7]]];
  const tone = [0, 1, 2, 1, 3, 4, 3, 4, 3, 2, 1, 2];
  return faces.map((f, j) => `<path d="M${f.map((p) => p.join(' ')).join('L')}z" fill="${c[tone[j]]}" stroke="${c[0]}" stroke-opacity=".55" stroke-width="1.6"/>`).join('') + `<path d="M${i.map((p) => p.join(' ')).join('L')}z" fill="${c[1]}" stroke="${c[0]}" stroke-width="2"/><path d="M70 46L100 38L130 46L62 80z" fill="#fff" opacity=".28"/>`;
}
const GEMS = { // its faces, from light to dark, and its lines
  amethyst: [['#f0d8ff', '#b56cf0', '#9244d6', '#6624a4', '#431274'], '#2e0a54'], sapphire: [['#cfe0ff', '#3f74f2', '#2452d8', '#1638a4', '#0c2270'], '#081650'],
  ruby: [['#ffd0d4', '#f0405a', '#cf1c3c', '#960c28', '#640418'], '#4a0212'], emerald: [['#b9ffd9', '#27c77d', '#14a562', '#0a7a48', '#04552f'], '#033a20'],
};
const dots = [[60, 50, 1.6], [76, 34, 1.1], [118, 42, 1.3], [142, 62, 1.8], [132, 100, 1.2], [70, 104, 1.5], [88, 130, 1.1], [112, 128, 1.6], [150, 36, 1], [54, 78, 1], [124, 76, 1], [104, 50, 0.9], [84, 58, 0.9], [140, 84, 1], [98, 142, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join('');
const cracks = 'M44 40L70 62 62 92 88 112 80 150M70 62L104 48 128 66 160 44M128 66L120 100 142 118M120 100L88 112M104 48L98 16';
const space = glow('#7a4dff', '#2b7bff'), fire = glow('#ff6a1f', '#c01f00'), sky = glow('#b68cff', '#5de3ff');
const diamond = { edge: '#245a86', mark: '#1f5683', light: '#ffffff', fill: cut(['#ffffff', '#cdf3ff', '#a2e2fb', '#6fc0ea', '#4b97d0']), over: star(140, 48, 1.9) + star(58, 120, 1.1) + star(168, 14, 1.2) };
const lava = { edge: '#070508', mark: '#ffd36b', light: '#120c10', behind: fire.behind, defs: `<linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b4453"/><stop offset=".5" stop-color="#1d1822"/><stop offset="1" stop-color="#0b080d"/></linearGradient>${blur(5)}${fire.defs}`,
  fill: `<rect width="200" height="220" fill="url(#a)"/><g fill="none" stroke-linejoin="round"><path d="${cracks}" stroke="#ff4a12" stroke-width="13" filter="url(#blur)"/><path d="${cracks}" stroke="#ff7a1c" stroke-width="5"/><path d="${cracks}" stroke="#ffe08a" stroke-width="2"/></g>` };
const galaxy = { edge: '#0a0524', mark: '#ffe9a8', light: '#0d0730', behind: space.behind, defs: blur(8) + space.defs, over: star(140, 52, 1.7) + star(62, 116, 1.2),
  fill: `<rect width="200" height="220" fill="#120a3a"/><g filter="url(#blur)"><ellipse cx="120" cy="70" rx="62" ry="20" transform="rotate(-32 120 70)" fill="#b43cff"/><ellipse cx="86" cy="98" rx="56" ry="16" transform="rotate(-32 86 98)" fill="#2b7bff"/><ellipse cx="104" cy="82" rx="30" ry="9" transform="rotate(-32 104 82)" fill="#ff9ae8"/></g>${dots}` };
const aurora = { edge: '#4a2a86', mark: '#3c1f78', light: '#ffffff', behind: sky.behind, defs: `<linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5de3ff"/><stop offset=".45" stop-color="#9a7bff"/><stop offset="1" stop-color="#ff6fb5"/></linearGradient>${blur(7)}${sky.defs}`, over: star(138, 50, 1.6) + star(64, 128, 1),
  fill: '<rect width="200" height="220" fill="url(#a)"/><g filter="url(#blur)"><path d="M20 40C70 10 90 90 190 40V70C110 110 80 40 20 84z" fill="#7dffe0"/><path d="M20 100C80 60 110 130 190 84V108C120 150 80 92 20 130z" fill="#ff8fe0"/><path d="M110 10C150 40 120 70 170 90L190 10z" fill="#ffe27a" opacity=".85"/></g>' };

// ---------- the sky of the free mode: a walk that goes on through the day
const grad = (...c) => `<linearGradient id="a" x1="0" y1="0" x2="0" y2="1">${c.map(([at, k]) => `<stop offset="${at}" stop-color="${k}"/>`).join('')}</linearGradient>`;
const back = '<rect width="200" height="150" fill="url(#a)"/>';
const rays = Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5} 100 88)" d="M96 88L90 -20H110L104 88z" fill="#fff3b0" opacity=".38"/>`).join('');
const w1 = glow('#ffb37a', '#ff7fa8'), w2 = glow('#ff5a7a', '#8a2be2'), w3 = glow('#8fb8ff', '#3a5bd0');
const dawn = { edge: '#8a3a2a', mark: '#8a3418', light: '#fffbe0', behind: w1.behind, defs: grad([0, '#8fd0f5'], [.25, '#ffc4cf'], [.5, '#ff9a6b'], [.7, '#ffd36b']) + w1.defs, over: star(144, 42, 1.1),
  fill: `${back}${rays}<circle cx="100" cy="86" r="41" fill="#ffe98a" stroke="#fff8d0" stroke-width="3"/><path d="M30 126C60 104 84 112 104 124C124 108 150 106 180 122V160H30z" fill="#5aa35a"/><path d="M30 138C70 120 110 128 180 134V160H30z" fill="#2f7436"/>`, stem: '<rect width="200" height="200" fill="#2f7436"/>' };
const dusk = { edge: '#3a0f3f', mark: '#ffe2b0', light: '#4a1140', behind: w2.behind, defs: grad([0, '#3b1a78'], [.28, '#a02a86'], [.5, '#f0485a'], [.68, '#ffa53a']) + w2.defs, over: star(62, 42, 1),
  fill: `${back}<circle cx="134" cy="102" r="24" fill="#ffe07a"/><g fill="#ffb0a0" opacity=".7"><rect x="40" y="42" width="40" height="5" rx="2.5"/><rect x="112" y="38" width="46" height="5" rx="2.5"/><rect x="128" y="52" width="40" height="4" rx="2"/></g><path d="M20 130L62 88L84 112L108 92L134 118L152 104L190 140V160H20z" fill="#6a1f5c"/><path d="M62 88L53 97L62 101L70 96z" fill="#ffc9a0"/><path d="M20 146L74 116L110 134L146 118L190 150V170H20z" fill="#2c0f38"/>`, stem: '<rect width="200" height="200" fill="#2c0f38"/>' };
const moon = { edge: '#0c1740', mark: '#ffcf4d', light: '#0a1233', behind: w3.behind, defs: grad([0, '#0b1238'], [.4, '#1c2f78'], [.72, '#4a6fc4']) + '<mask id="bite"><rect width="200" height="200" fill="#fff"/><circle cx="121" cy="70" r="41" fill="#000"/></mask>' + w3.defs, over: star(142, 46, 1.4) + star(132, 112, 0.8),
  fill: `${back}${dots}<g mask="url(#bite)"><circle cx="99" cy="80" r="50" fill="#eef3ff"/><circle cx="60" cy="74" r="4.5" fill="#aebbdc"/><circle cx="68" cy="104" r="5.5" fill="#aebbdc"/><circle cx="94" cy="122" r="4" fill="#aebbdc"/></g><path d="M30 140a16 16 0 0 1 28-8a20 20 0 0 1 36 2a18 18 0 0 1 32-2a16 16 0 0 1 28 6V160H30z" fill="#c4d4ff" opacity=".85"/>`, stem: '<rect width="200" height="200" fill="#1c2f78"/>' };

// ---------- the Phoenix: wings of embers in place of the handles, and a flame on top. It takes a larger picture
const feather = (l, w, a, fill) => `<path transform="rotate(${a})" d="M0 0C${-l * 0.25} ${-w} ${-l * 0.75} ${-w * 1.05} ${-l} ${-w * 0.35}C${-l * 0.82} ${w * 0.35} ${-l * 0.35} ${w * 0.9} 0 0z" fill="url(#${fill})" stroke="#7a1408" stroke-width="3.5" stroke-linejoin="round"/>`;
const wing = [[112, 15, 62], [118, 16, 46], [112, 16, 30], [98, 15, 14], [80, 13, -3], [60, 11, -20]].map(([l, w, a], i) => feather(l, w, a, i % 2 ? 'ember' : 'flame')).join('') + [[62, 13, 50], [60, 13, 30], [50, 12, 10]].map(([l, w, a], i) => feather(l, w, a, i % 2 ? 'flame' : 'ember')).join('');
const phoenix = (lit) => ({ wings: true, edge: '#6b0f08', mark: '#5a0a08', light: '#fff0a8', over: star(140, 46, 1.5),
  defs: `<linearGradient id="flame" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffe16b"/><stop offset=".45" stop-color="#ff8a1f"/><stop offset="1" stop-color="#d3160f"/></linearGradient><linearGradient id="ember" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff3b0"/><stop offset=".6" stop-color="#ffb52e"/><stop offset="1" stop-color="#ff5a1a"/></linearGradient><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a30d14"/><stop offset="1" stop-color="#ff6a1a"/></linearGradient><radialGradient id="glow"><stop offset=".2" stop-color="#ffb02e" stop-opacity=".85"/><stop offset=".6" stop-color="#ff4a12" stop-opacity=".35"/><stop offset="1" stop-color="#c01f00" stop-opacity="0"/></radialGradient>${blur(4)}`,
  behind: `${lit ? '<circle cx="100" cy="76" r="160" fill="url(#glow)"/>' : ''}<g transform="translate(52 78)">${wing}</g><g transform="translate(148 78) scale(-1 1)">${wing}</g><path d="M100-62C112-38 134-26 126 6H74C66-20 92-26 100-62z" fill="#ff6a1a" stroke="#7a1408" stroke-width="4"/><path d="M101-32C107-18 118-10 112 8H88C84-8 98-14 101-32z" fill="#ffe98a"/>`,
  fill: '<rect width="200" height="220" fill="url(#a)"/><g filter="url(#blur)"><path d="M40 150C50 100 70 120 74 70C92 100 104 84 108 50C124 90 136 80 142 64C150 110 160 120 160 160z" fill="#ffd24a"/><path d="M62 160C72 120 88 130 94 100C108 126 122 120 128 104C136 130 138 140 138 160z" fill="#fff6c8"/></g>' });
// The surprise: only an outline, and a question drawn as a line, for no letter of this computer to change it
const dark = '#120a06', secret = `<path d="${HANDLES}" stroke="${dark}" stroke-width="20" fill="none" stroke-linecap="round"/><g fill="${dark}" stroke="${dark}" stroke-width="5" stroke-linejoin="round"><path d="${CUP}"/><path d="${STEM}"/><path d="${FOOT}"/><rect x="34" y="8" width="132" height="22" rx="11"/><rect x="62" y="178" width="76" height="16" rx="7"/></g><path d="M79 66C79 36 121 36 121 64C121 82 100 82 100 101" fill="none" stroke="#ffc46b" stroke-width="13" stroke-linecap="round"/><circle cx="100" cy="122" r="8.5" fill="#ffc46b"/>`;

const bit = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-30-12a13 13 0 0 1 22-9q8 4 16 0a13 13 0 0 1 22 9 13 13 0 0 1 0 24 13 13 0 0 1-22 9q-8-4-16 0a13 13 0 0 1-22-9 13 13 0 0 1 0-24z" fill="url(#k)" stroke="#5a2c10" stroke-width="5"/><path d="M-26-10q6-8 14-4" fill="none" stroke="#ffe3b5" stroke-width="5" stroke-linecap="round" opacity=".8"/><g fill="#7c431c"><circle cx="-9" cy="3" r="3.2"/><circle cx="4" cy="-4" r="3.2"/><circle cx="14" cy="6" r="3.2"/></g></g>`;
const treat = svg(`<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6a45c"/><stop offset="1" stop-color="#a8622a"/></linearGradient></defs>${bit(48, 38, -24)}${bit(94, 64, 30)}${bit(56, 100, 6)}`, '0 0 140 140');

// ---------- the menu: tags of a collar, one for each place it leads to
const tag = (c, art) => `<defs>${shades(METALS.gold)}<radialGradient id="e" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient></defs>
<circle cx="100" cy="20" r="13" fill="none" stroke="#7d4506" stroke-width="13"/><circle cx="100" cy="20" r="13" fill="none" stroke="#ffc42e" stroke-width="6"/>
<circle cx="100" cy="122" r="92" fill="url(#m)" stroke="#7d4506" stroke-width="5"/><circle cx="100" cy="122" r="76" fill="url(#e)" stroke="#7d4506" stroke-width="4"/>
${art}<path d="M21 104a81 81 0 0 1 50-57" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`;
const INK = '#3a1d0c', BONE = 'M-22-8a10 10 0 1 0-12 8a10 10 0 1 0 12 8H22a10 10 0 1 0 12-8a10 10 0 1 0-12-8z';
const way = (turn) => `<path transform="rotate(${turn} 100 122)" d="M100 54L121 78H79z" fill="#ffc42e" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
const gear = Array.from({ length: 8 }, (_, i) => `<rect x="87" y="62" width="26" height="30" rx="6" transform="rotate(${i * 45} 100 122)"/>`).join('');
const handle = 'M76 96V84a24 24 0 0 1 48 0v12';
const menu = {
  play: tag(['#8fdc74', '#3f9a45', '#1d5a2a'], `${[0, 90, 180, 270].map(way).join('')}${paw(100, 121, 1.28, INK)}${paw(100, 121, 1.1, '#fff6e6')}`),
  settings: tag(['#8fd3e8', '#2f86a8', '#134a66'], `<g fill="${INK}" stroke="${INK}" stroke-width="10" stroke-linejoin="round">${gear}<circle cx="100" cy="122" r="44"/></g><g fill="#e3e9ee">${gear}<circle cx="100" cy="122" r="44"/></g><circle cx="100" cy="122" r="31" fill="#8796a3" stroke="${INK}" stroke-width="4"/>${paw(100, 120, 0.85, '#fff6e6')}`),
  trophies: tag(['#c79bf0', '#7a45b8', '#40206e'], `<g transform="translate(43 58) scale(.57)">${trophy(METALS.gold, RIBBONS.competitive)}</g>`),
  shop: tag(['#ffb08a', '#dd4f2c', '#8a1f12'], `<path d="${handle}" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="${handle}" fill="none" stroke="#ffc42e" stroke-width="7" stroke-linecap="round"/><path d="M58 92h84l8 82a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8z" fill="#fff0d2" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M60 95h80l1.500 15h-83z" fill="#f0c98c"/><path transform="translate(100 144) rotate(-18) scale(.92)" d="${BONE}" fill="#f0601c" stroke="${INK}" stroke-width="5"/>`),
  again: tag(['#8ff0dc', '#1fa08c', '#0c5a50'], `${[[INK, 23], ['#ffc42e', 11]].map(([c, w]) => `<path d="M139 92A49 49 0 1 0 149 122" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('')}<path d="M153 70L155 108L117 104z" fill="#ffc42e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>${paw(100, 122, 1.02, INK)}${paw(100, 122, 0.86, '#fff6e6')}`),
  leave: tag(['#ffd98a', '#d99a35', '#8a5312'], `<path d="M60 112h80v62a6 6 0 0 1-6 6H66a6 6 0 0 1-6-6z" fill="#c4713a" stroke="${INK}" stroke-width="6"/><path d="M62 134h76M62 156h76" stroke="#8f4a20" stroke-width="4"/><path d="M78 178v-26a22 22 0 0 1 44 0v26z" fill="${INK}"/><path d="M100 62L160 112l-12 14L100 87L52 126l-12-14z" fill="#d8402a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path transform="translate(100 113) scale(.42)" d="${BONE}" fill="#fff6e6" stroke="${INK}" stroke-width="6"/>`),
};

// ---------- the modes: a calm morning, and a race against the sunset; and the levels, in bones
const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-5 0h10v34h-10z" fill="#6a3b1c"/><circle cy="-14" r="27" fill="${b}"/><circle cx="-7" cy="-20" r="19" fill="${a}"/></g>`;
const card = (body, defs = '') => `<defs><clipPath id="card"><rect width="300" height="190" rx="24"/></clipPath>${defs}</defs><g clip-path="url(#card)">${body}</g>`;
const step = (x, y, s, turn) => `<g transform="rotate(${turn} ${x} ${y})" opacity=".85">${paw(x, y, s, '#8a4a22')}</g>`;
const modes = {
  free: card(`<rect width="300" height="190" fill="url(#a)"/><circle cx="214" cy="66" r="52" fill="#fff3b0" opacity=".45"/><circle cx="214" cy="66" r="33" fill="#ffe98a"/><path d="M34 54a15 15 0 0 1 27-8a19 19 0 0 1 34 3a13 13 0 0 1 11 20H38a11 11 0 0 1-4-15z" fill="#fff" opacity=".85"/>
<path d="M0 112Q70 74 150 104T300 92V190H0z" fill="#7cba62"/><path d="M0 138Q90 104 180 126T300 120V190H0z" fill="#4c9a4c"/><path d="M158 118Q196 132 150 148T104 190H226Q206 158 212 142T174 117z" fill="#f0cf96"/>${tree(54, 104, 1.1, '#ffb84a', '#e5822a')}${tree(262, 104, 1.3, '#f07a3c', '#c94a20')}${step(166, 174, 0.42, -16)}${step(186, 154, 0.32, 8)}`, grad([0, '#7cc8f0'], [.6, '#ffe2c0'])),
  competitive: card(`<rect width="300" height="190" fill="url(#a)"/><circle cx="150" cy="104" r="62" fill="#ffd36b" opacity=".35"/><circle cx="150" cy="104" r="42" fill="#ffe07a"/><path d="M0 128L52 78L84 108L120 84L150 112L196 70L240 110L268 88L300 118V190H0z" fill="#7a1f4a"/><path d="M0 190V146Q150 118 300 146V190z" fill="#33102c"/><path d="M134 132L64 190H236L166 132z" fill="#5a1d3a"/>
<g stroke="#fff3b8" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M14 44H78M0 66H46M30 152H74M222 40H286M254 62H300M228 154H282"/></g><g transform="translate(97 18) scale(.53)">${trophy(METALS.gold, RIBBONS.competitive)}</g>`, grad([0, '#4a1a78'], [.35, '#d0305a'], [.7, '#ff9a3a'])),
};
/** From one bone to three: the ones that are not reached are in the dark. */
const bones = (n) => [0, 1, 2].map((i) => `<path transform="translate(${46 + i * 74} 40) rotate(-38) scale(.86)" d="${BONE}" fill="${i < n ? '#ffc42e' : '#7a6252'}" stroke="${INK}" stroke-width="6" opacity="${i < n ? 1 : .55}"/>`).join('');

// ---------- [drawing, name, width, whether it has soft light: it needs all its colours]
const jobs = [[treat, 'treat', 192]], G = METALS.gold;
for (const [metal, m] of Object.entries(METALS)) for (const [mode, r] of Object.entries(RIBBONS)) jobs.push([svg(medal(m, r)), `medal_${metal}_${mode}`, 240], [svg(trophy(m, r)), `trophy_${metal}_${mode}`, 240]);
for (const [gem, [faces, line]] of Object.entries(GEMS)) jobs.push([svg(trophy(G, RIBBONS.competitive, { edge: line, mark: line, light: faces[0], fill: cut(faces), over: star(140, 50, 1.3) })), `trophy_${gem}_competitive`, 240]);
for (const [name, m, o] of [['dawn', G, dawn], ['dusk', G, dusk], ['moon', ICE, moon], ['galaxy', G, galaxy]]) jobs.push([svg(trophy(m, RIBBONS.free, o)), `trophy_${name}_free`, 240, true]);
jobs.push([svg(trophy(ICE, RIBBONS.competitive, diamond)), 'trophy_diamond_competitive', 240], [svg(trophy(G, RIBBONS.competitive, lava)), 'trophy_lava_competitive', 240, true], [svg(trophy(G, AMBER, aurora)), 'trophy_aurora', 240, true], [svg(secret), 'trophy_secret', 240]);
for (const lit of [true, false]) jobs.push([svg(trophy(G, AMBER, phoenix(lit)), '-70 -94 340 340'), `trophy_phoenix${lit ? '' : '_dark'}`, 480, true]);
for (const [name, art] of Object.entries(menu)) jobs.push([svg(art, '0 0 200 220'), `menu_${name}`, 240, true]);
for (const [name, art] of Object.entries(modes)) jobs.push([svg(art, '0 0 300 190'), `mode_${name}`, 480, true]);
['easy', 'free', 'hard'].forEach((name, i) => jobs.push([svg(bones(i + 1), '0 0 240 80'), `level_${name}`, 192]));
const names = process.argv.slice(3), asked = jobs.filter(([, name]) => !names.length || names.includes(name));
await Promise.all(asked.map(([art, name, wide, soft]) => sharp(Buffer.from(art), { density: 200 }).resize({ width: wide }).png(soft ? { compressionLevel: 9 } : { compressionLevel: 9, palette: true, quality: 95 }).toFile(path.join(out, `${name}.png`))));
console.log(`${asked.length} pictures`);
