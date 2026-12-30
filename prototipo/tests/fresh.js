/**
 * Browsers may keep the code of the game for a while, and then a test measures an old version without saying so.
 * This downloads every file of the game again, following its imports, and returns a mark that changes when any of them does.
 */
export async function freshGame() {
  const seen = new Set(), texts = [];
  const visit = async (url) => {
    if (seen.has(url)) return; seen.add(url);
    const answer = await fetch(url, { cache: 'reload' }); if (!answer.ok) throw new Error(`No se pudo descargar ${url}`);
    const text = await answer.text(); texts.push([url, text]);
    if (url.endsWith('.js')) await Promise.all([...text.matchAll(/from\s*'(\.[^']+)'/g)].map(([, to]) => visit(new URL(to, url).href)));
  };
  const game = new URL('../', import.meta.url).href;
  await Promise.all(['src/main.js', 'style.css', 'assets/index.json'].map((file) => visit(game + file)));
  await fetch(game + 'index.html', { cache: 'reload' });
  let mark = 5381; for (const [, text] of texts.sort(([a], [b]) => (a < b ? -1 : 1))) for (let i = 0; i < text.length; i++) mark = (mark * 33 + text.charCodeAt(i)) >>> 0;
  return mark.toString(36);
}
