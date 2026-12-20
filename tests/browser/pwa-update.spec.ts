import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';

test('a connected PWA upgrades without closing old clients or deleting IndexedDB, and stays offline-ready', async ({ page, context }) => {
  const legacyWorker = `
    self.addEventListener('install', event => event.waitUntil(caches.open('pmf-legacy-test').then(cache => cache.addAll(['./index.html']))));
    self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
    self.addEventListener('fetch', event => {
      if (event.request.mode === 'navigate') event.respondWith(caches.open('pmf-legacy-test').then(cache => cache.match('./index.html')));
    });
  `;
  const worker = (await readFile('dist/sw.js', 'utf8'))
    .replace(/const CACHE = '[^']+';/, "const CACHE = 'pmf-upgrade-test-v2';")
    .replace(/const ASSETS = .*;/, 'const ASSETS = ["./index.html"];');
  let version = 1;
  const server = createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    if (request.url === '/sw.js') {
      response.setHeader('Content-Type', 'application/javascript');
      response.end(version === 1 ? legacyWorker : worker);
    } else if (request.url === '/' || request.url === '/index.html') {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!doctype html><h1>Version ${version}</h1><script>navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'});</script>`);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    await page.goto(url);
    await expect(page.getByRole('heading')).toHaveText('Version 1');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('upgrade-proof', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('data');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('data', 'readwrite');
        transaction.objectStore('data').put('Keep this financial record', 'record');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      database.close();
    });
    version = 2;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const changed = new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
      await registration.update();
      await changed;
    });
    const activeCache = await page.evaluate(() => new Promise<string>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = event => { channel.port1.close(); resolve(event.data); };
      navigator.serviceWorker.controller!.postMessage('GET_APP_VERSION', [channel.port2]);
    }));
    expect(activeCache).toBe('pmf-upgrade-test-v2');
    // Activation did not navigate away from a potentially unsaved form.
    await expect(page.getByRole('heading')).toHaveText('Version 1');
    await page.reload();
    await expect(page.getByRole('heading')).toHaveText('Version 2');
    // A fresh online launch prefers network HTML, even before the next worker changes.
    version = 3;
    await page.reload();
    await expect(page.getByRole('heading')).toHaveText('Version 3');
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading')).toHaveText('Version 2');
    const record = await page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('upgrade-proof', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const value = await new Promise<unknown>((resolve, reject) => {
        const request = database.transaction('data').objectStore('data').get('record');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      database.close();
      return value;
    });
    expect(record).toBe('Keep this financial record');
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
