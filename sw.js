// Run npm run prepare:offline after editing any app file, including research data.
const RELEASE = '18b6caabcf7470dfb13a';
const APP_FILES = [
  "./index.html",
  "./app.mjs",
  "./core.mjs",
  "./pwa.mjs",
  "./styles.css",
  "./data/scholarships.json",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icons/app-192.png",
  "./icons/app-512.png",
  "./icons/maskable-512.png"
];
const SCOPE = self.registration.scope;
const PREFIX = `scholarship-desk:${SCOPE}:`;
const CACHE = `${PREFIX}${RELEASE}`;
const FILE_URLS = APP_FILES.map(file => new URL(file, SCOPE).href);
const INDEX = new URL('./index.html', SCOPE).href;

self.addEventListener('install', event => {
  // A failed download rejects installation, keeping the previous complete version.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILE_URLS.map(url => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const scope = new URL(SCOPE);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  // Only the app's own entry point gets a navigation fallback. Unknown URLs stay 404s.
  const key = event.request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === new URL(INDEX).pathname)
    ? INDEX : url.href;
  if (!FILE_URLS.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Keep HTML, modules and data from one release together until an update is accepted.
    return (await cache.match(key)) || fetch(event.request);
  })());
});
