/* =========================================================
   BRIKONOID — funcionamiento sin conexión
   Este archivo es un "ayudante" que el navegador deja instalado en el móvil.
   Guarda una copia del juego para que se pueda abrir sin internet.

   Cómo decide qué enseñar:
   1. Si hay internet, pide la versión más reciente y actualiza su copia.
   2. Si no hay internet, usa la copia guardada.
   ========================================================= */

const COPIA = 'brikonoid-v1';

// Todo lo que el juego necesita para funcionar sin conexión.
const ARCHIVOS = [
  './',
  'index.html',
  'style.css',
  'game.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

// Al instalarse: guarda una copia de todos los archivos.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(COPIA)
      .then((copia) => copia.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

// Al activarse: borra copias de versiones antiguas y empieza a trabajar ya.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(nombres.filter((n) => n !== COPIA).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

// Cada vez que el juego pide un archivo: primero internet, y si falla, la copia.
self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  if (new URL(peticion.url).origin !== self.location.origin) return;

  evento.respondWith(
    fetch(peticion)
      .then((respuesta) => {
        if (respuesta.ok) {
          const duplicado = respuesta.clone();
          caches.open(COPIA).then((copia) => copia.put(peticion, duplicado));
        }
        return respuesta;
      })
      .catch(() =>
        caches.match(peticion, { ignoreSearch: true }).then((guardado) => {
          if (guardado) return guardado;
          // Sin internet y sin copia: si se pedía la página, se enseña el juego; si no, falla sin más.
          return peticion.mode === 'navigate' ? caches.match('index.html') : Response.error();
        })
      )
  );
});
