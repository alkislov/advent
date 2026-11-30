// Офлайн-кэш. Работает только в собранной версии: scripts/build.mjs подставляет версию и список файлов.
// Страница и тексты — сначала из сети (чтобы правки доходили сразу), без сети — из кэша.
// Остальное (стили, скрипты с ?v=, шрифты, картинки, фото) — сначала из кэша.
const CACHE = 'advent-faff2583';
const PRECACHE = ["./","index.html","favicon.svg?v=faff2583","icons/apple-touch-icon.png?v=faff2583","styles.css?v=faff2583","vendor/icons.js?v=faff2583","vendor/motion.js?v=faff2583","content.js?v=faff2583","unlock.js?v=faff2583","app.js?v=faff2583","finale.js?v=faff2583","favicon.svg","fonts/Allo-subset.woff2","fonts/roboto-cyrillic.woff2","fonts/roboto-latin.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","manifest.webmanifest"];
const NETWORK_TIMEOUT = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('advent-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = request.mode === 'navigate' || url.pathname.endsWith('/content.js');
  event.respondWith(fresh ? networkFirst(request) : cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT));
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  const response = await Promise.race([network.catch(() => undefined), timeout]);
  return response ?? (await cache.match(request, { ignoreSearch: request.mode === 'navigate' })) ?? network;
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}
