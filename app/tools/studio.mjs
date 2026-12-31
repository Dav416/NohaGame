// Opens a page of this repository in Chrome, without a window, and keeps what the page sends back.
// node app/tools/studio.mjs <page> <folder for the files> [width] [height] [device pixel ratio]
// The page saves a file with fetch('/save?name=...', { method: 'POST', body }) and says it has finished with name=done.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = ['/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((f) => fs.existsSync(f));
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.bin': 'application/octet-stream' };
const [page, folder, width = 1280, height = 720, ratio = 1] = process.argv.slice(2), PORT = 8131, OUT = path.resolve(folder);
fs.mkdirSync(OUT, { recursive: true });

let chrome;
const PROFILE = `noha-studio-${process.pid}`; // one of its own each time, so that only the Chrome opened here is closed
function finish(code) {
  chrome?.kill(); // from WSL this does not reach the Windows process
  if (CHROME.startsWith('/mnt/c')) spawnSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${PROFILE} *' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' });
  process.exit(code);
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/save') {
    const name = path.basename(url.searchParams.get('name') ?? ''), parts = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      const data = Buffer.concat(parts); res.writeHead(204).end();
      if (name === 'log') return console.log(data.toString());
      if (name === 'done') return setTimeout(finish, 200, 0);
      fs.writeFileSync(path.join(OUT, name), data); console.log(`${name} ${data.length}`);
    });
    return;
  }
  const file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname)), type = TYPES[path.extname(file)];
  if (!file.startsWith(ROOT + path.sep) || !type) return res.writeHead(404).end();
  fs.readFile(file, (err, data) => (err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(data)));
}).listen(PORT, () => {
  chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', `--user-data-dir=${CHROME.startsWith('/mnt/c') ? 'C:\\Windows\\Temp\\' : '/tmp/'}${PROFILE}`, `--window-size=${width},${height}`, `--force-device-scale-factor=${ratio}`, `http://localhost:${PORT}/${page}`], { stdio: 'ignore' });
});
setTimeout(() => { console.log('TOO LONG'); finish(1); }, 60000);
