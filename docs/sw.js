// Service worker de Nino :
// 1) cache hors ligne (« cache d'abord ») de tous les fichiers de l'application, modèles compris ;
// 2) ajoute les en-têtes COOP/COEP pour activer l'isolation (WebAssembly multi-fil) sur un hébergement statique.
// Il ne voit passer que des fichiers de l'application : aucune voix ni aucun texte de l'enfant n'est envoyé.
const CACHE = 'nino-v4';
const CORE = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

function isolate(res) {
  if (!res || res.type === 'opaque' || res.status === 0) return res;
  const h = new Headers(res.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // rien d'externe n'est géré (ni envoyé)
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? './index.html' : url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
    let res = await cache.match(key, { ignoreSearch: true });
    if (!res) {
      try {
        res = await fetch(req.mode === 'navigate' ? './index.html' : req);
        if (res.ok && res.status === 200) await cache.put(key, res.clone());
      } catch (err) {
        return new Response('Hors ligne et fichier absent du cache', { status: 503 });
      }
    }
    return isolate(res);
  })());
});

// Mise en cache complète à la demande de la page (après le premier chargement) + bilan.
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'precache') return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = await (await fetch('./precache.json', { cache: 'no-store' })).json();
    let have = 0, bytes = 0;
    for (const f of list.files) {
      const key = new URL(f.path, self.registration.scope).pathname;
      if (await cache.match(key)) { have++; continue; }
      try { const r = await fetch(f.path); if (r.ok) { await cache.put(key, r); have++; bytes += f.size; } } catch { /* réessaiera plus tard */ }
      if (have % 20 === 0) e.source?.postMessage({ type: 'precache-progress', have, total: list.files.length });
    }
    e.source?.postMessage({ type: 'precache-done', have, total: list.files.length, totalBytes: list.totalBytes });
  })());
});
