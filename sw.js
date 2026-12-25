// Hors connexion : on essaie toujours le réseau, et on garde une copie des fichiers de l'app.
const N = 'usmplus-10', F = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'chrome-angle.webp?v=3', 'chrome-boule.webp', 'boule-f.webp', 'boule-fd.webp', 'boule-fh.webp', 'boule-fhd.webp', 'boule-a.webp', 'boule-ad.webp', 'boule-ah.webp', 'boule-ahd.webp', 'chrome-poignee.webp', 'chrome-pied.webp', 'chrome-pied-angle.webp', 'chrome-connecteur.webp'];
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
  // La copie forme un tout : si la page demande le fichier d'une autre version (?v=…), on ne mélange pas, on attend le réseau
  const v = u.searchParams.get('v'), autre = u.origin === location.origin && v && /\.(js|css)$/.test(u.pathname) && N !== 'usmplus-' + v;
  const kept = () => caches.match(e.request, { ignoreSearch: true }), secours = r => kept().then(c => c || r || Response.error());
  // réseau trop lent (3 s) : on ouvre avec la copie ; ensuite on n'attend plus pendant une minute
  const slow = new Promise(r => { if (autre) return; const t = setTimeout(() => { lent = Date.now(); kept().then(c => c && r(c)); }, Date.now() - lent < 60000 ? 250 : 3000); net.then(() => clearTimeout(t), () => clearTimeout(t)); });
  // Les fichiers de l'app viennent de l'installation, tous de la même version ; seules les polices s'ajoutent ici. Site en panne : la copie
  e.respondWith(Promise.race([slow, net.then(r => { if (u.origin !== location.origin && r.ok) { const k = r.clone(); caches.open(N).then(c => c.put(e.request, k)); } return r.ok || r.type === 'opaque' || u.origin !== location.origin ? r : secours(r); }).catch(() => secours())]));
});
