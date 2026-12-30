import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = 'https://game.test/prototipo/', code = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

/** sw.js with a pretend network and storage. */
function device() {
  const listeners = {}, stored = new Map(), asked = [], state = { online: true, version: 1 };
  const plain = (u) => u.split('?')[0], cache = {
    put: async (r, a) => stored.set(r.url, a), keys: async () => [...stored.keys()].map((url) => ({ url })), delete: async (r) => stored.delete(r.url),
  };
  const caches = {
    open: async () => cache, keys: async () => ['noha-1'], delete: async () => true,
    match: async (r, { ignoreSearch }) => [...stored].find(([url]) => (ignoreSearch ? plain(url) === plain(r.url) : url === r.url))?.[1],
  };
  const fetch = async (r, options = {}) => {
    asked.push({ url: r.url ?? r, ...options }); if (!state.online) throw new TypeError('Failed to fetch');
    const answer = { ok: true, status: 200, body: state.version, clone: () => answer }; return answer;
  };
  vm.runInNewContext(code, { self: { addEventListener: (n, f) => { listeners[n] = f; }, location: { origin: 'https://game.test' }, skipWaiting() {}, clients: { claim() {} } }, caches, fetch, URL });
  const open = async (file, mode = 'cors') => {
    let answer; const waits = [];
    listeners.fetch({ request: { url: ROOT + file, method: 'GET', mode }, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const got = await answer; await Promise.all(waits); return got?.body;
  };
  return { open, asked, state, stored };
}

test('code is always checked with the server, or an update would mix old and new files', async () => {
  const d = device();
  for (const [file, mode] of [['src/main.js', 'cors'], ['assets/index.json', 'cors'], ['index.html', 'navigate']]) { await d.open(file, mode); assert.equal(d.asked.at(-1).cache, 'no-cache', file); }
  d.state.version = 2; assert.equal(await d.open('src/main.js'), 2);
});
test('a kept model is not asked for again until its mark changes, and the old one goes away', async () => {
  const d = device();
  await d.open('assets/park.bin?v=a'); await d.open('assets/park.bin?v=a'); assert.equal(d.asked.length, 1);
  d.state.version = 2; assert.equal(await d.open('assets/park.bin?v=b'), 2);
  assert.deepEqual([...d.stored.keys()], [ROOT + 'assets/park.bin?v=b']);
});
test('without a connection the kept copy is used', async () => {
  const d = device();
  await d.open('index.html', 'navigate'); await d.open('src/main.js'); d.state.online = false;
  assert.equal(await d.open('index.html', 'navigate'), 1); assert.equal(await d.open('src/main.js'), 1);
  await assert.rejects(d.open('src/other.js'), TypeError);
});
test('the test pages are left alone', async () => { const d = device(); assert.equal(await d.open('tests/phone.html'), undefined); assert.equal(d.asked.length, 0); });
