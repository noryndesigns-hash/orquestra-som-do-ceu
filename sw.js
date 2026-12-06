/* Service worker: guarda só a "casca" do app para abrir rápido e mostrar a tela mesmo sem internet.
   Dados e login (Supabase) NUNCA passam pelo cache: sempre vão direto à rede. */
const V = 'gdi-v3', SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './fundo-aniversario.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || /\.supabase\.(co|in)$/.test(u.hostname) || u.pathname.endsWith('/config.js')) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(x => { const c = x.clone(); caches.open(V).then(h => h.put('./index.html', c)); return x; }).catch(() => caches.match('./index.html')));
    return;
  }
  if (u.origin === location.origin || /(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(h => {
      const n = fetch(r).then(x => { if (x.ok) { const c = x.clone(); caches.open(V).then(k => k.put(r, c)); } return x; }).catch(() => h);
      return h || n;
    }));
  }
});
