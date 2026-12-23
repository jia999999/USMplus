// Sauvegarde de l'app : un état unique, numéroté, protégé par mot de passe.
// GET /api/etat -> { rev, data }            PUT /api/etat { rev, data } -> { rev } ou 409 si un autre appareil a écrit entre-temps
// GET /api/versions -> { versions: [{ rev, date }] }   GET /api/etat?rev=12 -> une ancienne version
const MAX = 900_000, ESSAIS = 10, PAUSE = 15 * 60;   // 10 mots de passe faux, puis 15 minutes d'attente
const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
async function allowed(request, env) {
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Bearer ')) return false;
  let mdp; try { mdp = decodeURIComponent(h.slice(7)); } catch { return false; }   // l'app encode les accents
  const [a, b] = await Promise.all([hash(mdp), hash(env.MOT_DE_PASSE)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
let ready;
const schema = env => ready ||= env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS etat (rev INTEGER PRIMARY KEY, data TEXT NOT NULL, date TEXT NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS essais (qui TEXT PRIMARY KEY, n INTEGER NOT NULL, debut INTEGER NOT NULL)'),
]).catch(e => { ready = null; throw e; });
// L'adresse est gardée sous forme d'empreinte, jamais en clair
const who = async (request, env) => [...(await hash((request.headers.get('CF-Connecting-IP') || '?') + '|' + env.MOT_DE_PASSE)).slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin'), ok = origin && String(env.ORIGINES || '').split(',').map(s => s.trim()).includes(origin);
    const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: head });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    const url = new URL(request.url);
    if (url.pathname !== '/api/etat' && url.pathname !== '/api/versions') return out({ erreur: 'Introuvable' }, 404);
    if (!env.MOT_DE_PASSE) return out({ erreur: 'Le secret MOT_DE_PASSE n’est pas défini' }, 500);
    if (!request.headers.get('Authorization')) return out({ erreur: 'Mot de passe refusé' }, 401);
    try {
      await schema(env);
      const qui = await who(request, env), now = Math.floor(Date.now() / 1000), e = await env.DB.prepare('SELECT n, debut FROM essais WHERE qui = ?').bind(qui).first(), recent = e && now - e.debut < PAUSE;
      if (recent && e.n >= ESSAIS) return out({ erreur: 'Trop d’essais, réessaie dans 15 minutes' }, 429);
      if (!await allowed(request, env)) {
        await env.DB.prepare('INSERT INTO essais (qui, n, debut) VALUES (?1, 1, ?2) ON CONFLICT(qui) DO UPDATE SET n = ?3, debut = ?4').bind(qui, now, recent ? e.n + 1 : 1, recent ? e.debut : now).run();
        return out({ erreur: 'Mot de passe refusé' }, 401);
      }
      if (e) await env.DB.prepare('DELETE FROM essais WHERE qui = ?1 OR debut < ?2').bind(qui, now - 86400).run();
      const faible = env.MOT_DE_PASSE.length < 12 ? { faible: true } : {};   // l'app conseille d'en changer
      if (url.pathname === '/api/versions') {
        if (request.method !== 'GET') return out({ erreur: 'Méthode refusée' }, 405);
        const r = await env.DB.prepare('SELECT rev, date FROM etat ORDER BY rev DESC').all(); return out({ versions: r.results });
      }
      if (request.method === 'GET') {
        const v = url.searchParams.get('rev'); if (v !== null && !/^\d{1,9}$/.test(v)) return out({ erreur: 'Version invalide' }, 400);
        const r = v === null ? await env.DB.prepare('SELECT rev, data FROM etat ORDER BY rev DESC LIMIT 1').first() : await env.DB.prepare('SELECT rev, data FROM etat WHERE rev = ?').bind(+v).first();
        if (!r && v !== null) return out({ erreur: 'Cette version n’existe plus' }, 404);
        return out(r ? { rev: r.rev, data: JSON.parse(r.data), ...faible } : { rev: 0, data: null, ...faible });
      }
      if (request.method === 'PUT') {
        if (+request.headers.get('Content-Length') > MAX * 2) return out({ erreur: 'Données trop volumineuses' }, 413);
        const text = await request.text();
        if (text.length > MAX) return out({ erreur: 'Données trop volumineuses' }, 413);
        let b; try { b = JSON.parse(text); } catch { return out({ erreur: 'Données illisibles' }, 400); }
        if (!Number.isInteger(b?.rev) || b.rev < 0 || b.data?.v !== 1 || !b.data.libre) return out({ erreur: 'Données invalides' }, 400);
        // l'écriture ne passe que si personne n'a écrit depuis la version connue
        const w = await env.DB.prepare('INSERT INTO etat (rev, data, date) SELECT ?1 + 1, ?2, datetime(\'now\') WHERE COALESCE((SELECT MAX(rev) FROM etat), 0) = ?1').bind(b.rev, JSON.stringify(b.data)).run();
        if (!w.meta.changes) return out({ erreur: 'Une version plus récente existe' }, 409);
        // garde les 100 dernières versions, et en plus la dernière de chaque jour pendant 3 mois
        await env.DB.prepare('DELETE FROM etat WHERE rev <= ?1 AND rev NOT IN (SELECT MAX(rev) FROM etat WHERE date > datetime(\'now\', \'-90 days\') GROUP BY date(date))').bind(b.rev + 1 - 100).run();
        return out({ rev: b.rev + 1 });
      }
      return out({ erreur: 'Méthode refusée' }, 405);
    } catch (e) { console.error(e); return out({ erreur: 'Erreur de la base' }, 500); }
  },
};
