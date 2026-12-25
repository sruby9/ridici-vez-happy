// Uloží celou appku do telefonu, aby šla spustit i bez signálu.
// Po každé změně souborů zvedni číslo verze, jinak telefony zůstanou u staré.
const CACHE = 'ridici-vez-v11';
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', 'tata.jpg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'js/app.js', 'js/store.js', 'js/texts.js', 'js/ranks.js', 'js/sound.js', 'js/fire.js', 'js/flight.js', 'js/combat.js', 'js/candy.js', 'vendor/three.module.min.js',
  ...['barlow-condensed-latin-700', 'barlow-condensed-latin-800', 'barlow-condensed-latin-ext-700', 'barlow-condensed-latin-ext-800',
    'barlow-latin-500', 'barlow-latin-700', 'barlow-latin-ext-500', 'barlow-latin-ext-700'].map((f) => `fonts/${f}-normal.woff2`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('ridici-vez-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
