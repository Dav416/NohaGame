// Draws the coins with the face of a dog other than Noha: the one of the bar, the one of the notice of a record and the one of the panel. Hers came from the web version as pictures, and the new ones go over them: the same disk, with the same shadow around it.
//   npm install sharp      in any folder
//   node app/tools/coins.mjs <that folder>
import { createRequire } from 'node:module';
import path from 'node:path';

const sharp = createRequire(path.join(path.resolve(process.argv[2]), 'x.js'))('sharp');
const UI = path.join(import.meta.dirname, '..', 'assets', 'ui');
const coin = (face) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="237" fill="#fff" stroke="#f2711c" stroke-width="33"/><path d="M228 360H284V416Q256 444 228 416Z" fill="#e96a7c"/>${face}</svg>`;
const both = (ear) => `${ear}<g transform="matrix(-1 0 0 1 512 0)">${ear}</g>`;

const black = '#2d2c35', tan = '#b5652b';
const faces = {
  loki: `<ellipse cx="256" cy="214" rx="96" ry="103" fill="${black}"/><ellipse cx="256" cy="312" rx="59" ry="76" fill="${tan}"/>
<path d="M256 196C284 196 292 250 286 300Q256 318 226 300C220 250 228 196 256 196Z" fill="${black}"/>
<ellipse cx="211" cy="172" rx="17" ry="11" transform="rotate(-18 211 172)" fill="${tan}"/><ellipse cx="301" cy="172" rx="17" ry="11" transform="rotate(18 301 172)" fill="${tan}"/>
<circle cx="208" cy="213" r="21" fill="#7a4420"/><circle cx="304" cy="213" r="21" fill="#7a4420"/><circle cx="208" cy="213" r="13" fill="#0d0a08"/><circle cx="304" cy="213" r="13" fill="#0d0a08"/>
<circle cx="213" cy="208" r="4.5" fill="#fff"/><circle cx="309" cy="208" r="4.5" fill="#fff"/>
<ellipse cx="256" cy="296" rx="33" ry="24" fill="#0d0c10"/><ellipse cx="247" cy="288" rx="11" ry="5" fill="#55535f"/>
${both('<path d="M172 138C118 150 88 204 90 268C91 306 92 330 84 362L104 350L104 378L122 358L128 384L142 356L156 372C176 330 190 288 186 238Z" fill="#121116"/>')}`,
};
// How wide each coin was thought, in points: its picture has five pixels for each, and 24 points around for the shadow. See _shaded() in src/screens.gd
for (const [id, face] of Object.entries(faces)) for (const [use, wide] of [['face', 52], ['panel', 84], ['triumph', 72]]) {
  const drawn = await sharp(Buffer.from(coin(face)), { density: 144 }).resize(wide * 5).png().toBuffer();
  await sharp(path.join(UI, `coin_${use}.png`)).composite([{ input: drawn, left: 120, top: 120 }]).png({ compressionLevel: 9 }).toFile(path.join(UI, `coin_${use}_${id}.png`));
}
