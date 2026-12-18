import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const root = 'dist';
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
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pmf-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const cached = await cache.match(new URL('index.html', self.registration.scope).href, { ignoreVary: true });
      return cached || fetch(request);
    }));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true }).then(cached => cached || fetch(request))));
});
`);
console.log(`Generated offline cache ${version} with ${assets.length} assets.`);
