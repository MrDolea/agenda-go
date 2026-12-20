// Guarda la app para poder abrirla sin conexión. La red va siempre primero: con conexión nunca se sirve una versión vieja.
// shortcut: la red no tiene tope de tiempo; con cobertura muy mala la app tarda en abrir. Añadir un tope si llega a molestar.
const CACHE = 'agenda-go';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  // Solo los archivos de la propia app; eventos, iconos y tipografía van por su camino normal.
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
        }
        return res;
      })
      .catch(async () => (await caches.match(request, { ignoreSearch: true })) || Response.error()),
  );
});
