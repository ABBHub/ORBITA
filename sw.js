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
  // outros domínios (servidor de avisos) passam direto, sem cache
  if (new URL(req.url).origin !== self.location.origin) return;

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

/* Notificações: o servidor de avisos manda um push vazio no minuto do aviso. O título e o texto
   estão no IndexedDB "orbita-avisos", gravado pelo app. O iPhone exige mostrar uma notificação a cada push. */
function abrirAvisos() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open("orbita-avisos", 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains("alertas")) db.createObjectStore("alertas", { keyPath: "id" }); if (!db.objectStoreNames.contains("mostrados")) db.createObjectStore("mostrados", { keyPath: "id" }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}
const tudo = st => new Promise((ok, erro) => { const r = st.getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => erro(r.error); });
async function avisosDevidos(agora) {
  const db = await abrirAvisos();
  const tx = db.transaction(["alertas", "mostrados"], "readwrite");
  const [alertas, mostrados] = await Promise.all([tudo(tx.objectStore("alertas")), tudo(tx.objectStore("mostrados"))]);
  const ja = new Set(mostrados.map(m => m.id));
  const devidos = alertas.filter(a => a.quando <= agora + 90000 && a.quando >= agora - 3 * 3600000 && !ja.has(a.id));
  devidos.forEach(a => tx.objectStore("mostrados").put({ id: a.id, em: agora }));
  mostrados.filter(m => m.em < agora - 3 * 86400000).forEach(m => tx.objectStore("mostrados").delete(m.id));
  await new Promise(ok => { tx.oncomplete = ok; tx.onerror = ok; });
  db.close();
  return devidos;
}
self.addEventListener("push", e => {
  e.waitUntil((async () => {
    let lista = [];
    try { lista = await avisosDevidos(Date.now()); } catch (_) {}
    if (!lista.length) return self.registration.showNotification("órbita", { body: "Você tem um aviso. Toque para abrir o app.", tag: "orbita-aviso", icon: "icon-192.png" });
    for (const a of lista) await self.registration.showNotification(a.titulo, { body: a.corpo, tag: a.id, icon: "icon-192.png" });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("./")));
});
