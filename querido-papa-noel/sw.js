/* Querido Papá Noel: guarda el juego en el móvil para jugar sin conexión.
   Con conexión, siempre intenta traer la última versión publicada; sin ella, usa la guardada.
   No hace falta tocar este archivo al publicar una versión nueva del juego. */
const CACHE = 'querido-papa-noel';
const CORE = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    // solo borra cachés antiguas de este juego: otros juegos del estudio comparten dirección
    .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE + '-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Primero la red (con un límite de espera) y, si falla, lo guardado.
function networkFirst(req) {
  return caches.open(CACHE).then(cache => new Promise(resolve => {
    let done = false;
    const fallback = () => cache.match(req, { ignoreSearch: true })
      .then(r => r || cache.match('./index.html'));
    const timer = setTimeout(() => { if (!done) { done = true; fallback().then(resolve); } }, 4000);
    // por dirección y no por petición: así vale también al abrir el juego desde el icono
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      if (!done) { done = true; clearTimeout(timer); resolve(res); }
    }).catch(() => { if (!done) { done = true; clearTimeout(timer); fallback().then(resolve); } });
  }));
}

// Primero lo guardado (tipografías e iconos cambian poco).
function cacheFirst(req) {
  return caches.open(CACHE).then(cache => cache.match(req).then(hit => hit || fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  }).catch(() => hit)));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(url.pathname.includes('/icons/') ? cacheFirst(req) : networkFirst(req));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req));
  }
});
