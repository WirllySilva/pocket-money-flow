import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const root = process.argv[2] || 'dist';
async function walk(directory) {
  const files = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isDirectory()) files.push(...await walk(path));
    else if (item.name !== 'sw.js') files.push(path);
  }
  return files;
}
const files = (await walk(root)).sort();
const hash = createHash('sha256');
for (const file of files) hash.update(await readFile(file));
const version = hash.digest('hex').slice(0, 16);
const assets = files.map(file => `./${relative(root, file).replaceAll('\\', '/')}`);
await writeFile(join(root, 'sw.js'), `const CACHE = 'pmf-${version}';
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => {
  // Only take control after the entire new offline shell has been cached.
  // Bypass the browser HTTP cache so a deployment cannot precache stale HTML.
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pmf-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'GET_APP_VERSION') event.ports[0]?.postMessage(CACHE);
});
async function navigate(request) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 2500);
  try {
    const response = await fetch(request, { cache: 'no-cache', signal: abort.signal });
    if (response.ok) return response;
  } catch {
    // A disconnected or slow network must not prevent launching the app.
  } finally {
    clearTimeout(timeout);
  }
  const cache = await caches.open(CACHE);
  return (await cache.match(new URL('index.html', self.registration.scope).href, { ignoreVary: true })) ||
    Response.error();
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    // Prefer the live site when connected; retain the matching precached
    // shell as an atomic offline fallback until the next worker is installed.
    event.respondWith(navigate(request));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true }).then(cached => cached || fetch(request))));
});
`);
console.log(`Generated offline cache ${version} with ${assets.length} assets.`);
