// Hors connexion : on essaie toujours le réseau, et on garde une copie des fichiers de l'app.
const N = 'usmplus-9', F = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'chrome-angle.webp?v=3', 'chrome-boule.webp', 'chrome-schema.webp', 'chrome-schema-face.webp', 'chrome-poignee.webp', 'chrome-pied.webp', 'chrome-pied-angle.webp', 'chrome-connecteur.webp'];
let lent = 0;
self.addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('usmplus-') && x !== N).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !/fonts\.g/.test(u.host))) return;
  // les photos (boules, pieds, serrures) ne changent pas de contenu sans changer de nom : la copie d'abord, sans attendre le réseau
  if (u.origin === location.origin && /\.webp$/.test(u.pathname)) return e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(c => c || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(N).then(x => x.put(e.request, k)); } return r; })));
  // « no-cache » : sans ça, le téléphone garde les fichiers 10 minutes et montre l'ancienne version
  const net = u.origin === location.origin ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request);
  // réseau trop lent (3 s) : on ouvre avec la copie, le téléchargement continue derrière ; ensuite on n'attend plus pendant une minute
  const kept = () => caches.match(e.request, { ignoreSearch: true }), slow = new Promise(r => { const t = setTimeout(() => { lent = Date.now(); kept().then(c => c && r(c)); }, Date.now() - lent < 60000 ? 250 : 3000); net.then(() => clearTimeout(t), () => clearTimeout(t)); });
  e.respondWith(Promise.race([slow, net.then(r => { if (r.ok) { const k = r.clone(); caches.open(N).then(c => c.put(e.request, k)); } return r; }).catch(() => kept().then(c => c || Response.error()))]));
});
