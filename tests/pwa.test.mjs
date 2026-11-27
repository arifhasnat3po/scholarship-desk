import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { offlineFingerprint } from '../scripts/refresh-offline.mjs';

const root = new URL('../', import.meta.url);
const scope = 'https://example.test/scholarship-desk/';

test('every app or research edit is included in the offline release', async () => {
  const { source, fingerprint } = await offlineFingerprint();
  assert.equal(source.match(/const RELEASE = '([^']+)';/)[1], fingerprint, 'Run npm run prepare:offline after editing app files');
});

async function worker() {
  const handlers = {}, stores = new Map();
  let online = true, skipped = 0, claimed = 0;
  const key = value => typeof value === 'string' ? value : value.url;
  const fetchResource = async request => {
    if (!online) throw new TypeError('Offline');
    const relative = new URL(key(request)).pathname.replace('/scholarship-desk/', '');
    return new Response(await readFile(new URL(relative || 'index.html', root)));
  };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(requests) {
          const responses = await Promise.all(requests.map(fetchResource));
          requests.forEach((request, i) => store.set(key(request), responses[i]));
        },
        async match(request) { return store.get(key(request))?.clone(); },
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
  };
  const self = {
    registration: { scope }, location: new URL('sw.js', scope),
    addEventListener(type, handler) { handlers[type] = handler; },
    skipWaiting() { skipped++; return Promise.resolve(); },
    clients: { claim() { claimed++; return Promise.resolve(); } },
  };
  vm.runInNewContext(await readFile(new URL('sw.js', root), 'utf8'), { self, caches, fetch: fetchResource, URL, Request, Response });
  async function event(type, extra = {}) {
    const work = [];
    handlers[type]({ ...extra, waitUntil(promise) { work.push(promise); } });
    await Promise.all(work);
  }
  function request(url, options = {}) {
    let response;
    handlers.fetch({ request: { url, method: 'GET', mode: 'cors', ...options }, respondWith(promise) { response = promise; } });
    return response;
  }
  return { event, request, stores, offline: () => { online = false; }, skipped: () => skipped, claimed: () => claimed };
}

test('Android manifest launches within the GitHub project and supplies real PNG icons', async () => {
  const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', root), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const field of ['id', 'start_url', 'scope']) assert.equal(new URL(manifest[field], scope).href, scope);
  assert.ok(manifest.name && manifest.short_name);
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(icon => icon.sizes === `${size}x${size}` && icon.purpose === 'any');
    assert.ok(icon, `Missing ${size}px general icon`);
    const png = await readFile(new URL(icon.src, root));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
});

test('offline reload serves the complete app, data and query-string launch within its scope', async () => {
  const w = await worker();
  await w.event('install');
  assert.equal(w.skipped(), 0, 'An update must wait for user consent or closed tabs');
  await w.event('activate');
  assert.equal(w.claimed(), 1);
  w.offline();
  const document = await w.request(`${scope}?source=homescreen`, { mode: 'navigate' });
  assert.match(await document.text(), /<title>Scholarship Desk<\/title>/);
  for (const asset of ['app.mjs', 'core.mjs', 'pwa.mjs', 'styles.css', 'manifest.webmanifest', 'icons/app-192.png', 'icons/app-512.png', 'icons/maskable-512.png']) {
    const response = await w.request(new URL(asset, scope).href);
    assert.ok((await response.arrayBuffer()).byteLength > 0, `Missing offline asset: ${asset}`);
  }
  const data = await (await w.request(`${scope}data/scholarships.json`)).json();
  assert.equal(data.records.length, 28);
});

test('the worker leaves external links, other projects, unknown paths and submissions alone', async () => {
  const w = await worker();
  await w.event('install');
  for (const url of ['https://scholarship.example/apply', 'https://example.test/other-project/', `${scope}missing.html`]) {
    assert.equal(w.request(url, { mode: 'navigate' }), undefined);
  }
  assert.equal(w.request(`${scope}data/scholarships.json`, { method: 'POST' }), undefined);
  await w.event('message', { data: { type: 'UNKNOWN' } });
  assert.equal(w.skipped(), 0);
  await w.event('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(w.skipped(), 1);
});
