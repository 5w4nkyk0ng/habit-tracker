// Network first, cache as fallback: online you always get the current version, offline the app still opens.
const CACHE = 'habit-tracker-v6';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'vendor/preact-htm.js',
  'js/app.js', 'js/dialogs.js', 'js/i18n.js', 'js/model.js', 'js/pixel.js', 'js/stats.js', 'js/store.js', 'js/theme.js', 'js/today.js', 'js/ui.js', 'js/xp.js',
  'fonts/instrument-sans-latin-wght-normal.woff2', 'fonts/instrument-sans-latin-ext-wght-normal.woff2',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('habit-tracker-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return res;
      })
      .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error())
  );
});
