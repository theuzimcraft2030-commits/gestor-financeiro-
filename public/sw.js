/* Gestor do Casal: service worker. Só guarda a "casca" do app (HTML, ícones).
   Nunca guarda nada de /api: os dados do cofre sempre vêm da nuvem, criptografados. */
const CACHE = "gestor-casal-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put("/", c)); } return res; }).catch(() => caches.match("/")));
    return;
  }
  if (SHELL.includes(u.pathname)) e.respondWith(caches.match(r).then(hit => hit || fetch(r)));
});
