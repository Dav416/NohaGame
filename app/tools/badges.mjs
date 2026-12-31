// Draws the medals, the trophies and the kibble as pictures of the app. It needs `npm install` in prototipo, for sharp.
//   node app/tools/badges.mjs [folder that has node_modules/sharp]
import { createRequire } from 'node:module';
import path from 'node:path';

const here = import.meta.dirname, out = path.join(here, '..', 'assets', 'ui');
const sharp = createRequire(path.join(path.resolve(process.argv[2] ?? path.join(here, '..', '..', 'prototipo')), 'x.js'))('sharp');
const METALS = { bronze: ['#ffd9ae', '#d98a4a', '#8a4519', '#5e2b0d'], silver: ['#ffffff', '#c3cbd3', '#7d8791', '#4b535c'], gold: ['#fff3b8', '#ffc42e', '#d07f12', '#7d4506'] };
const RIBBONS = { free: ['#5fb05a', '#2f7436'], competitive: ['#ef5a36', '#a32414'] };
const paw = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><path d="M0 3c-9 0-17 9-17 17 0 7 6 9 10 8 3-1 5-1 7-1s4 0 7 1c4 1 10-1 10-8C17 12 9 3 0 3z"/><ellipse cx="-19" cy="1" rx="6" ry="8.5" transform="rotate(-24 -19 1)"/><ellipse cx="19" cy="1" rx="6" ry="8.5" transform="rotate(24 19 1)"/><ellipse cx="-8" cy="-11" rx="6.4" ry="9.4" transform="rotate(-7 -8 -11)"/><ellipse cx="8" cy="-11" rx="6.4" ry="9.4" transform="rotate(7 8 -11)"/></g>`;
const shades = (m) => `<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".42" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>
<linearGradient id="n" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${m[0]}"/><stop offset=".5" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${m[2]}"/><stop offset=".25" stop-color="${m[0]}"/><stop offset=".5" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>`;

const medal = (m, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><defs>${shades(m)}</defs>
<path d="M38 4h44l40 92-34 16z" fill="${r[1]}"/><path d="M162 4h-44L78 96l34 16z" fill="${r[0]}"/><path d="M151 4h-12L99 98l11 5z" fill="#fff6e6" opacity=".55"/>
<rect x="84" y="82" width="32" height="20" rx="8" fill="url(#c)" stroke="${m[3]}" stroke-width="4"/>
<circle cx="100" cy="164" r="68" fill="url(#m)" stroke="${m[3]}" stroke-width="5"/><circle cx="100" cy="164" r="52" fill="url(#n)" stroke="${m[2]}" stroke-width="3"/>
${paw(101.5, 160.5, 1.5, m[0])}${paw(100, 158, 1.5, m[3])}
<path d="M46 142a58 58 0 0 1 42-36" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/></svg>`;
const trophy = (m, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><defs>${shades(m)}</defs>
<g fill="none" stroke-linecap="round"><path d="M50 42H18c0 44 18 66 46 70M150 42h32c0 44-18 66-46 70" stroke="${m[3]}" stroke-width="20"/><path d="M50 42H18c0 44 18 66 46 70M150 42h32c0 44-18 66-46 70" stroke="${m[1]}" stroke-width="11"/></g>
<path d="M86 140h28l6 44H80z" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
<path d="M42 20h116c2 66-14 128-58 128S40 86 42 20z" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
<rect x="34" y="8" width="132" height="22" rx="11" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
${paw(101.5, 82.5, 1.5, m[0])}${paw(100, 80, 1.5, m[3])}
<path d="M62 44c0 34 6 56 16 72" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>
<rect x="62" y="178" width="76" height="16" rx="7" fill="url(#c)" stroke="${m[3]}" stroke-width="5"/>
<path d="M50 194h100l8 40H42z" fill="#5a3218" stroke="#2f170a" stroke-width="5" stroke-linejoin="round"/><rect x="72" y="205" width="56" height="17" rx="4" fill="${r[0]}" stroke="${r[1]}" stroke-width="3"/></svg>`;
const bit = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-30-12a13 13 0 0 1 22-9q8 4 16 0a13 13 0 0 1 22 9 13 13 0 0 1 0 24 13 13 0 0 1-22 9q-8-4-16 0a13 13 0 0 1-22-9 13 13 0 0 1 0-24z" fill="url(#k)" stroke="#5a2c10" stroke-width="5"/><path d="M-26-10q6-8 14-4" fill="none" stroke="#ffe3b5" stroke-width="5" stroke-linecap="round" opacity=".8"/><g fill="#7c431c"><circle cx="-9" cy="3" r="3.2"/><circle cx="4" cy="-4" r="3.2"/><circle cx="14" cy="6" r="3.2"/></g></g>`;
const treat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6a45c"/><stop offset="1" stop-color="#a8622a"/></linearGradient></defs>${bit(48, 38, -24)}${bit(94, 64, 30)}${bit(56, 100, 6)}</svg>`;

const jobs = [[treat, 'treat', 192]];
for (const [metal, m] of Object.entries(METALS)) for (const [mode, r] of Object.entries(RIBBONS)) jobs.push([medal(m, r), `medal_${metal}_${mode}`, 240], [trophy(m, r), `trophy_${metal}_${mode}`, 240]);
await Promise.all(jobs.map(([svg, name, wide]) => sharp(Buffer.from(svg), { density: 200 }).resize({ width: wide }).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(path.join(out, `${name}.png`))));
console.log(`${jobs.length} pictures`);
