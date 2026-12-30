// Writes assets/index.json: a mark for the content of every file, so devices keep each one until it really changes.
// Run it after changing anything in assets/: node tools/stamp.mjs   (tests/assets.test.mjs fails when it is missing)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
export const marks = () => Object.fromEntries(fs.readdirSync(ASSETS).filter((n) => n !== 'index.json').sort()
  .map((n) => [n, createHash('sha256').update(fs.readFileSync(path.join(ASSETS, n))).digest('hex').slice(0, 10)]));

export function stamp() { fs.writeFileSync(path.join(ASSETS, 'index.json'), JSON.stringify(marks(), null, 1) + '\n'); }
if (import.meta.url === pathToFileURL(process.argv[1]).href) stamp();
