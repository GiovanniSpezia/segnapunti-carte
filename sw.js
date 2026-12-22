/* Copia del sito sul telefono, così il segnapunti si apre anche senza internet.
   - Pagine, stili e codice del sito: prima prova internet (massimo 3 secondi) e aggiorna la copia;
     se non c'è rete, o è troppo lenta, usa la copia salvata.
   - Caratteri di Google e libreria del QR: dalla copia, se c'è; altrimenti da internet, e li salva.
   - Il server della diretta non passa di qui: senza internet la diretta semplicemente non va. */
const CACHE = 'segnapunti-v1';
const FILES = [
  './', 'index.html', 'cirulla.html', 'briscola.html',
  'css/stile.css', 'css/cirulla.css', 'css/briscola.css',
  'js/app.js', 'js/cirulla.js', 'js/briscola.js'
];
const EXTERNAL = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('segnapunti-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* la pagina senza parametri (?g=scopa, ?nc=…): una sola copia per pagina */
const keyOf = req => { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; };

async function fromNetwork(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then(r => { if (r.ok) cache.put(keyOf(req), r.clone()); return r; });
  const slow = new Promise(res => setTimeout(res, 3000));
  try {
    const r = await Promise.race([net, slow]);
    if (r) return r;
  } catch (e) {}
  const copy = await cache.match(keyOf(req));
  if (copy) { net.catch(() => {}); return copy; }
  return net; /* nessuna copia: si aspetta internet */
}

async function fromCache(req) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(req.url);
  if (copy) return copy;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') cache.put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin && u.pathname.startsWith(new URL('./', location.href).pathname)) e.respondWith(fromNetwork(req));
  else if (EXTERNAL.test(req.url)) e.respondWith(fromCache(req));
});
