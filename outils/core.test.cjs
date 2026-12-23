const test = require('node:test'), assert = require('node:assert'), C = require('../core.js');
const file = process.env.INVENTAIRE, S = file && JSON.parse(require('fs').readFileSync(file));
const box = (W, D, rows) => ({ cols: [W], rows, D, off: {}, hide: [], faces: {} });
test('une case = 8 boules, 12 tubes, 24 connecteurs', () => {
  const c = C.calc(box(50, 35, [35]));
  assert.deepEqual([c['s|boule'], c['s|connecteur'], c['t|500|'], c['t|350|']], [8, 24, 4, 8]);
});
test('deux cases côte à côte partagent leurs pièces', () => {
  const c = C.calc({ ...box(35, 35, [35]), cols: [35, 35] });
  assert.deepEqual([c['s|boule'], c['t|350|'], c['s|pied']], [12, 20, 6]);
});
test('une case retirée enlève ses pièces', () => {
  const p = { ...box(35, 35, [35, 35]), cols: [35, 35], off: { '1:1': 1 } };
  assert.equal(C.calc(p)['s|boule'], 16);
});
test('un tube enlevé sort du calcul, sa boule aussi quand plus rien ne la tient', () => {
  const p = box(50, 35, [35]); p.hide = ['w:0:0:0']; const c = C.calc(p);
  assert.deepEqual([c['s|boule'], c['s|connecteur'], c['t|500|'], c['s|pied']], [8, 22, 3, 4]);
  p.hide = ['w:0:0:0', 'v:0:0:0', 'd:0:0']; const e = C.calc(p);
  assert.deepEqual([e['s|boule'], e['t|500|'], e['t|350|'], e['s|pied']], [7, 3, 6, 3]);
});
if (S) {
  test('fichier valide', () => assert.ok(C.valid(S)));
  test('le calcul retrouve boules, tubes et panneaux des meubles réels', () => {
    for (const m of S.meubles.filter(m => m.plan)) {
      const c = C.calc(m.plan), real = {}; for (const i in m.parts) { const p = C.parse(i); if (p.fam === 't') real[`t|${p.len}|`] = (real[`t|${p.len}|`] || 0) + m.parts[i]; }
      for (const i in { ...real, ...C.clean(Object.fromEntries(Object.entries(c).filter(([k]) => k[0] === 't'))) }) assert.equal(c[i], real[i], m.nom + ' ' + i);
      assert.ok(Math.abs(c['s|boule'] - m.parts['s|boule']) <= 1, m.nom);
    }
  });
  test('manques du tableau : 12 pour Bureau, puis Profondeur et Gonesse', () => {
    const l = i => C.projectState(S, i).lack;
    assert.deepEqual(l('p1'), { 't|175|': 7, 't|350|': 3, 't|500|': 2 });
    assert.deepEqual(l('p2'), { 't|175|': 6, 't|350|': 5, 't|500|': 2, 'p|Blanc|17.5|35|': 2, 'p|Blanc|17.5|50|': 2 });
    assert.deepEqual(l('p3'), { 't|350|': 14 });
  });
  test('idées : ce qui est annoncé faisable l’est vraiment', () => {
    const r = C.ideas(S.libre); assert.ok(r.length); for (const i of r) assert.deepEqual(C.lacking(C.calc(i.plan), S.libre), i.lack);
    console.log(r.map(i => [i.key, i.plan.cols.length, i.plan.rows.length, i.miss]));
  });
}
