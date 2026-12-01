/* órbita service worker - network-first no HTML, cache-first nos assets.
   Na prática: você só substitui o index.html no servidor. Na próxima abertura
   com internet, o app pega a versão nova sozinho. Sem internet, ele serve a
   última versão salva em cache. Os dados ficam no localStorage, fora do cache,
   então atualizar NUNCA apaga seus dados.
   Você só precisa trocar CACHE (v2 -> v3...) se mudar os ÍCONES ou o MANIFESTO. */
const CACHE = "orbita-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-512-maskable.png",
  "./apple-touch-icon.png",
  "./favicon-32.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.map(k => (k === CACHE ? null : caches.delete(k)))))
      .then(() => self.clients.claim())
  );
});

function isDocument(req) {
  return req.mode === "navigation" || req.destination === "document";
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;

  // HTML / navegação: network-first (pega atualização sozinho), cai pro cache offline
  if (isDocument(req)) {
    e.respondWith(
      fetch(req).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE).then(c => { try { c.put(req, copy); } catch (_) {} });
        return resp;
      }).catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // demais assets (ícones, manifesto): cache-first
  e.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(resp => {
      const copy = resp.clone();
      caches.open(CACHE).then(c => { try { c.put(req, copy); } catch (_) {} });
      return resp;
    }).catch(() => undefined))
  );
});
