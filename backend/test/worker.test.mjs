import test from 'node:test'; import assert from 'node:assert'; import { DatabaseSync } from 'node:sqlite'; import worker from '../src/index.js';
const db = new DatabaseSync(':memory:');
const st = (q, a = []) => ({ bind: (...x) => st(q, x), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(q).run(...a).changes) } }) });
export const env = { MOT_DE_PASSE: 'été 100% à la forêt', ORIGINES: 'https://jia999999.github.io', DB: { prepare: q => st(q), batch: l => Promise.all(l.map(s => s.run())) } };
const call = async (m, b, p = env.MOT_DE_PASSE, o = 'https://jia999999.github.io', u = '/api/etat', ip = '1.1.1.1') => { const r = await worker.fetch(new Request('https://x' + u, { method: m, headers: { Origin: o, 'CF-Connecting-IP': ip, ...(p ? { Authorization: 'Bearer ' + encodeURIComponent(p) } : {}) }, body: b && JSON.stringify(b) }), env); return { s: r.status, h: r.headers, j: await r.json() }; };
const data = { v: 1, libre: { 's|boule': 3 } };
test('refuse sans mot de passe ou avec un mauvais', async () => { assert.equal((await call('GET', null, '')).s, 401); assert.equal((await call('PUT', { rev: 0, data }, 'faux')).s, 401); });
test('écrit, relit, refuse une version dépassée', async () => {
  assert.equal((await call('GET')).j.rev, 0); assert.equal((await call('PUT', { rev: 0, data })).j.rev, 1);
  assert.deepEqual((await call('GET')).j, { rev: 1, data }); assert.equal((await call('PUT', { rev: 0, data })).s, 409); assert.equal((await call('PUT', { rev: 1, data })).j.rev, 2); });
test('refuse des données invalides et les autres sites', async () => { assert.equal((await call('PUT', { rev: 2, data: {} })).s, 400); assert.equal((await call('GET', null, env.MOT_DE_PASSE, 'https://autre.fr')).h.get('Access-Control-Allow-Origin'), null); });
test('garde 100 versions, plus la dernière de chaque jour', async () => {
  db.exec("UPDATE etat SET date = datetime('now', '-3 days') WHERE rev = 1; UPDATE etat SET date = datetime('now', '-200 days') WHERE rev = 2");
  for (let i = 2; i < 130; i++) await call('PUT', { rev: i, data }); const l = db.prepare('SELECT rev FROM etat ORDER BY rev').all().map(x => x.rev); assert.equal(l.length, 101); assert.equal(l[0], 1); assert.ok(!l.includes(2)); });
test('liste et relit les anciennes versions', async () => {
  const v = (await call('GET', null, undefined, undefined, '/api/versions')).j.versions; assert.equal(v[0].rev, 130); assert.equal((await call('GET', null, undefined, undefined, '/api/etat?rev=1')).j.rev, 1);
  assert.equal((await call('GET', null, undefined, undefined, '/api/etat?rev=2')).s, 404); assert.equal((await call('GET', null, undefined, undefined, '/api/etat?rev=1%20OR%201')).s, 400); assert.equal((await call('GET', null, 'faux', undefined, '/api/versions', '9.9.9.9')).s, 401); });
test('bloque après 10 mauvais mots de passe, sans gêner les autres adresses', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await call('GET', null, 'faux' + i, undefined, undefined, '6.6.6.6')).s, 401);
  assert.equal((await call('GET', null, env.MOT_DE_PASSE, undefined, undefined, '6.6.6.6')).s, 429); assert.equal((await call('GET')).s, 200);
  db.exec('UPDATE essais SET debut = debut - 1000'); assert.equal((await call('GET', null, env.MOT_DE_PASSE, undefined, undefined, '6.6.6.6')).s, 200);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM essais').all()).includes('6.6.6.6')); });
