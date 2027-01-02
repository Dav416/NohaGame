// Draws the name of the game for the menu, and those of the dogs for the end of a walk. The letters are Lilita One, by Juan Montoreano (SIL Open Font License 1.1), turned into shapes: the app does not carry the font.
//   npm install sharp opentype.js wawoff2 @fontsource/lilita-one      in any folder
//   node app/tools/logo.mjs <that folder>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const need = createRequire(path.join(path.resolve(process.argv[2]), 'x.js')), sharp = need('sharp'), opentype = need('opentype.js');
const file = await need('wawoff2').decompress(readFileSync(need.resolve('@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2')));
const font = opentype.parse(Uint8Array.from(file).buffer);

const INK = '#3a1d0c';
const paw = '<path d="M0 3c-9 0-17 9-17 17 0 7 6 9 10 8 3-1 5-1 7-1s4 0 7 1c4 1 10-1 10-8C17 12 9 3 0 3z"/><ellipse cx="-19" cy="1" rx="6" ry="8.5" transform="rotate(-24 -19 1)"/><ellipse cx="19" cy="1" rx="6" ry="8.5" transform="rotate(24 19 1)"/><ellipse cx="-8" cy="-11" rx="6.4" ry="9.4" transform="rotate(-7 -8 -11)"/><ellipse cx="8" cy="-11" rx="6.4" ry="9.4" transform="rotate(7 8 -11)"/>';
/** Letters side by side over an arch. `turn`: degrees at the ends. Gives their shapes, and where each one is. */
function arch(text, px, middle, down, turn, gap) {
  const widths = [...text].map((c) => font.charToGlyph(c).advanceWidth * px / font.unitsPerEm + gap), all = widths.reduce((a, b) => a + b) - gap;
  let x = -all / 2;
  return [...text].map((c, i) => {
    const w = widths[i] - gap, k = (x + w / 2) / (all / 2), at = `translate(${middle + x + w / 2} ${down + k * k * all * turn / 460 - (c === '¡' ? px * 0.2 : 0)}) rotate(${k * turn})`;
    x += widths[i];
    return { c, w, at, d: font.charToGlyph(c).getPath(-w / 2, 0, px).toPathData(2) };
  });
}
const draw = (letters, style) => letters.map((l) => `<path transform="${l.at}" d="${l.d}" ${style}/>`).join('');
const line = (c, w) => `fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`;
const leaf = (x, y, turn, s, a, b) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 34C-4 20-22 24-34 12-26 10-30 0-38-8-24-8-20-14-22-28-12-22-6-26 0-42 6-26 12-22 22-28 20-14 24-8 38-8 30 0 26 10 34 12 22 24 4 20 0 34z" fill="${a}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M0 46V-20M0 12L-18 0M0 12L18 0" fill="none" stroke="${b}" stroke-width="4" stroke-linecap="round"/></g>`;
const RED = ['#ffb08a', '#dd4f2c', '#8a1f12'], BLUE = ['#8fd3e8', '#2f86a8', '#134a66'];
/** small: the letters on top, or none. big: the large ones, whose o is the tag of the collar. enamel: the colours of that tag. strap: the line of the collar. wide, high: of the drawing; width: of the picture. */
async function make(name, { small = [], big, enamel, strap, leaves, wide, high, width }) {
const o = big.find((l) => l.c === 'o'), rest = big.filter((l) => l !== o), every = [...small, ...rest];
const r = o.w / 2 + 4, tag = (extra) => `<g transform="${o.at}"><circle cy="${-r + 4}" r="${r + extra}" fill="${INK}"/></g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}"><defs>
<linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="-76" x2="0" y2="4"><stop offset="0" stop-color="#fffdf4"/><stop offset="1" stop-color="#ffe2a8"/></linearGradient>
<linearGradient id="b" gradientUnits="userSpaceOnUse" x1="0" y1="-138" x2="0" y2="4"><stop offset="0" stop-color="#ffe98a"/><stop offset=".5" stop-color="#ffb52e"/><stop offset="1" stop-color="#f0601c"/></linearGradient>
<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".42" stop-color="#ffc42e"/><stop offset="1" stop-color="#d07f12"/></linearGradient>
<radialGradient id="e" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${enamel[0]}"/><stop offset=".55" stop-color="${enamel[1]}"/><stop offset="1" stop-color="${enamel[2]}"/></radialGradient>
<filter id="s" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000" flood-opacity=".5"/></filter></defs>
<g filter="url(#s)">${leaves}
<path d="${strap}" fill="none" stroke="${INK}" stroke-width="40" stroke-linecap="round"/>${draw(every, line(INK, 26))}${tag(13)}<g transform="translate(0 8)">${draw(every, line(INK, 26))}${tag(13)}</g></g>
<path d="${strap}" fill="none" stroke="#f0601c" stroke-width="26" stroke-linecap="round"/><path d="${strap}" fill="none" stroke="#ffd9ae" stroke-width="3" stroke-dasharray="12 9" opacity=".9"/>
<g transform="translate(0 6)">${draw(small, line('#c9772a', 3))}${draw(rest, line('#a8320e', 3))}</g>${draw(small,'fill="url(#a)"')}${draw(rest, 'fill="url(#b)"')}
<g transform="${o.at} translate(0 ${-r + 4})"><circle r="${r}" fill="url(#m)"/><circle r="${r * .8}" fill="url(#e)" stroke="#7d4506" stroke-width="3"/><g transform="translate(0 -6) scale(${r / 40})" fill="#fff6e6">${paw}</g><path d="M${-r * .86} ${-r * .2}A${r * .9} ${r * .9} 0 0 1 ${-r * .25} ${-r * .86}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/></g>
</svg>`;
await sharp(Buffer.from(svg), { density: 200 }).resize({ width }).png({ compressionLevel: 9 }).toFile(path.join(import.meta.dirname, '..', 'assets', 'ui', `${name}.png`));
}
await make('logo', { small: arch('¡Vamos,', 104, 300, 104, 7, 5), big: arch('Noha!', 190, 322, 262, 5, 5), enamel: RED, strap: 'M78 300Q320 262 566 300', wide: 640, high: 350, width: 800,
  leaves: leaf(66, 150, -28, 1, '#e8692a', '#9a3510') + leaf(588, 96, 24, .9, '#f2b32e', '#a86a10') + leaf(566, 40, -14, .6, '#d8402a', '#861c10') });
// The names of the dogs, for the end of a walk: see panel() in src/screens.gd. Each one needs an o for its tag
for (const [id, text, enamel] of [['noha', 'Noha', RED], ['loki', 'Loki', BLUE]]) {
  const half = arch(text, 190, 0, 0, 5, 5).reduce((a, l) => a + l.w + 5, 0) / 2, wide = Math.round(half * 2 + 150), c = wide / 2;
  await make(`name_${id}`, { big: arch(text, 190, c, 168, 5, 5), enamel, strap: `M${c - half - 14} 206Q${c} 170 ${c + half + 14} 206`, wide, high: 250, width: wide,
    leaves: leaf(c - half - 20, 92, -28, .9, '#e8692a', '#9a3510') + leaf(c + half + 22, 62, 24, .85, '#f2b32e', '#a86a10') });
}
