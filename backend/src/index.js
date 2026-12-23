// Sauvegarde de l'app : un état unique, numéroté, protégé par mot de passe.
// GET /api/etat -> { rev, data }   PUT /api/etat { rev, data } -> { rev } ou 409 si un autre appareil a écrit entre-temps
const MAX = 900_000;
const hash = t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
async function allowed(request, env) {
  const h = request.headers.get('Authorization') || '';
  if (!env.MOT_DE_PASSE || !h.startsWith('Bearer ')) return false;
  let mdp; try { mdp = decodeURIComponent(h.slice(7)); } catch { return false; }   // l'app encode les accents
  const [a, b] = (await Promise.all([hash(mdp), hash(env.MOT_DE_PASSE)])).map(x => new Uint8Array(x));
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
let ready;
const schema = env => ready ||= env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS etat (rev INTEGER PRIMARY KEY, data TEXT NOT NULL, date TEXT NOT NULL)'),
]).catch(e => { ready = null; throw e; });
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin'), ok = origin && String(env.ORIGINES || '').split(',').map(s => s.trim()).includes(origin);
    const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: head });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (new URL(request.url).pathname !== '/api/etat') return out({ erreur: 'Introuvable' }, 404);
    if (!env.MOT_DE_PASSE) return out({ erreur: 'Le secret MOT_DE_PASSE n’est pas défini' }, 500);
    if (!await allowed(request, env)) return out({ erreur: 'Mot de passe refusé' }, 401);
    try {
      await schema(env);
      if (request.method === 'GET') {
        const r = await env.DB.prepare('SELECT rev, data FROM etat ORDER BY rev DESC LIMIT 1').first();
        return out(r ? { rev: r.rev, data: JSON.parse(r.data) } : { rev: 0, data: null });
      }
      if (request.method === 'PUT') {
        const text = await request.text();
        if (text.length > MAX) return out({ erreur: 'Données trop volumineuses' }, 413);
        let b; try { b = JSON.parse(text); } catch { return out({ erreur: 'Données illisibles' }, 400); }
        if (!Number.isInteger(b.rev) || b.rev < 0 || b.data?.v !== 1 || !b.data.libre) return out({ erreur: 'Données invalides' }, 400);
        // l'écriture ne passe que si personne n'a écrit depuis la version connue
        const w = await env.DB.prepare('INSERT INTO etat (rev, data, date) SELECT ?1 + 1, ?2, datetime(\'now\') WHERE COALESCE((SELECT MAX(rev) FROM etat), 0) = ?1').bind(b.rev, JSON.stringify(b.data)).run();
        if (!w.meta.changes) return out({ erreur: 'Une version plus récente existe' }, 409);
        await env.DB.prepare('DELETE FROM etat WHERE rev <= ?').bind(b.rev + 1 - 100).run();   // garde les 100 dernières versions
        return out({ rev: b.rev + 1 });
      }
      return out({ erreur: 'Méthode refusée' }, 405);
    } catch (e) { console.error(e); return out({ erreur: 'Erreur de la base' }, 500); }
  },
};
