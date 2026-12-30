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
test('un tube fendu ou un pied d’angle remplacent la pièce qui manque', () => {
  const f = C.fit({ 't|750|': 4, 's|pied': 4 }, { 't|750|': 3, 't|750|trou': 2, 's|pied': 1, 's|pied-angle': 2 });
  assert.deepEqual(f.lack, { 's|pied': 1 }); assert.equal(f.parts['t|750|trou'], 1); assert.equal(f.left['t|750|trou'], 1);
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
    const r = C.suggest(S.libre).list; assert.ok(r.length > 20);
    for (const i of r) { assert.equal(C.sum(C.calc(i.plan)), C.sum(i.parts)); for (const k in i.parts) assert.ok(i.parts[k] <= (S.libre[k] || 0) + (i.lack[k] || 0), k); }
    const left = { ...S.libre }, c = C.clearOut(S.libre); assert.ok(c.list.length > 1); for (const i of c.list) for (const k in i.parts) assert.ok((left[k] -= i.parts[k]) >= 0, k);
  });
}
test('caissons à tiroirs reconnus par leur nom', () => {
  assert.deepEqual(C.objet('Inos C4 (5) noir'), { type: 'tiroirs', n: 5, col: 'Noir' }); assert.equal(C.objet('Inos C4 gris clair').col, 'Gris clair'); assert.equal(C.objet('Inos C4 (2) noir').n, 2); assert.deepEqual(C.objet('Inos 25 X 35 X 10'), { type: 'feutre', haut: 10, col: 'Anthracite', couvercle: true }); assert.ok(!/NaN|undefined/.test(C.drawObjet(C.objet('Inos 25 X 35 X 10'), { w: 150, h: 150, ech: true }))); for (const n of ['Martini Glas', 'Nuancier', 'Chiffon', 'Inos C4 (2) noir', 'Inos 25 X 35 X 10']) { assert.ok(!/NaN|undefined/.test(C.drawObjet(C.objet(n), { w: 150, h: 150, ech: true })), n); assert.ok(C.hautObjet(C.objet(n), { w: 150, h: 150 }) > 0, n); } assert.equal(C.objet('Tote bag'), null);
  assert.ok(!/NaN|undefined/.test(C.drawObjet(C.objet('Inos C4 (5) noir'), { w: 150, h: 150 })));
});
test('tailles de panneaux et de portes', () => {
  const p = C.sizes(), d = C.sizes('porte');
  assert.equal(p.length, 39); assert.equal(new Set(p.map(x => x.split('|').sort().join())).size, 39);
  for (const x of ['20|25', '20|75', '25|27.5', '27.5|75', '10|25', '50|75']) assert.ok(p.includes(x), x);
  for (const x of ['75|75', '20|27.5', '27.5|27.5', '10|10', '15|17.5', '17.5|20', '20|20', '17.5|27.5']) assert.ok(!p.includes(x), x);
  assert.deepEqual(d, ['17.5|50', '17.5|75', '25|50', '25|75', '35|35', '35|39.5', '35|50', '35|75', '39.5|50', '39.5|75']);
  assert.equal(C.sizes('plateau').length, 6); assert.ok(C.sizes('plateau').every(x => p.includes(x)));
  assert.equal(C.sizes('troué').length, 9); assert.ok(C.sizes('troué').every(x => p.includes(x)));
  const pl = { cols: [75], rows: [17.5], D: 35, faces: {} }; assert.ok(C.faceOk(pl, 'h:0:0', 'troué')); assert.ok(!C.faceOk(pl, 'b:0:0', 'troué')); assert.ok(C.faceOk(pl, 'b:0:0'));
  assert.ok(C.doorOk(75, 35)); assert.ok(!C.doorOk(35, 75)); assert.ok(!C.doorOk(35, 39.5));
});
test('la liste suit le dessin en gardant les ajustements', () => {
  const p = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'b:0:0': 'Blanc', 'h:0:0': 'Blanc', 'h:0:1': 'Blanc' } }, k = v => C.panelId ? 'p|Blanc|35|75|' + v : '';
  const parts = C.add(C.calc(p), { 's|connecteur-boules': 1 }); parts['s|pied-angle'] = parts['s|pied']; delete parts['s|pied']; parts[k('')]--; parts[k('troué')] = 1;
  const q = JSON.parse(JSON.stringify(p)); delete q.faces['b:0:0'];
  assert.deepEqual(C.suivre(parts, p, p), {});
  assert.deepEqual(C.suivre(parts, p, q), { [k('')]: -1 });
  q.faces = {}; assert.deepEqual(C.suivre(parts, p, q), { [k('')]: -2, [k('troué')]: -1 });
  const g = { ...p, rows: [35, 35] }, d = C.suivre(parts, p, g); assert.deepEqual(C.clean(C.add(C.calc(p), d)), C.calc(g));
});
test('boules enlevées à la main', () => {
  const p = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: {} }, a = C.calc(p);
  const b = C.calc({ ...p, hide: ['s:0:1:0'] }); assert.equal(b['s|boule'], a['s|boule'] - 1); assert.equal(b['s|pied'], a['s|pied']); assert.equal(b['t|750|'], a['t|750|']);
  assert.equal(C.calc({ ...p, hide: ['s:0:0:0'] })['s|pied'], a['s|pied'] - 1);
  assert.deepEqual(C.tidy({ libre: {}, meubles: [{ id: 'x', nom: 'x', parts: {}, plan: { ...p, hide: ['s:0:1:0'] } }], projets: [] }).meubles[0].plan.hide, ['s:0:1:0']);
});
test('fond de 35 posé en bas', () => {
  const p = { cols: [75], rows: [50], D: 35, off: {}, hide: [], faces: { 'b:0:0': 'Blanc|bas' } };
  assert.equal(C.calc(p)['p|Blanc|35|75|'], 1); assert.ok(C.faceOk(p, 'b:0:0', 'bas')); assert.ok(!C.faceOk({ ...p, rows: [35] }, 'b:0:0', 'bas')); assert.ok(!C.faceOk(p, 'h:0:0', 'bas'));
});
test('panneaux plante', () => {
  assert.deepEqual(C.sizes('plante').map(s => C.pots(...s.split('|').reverse()).length), [1, 2, 3, 3, 4]); for (const s of C.sizes('plante')) { const [b, a] = s.split('|').map(Number), l = C.pots(a, b);
    for (const [x, y] of l) assert.ok(x >= 12.5 && y >= 12.5 && x <= a - 12.5 && y <= b - 12.5, s); l.forEach((p, i) => l.slice(i + 1).forEach(q => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 21, s))); }
  const p = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'f:0:0': 'Blanc|plante', 'v:0:0': 'Blanc|plante' } }; assert.ok(['h:0:0', 'v:0:0', 'b:0:0', 'f:0:0'].every(k => C.faceOk(p, k, 'plante')));
  assert.equal(C.calc(p)['p|Blanc|35|75|plante'], 1); assert.equal(C.name('p|Blanc|35|75|plante'), 'Panneau plante 35 × 75, blanc');
});
test('panneaux en verre', () => {
  assert.equal(C.sizes('', C.VERRE).length, 12); assert.ok(!C.COLORS[C.VERRE]); assert.equal(C.name('p|Verre|35|75|'), 'Panneau en verre 35 × 75');
  const p = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'b:0:0': 'Verre', 'v:0:0': 'Verre' } }; assert.equal(C.calc(p)['p|Verre|35|75|'], 1); assert.equal(C.calc(p)['p|Verre|35|35|'], 1);
  assert.ok(C.faceOk(p, 'b:0:0', '', C.VERRE)); assert.ok(!C.faceOk(p, 'b:0:0', 'troué', C.VERRE)); assert.ok(!C.faceOk({ ...p, rows: [17.5] }, 'b:0:0', '', C.VERRE));
  assert.deepEqual(C.tidy({ libre: { 'p|Verre|35|75|': 2 }, meubles: [{ id: 'x', nom: 'x', parts: {}, plan: p }], projets: [] }).meubles[0].plan.faces, p.faces);
  const st = { 's|boule': 60, 's|pied': 20, 's|connecteur': 200, 't|350|': 40, 't|750|': 40, 'p|Noir|35|75|': 12, 'p|Noir|35|35|': 8 }, idees = x => C.suggest(x, {}).list.map(i => [i.plan, i.parts]);
  const avec = idees({ ...st, 'p|Verre|35|75|': 20, 'p|Verre|35|35|': 20 }); assert.ok(avec.length); assert.deepEqual(avec, idees(st));
  assert.equal(C.tidy({ libre: { 'p|Verre|35|75|': 2 }, meubles: [], projets: [] }).libre['p|Verre|35|75|'], 2); assert.ok(C.sorted(['p|Verre|35|35|', 'p|Noir|35|75|', 'a|Chiffon'])[1].includes('Verre'));
});
test('portes en verre', () => {
  const P = (w, h) => ({ cols: [w], rows: [h], D: 35, off: {}, hide: [], faces: { 'f:0:0': 'Verre|porte' } }), ok = (w, h, k = 'f:0:0') => C.faceOk(P(w, h), k, 'porte', C.VERRE);
  for (const [w, h] of [[75, 50], [50, 50], [39.5, 50], [75, 35], [50, 35], [39.5, 35], [35, 35], [75, 25], [50, 25], [39.5, 25], [35, 25], [25, 25]]) assert.ok(ok(w, h), w + 'x' + h);
  for (const [w, h] of [[35, 50], [50, 39.5], [25, 35], [75, 17.5]]) assert.ok(!ok(w, h), w + 'x' + h);
  assert.ok(!ok(75, 35, 'b:0:0')); assert.equal(C.sizes('porte', C.VERRE).length, 12);
  assert.equal(C.name('p|Verre|35|75|porte'), 'Porte en verre 35 × 75'); assert.equal(C.calc(P(75, 35))['p|Verre|35|75|porte'], 1); assert.equal(C.kind('porte'), 1); assert.deepEqual(C.sorted(['tiroir', 'tablette', 'plateau', 'porte', 'plante', 'troué', ''].map(v => `p|Blanc|35|${v === 'tiroir' ? '39.5' : 75}|${v}`)).map(i => i.split('|')[4]), ['', 'troué', 'plante', 'porte', 'plateau', 'tablette', 'tiroir']);
  assert.deepEqual(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: P(75, 35) }] }).projets[0].plan.faces, P(75, 35).faces);
});
test('grille officielle des panneaux (39 tailles) et des portes (10)', () => {
  const tout = [10, 15, 17.5, 20, 25, 27.5, 35, 39.5, 50, 75], cinq = [25, 35, 39.5, 50, 75], G = { 10: cinq, 15: cinq, 17.5: cinq, 20: cinq, 27.5: cinq, 25: tout, 35: tout, 39.5: tout, 50: tout, 75: tout.filter(x => x !== 75) };
  for (const h of tout) for (const l of tout) assert.equal(C.panelOk(l, h), G[h].includes(l), `${l} x ${h}`);
  assert.equal(C.sizes('').length, 39); const D = { 17.5: [50, 75], 25: [50, 75], 35: [35, 39.5, 50, 75], 39.5: [50, 75] };
  for (const h of tout) for (const l of tout) assert.equal(C.doorOk(l, h), (D[h] || []).includes(l), `porte ${l} x ${h}`);
});
test('tubes fendus : cinq longueurs', () => { assert.deepEqual(C.FENDUS, [750, 500, 395, 350, 250]); assert.ok(C.FENDUS.every(l => C.TUBES.includes(l))); });
test('plateaux coulissants dans le dessin', () => {
  const plan = (f, x = {}) => ({ cols: [75], rows: [35, 17.5], D: 35, off: {}, hide: [], faces: f, ...x }), k = 'p|Blanc|35|75|plateau', B = 'Blanc|plateau', deux = plan({ 'p:0:0:0': B, 'p:0:0:2': B, 'p:0:1:0': B });
  assert.equal(C.calc(deux)[k], 3); assert.equal(C.calc(plan({ 'p:0:1:2': B }))[k], undefined); assert.equal(C.calc({ ...deux, off: { '0:0': 1 } })[k], 1);
  assert.ok(C.faceOk(deux, 'p:0:0:1', 'plateau', 'Blanc')); for (const [a, b, c] of [['p:0:1:1', 'plateau', 'Blanc'], ['p:0:0:0', '', 'Blanc'], ['p:0:0:0', 'plateau', C.VERRE]]) assert.ok(!C.faceOk(deux, a, b, c));
  assert.ok(!C.faceOk(plan({}, { cols: [35] }), 'p:0:0:0', 'plateau', 'Blanc'));
  // déjà dans la liste : poser le plateau ne change rien, un de plus est ajouté, en enlever un le retire
  assert.deepEqual(C.suivre({ [k]: 2 }, plan({}), plan({ 'p:0:0:0': B })), {}); assert.deepEqual(C.suivre({ [k]: 2 }, plan({}), deux), { [k]: 1 }); assert.deepEqual(C.suivre({}, plan({}), deux), { [k]: 3 }); assert.deepEqual(C.suivre({ [k]: 3 }, deux, plan({})), { [k]: -3 });
  const d = C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: deux }] }).projets[0].plan; assert.deepEqual(d.faces, deux.faces);
  assert.ok(C.draw(deux, { w: 300, h: 200 }).svg.length > C.draw(plan({}), { w: 300, h: 200 }).svg.length); assert.ok(!/NaN/.test(C.draw(deux, { w: 300, h: 200 }).svg));
});
test('plateau de 35 posé devant dans une case de 50 (Bureau)', () => {
  const plan = f => ({ cols: [35, 75], rows: [35, 17.5, 17.5], D: 50, off: {}, hide: [], faces: f }), a = plan({ 'p:1:2:0': 'Blanc|plateau avant' }), k = 'p|Blanc|35|75|plateau';
  assert.deepEqual([C.calc(a)[k], C.calc(a)['p|Blanc|50|75|plateau']], [1, undefined]); assert.deepEqual(C.suivre({ [k]: 1 }, plan({}), a), {});
  assert.ok(C.faceOk(a, 'p:1:2:0', 'plateau avant', 'Blanc')); assert.ok(!C.faceOk(a, 'p:0:2:0', 'plateau avant', 'Blanc')); assert.ok(!C.faceOk({ ...a, D: 35 }, 'p:1:2:0', 'plateau avant', 'Blanc'));
  assert.deepEqual(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: a }] }).projets[0].plan.faces, a.faces); assert.notEqual(C.draw(a, { w: 300, h: 200 }).svg, C.draw(plan({ 'p:1:2:0': 'Blanc|plateau' }), { w: 300, h: 200 }).svg);
});
test('tablettes intermédiaires : tailles du catalogue, métal et verre', () => {
  assert.deepEqual(C.sizes('plateau'), ['35|39.5', '35|50', '35|75', '39.5|50', '50|50', '50|75']);
  assert.deepEqual(C.sizes('tablette', 'Blanc'), ['25|75', '35|50', '35|75', '50|50', '50|75']); assert.deepEqual(C.sizes('tablette', C.VERRE), ['25|50', '25|75', '35|35', '35|39.5', '35|50', '35|75', '39.5|50', '50|50', '50|75']);
  const P = (l, p, f = {}) => ({ cols: [l], rows: [35], D: p, off: {}, hide: [], faces: f }), ok = (l, p, c) => C.faceOk(P(l, p), 'p:0:0:1', 'tablette', c);
  for (const [l, p, m, v] of [[75, 50, 1, 1], [75, 35, 1, 1], [75, 25, 1, 1], [50, 50, 1, 1], [50, 35, 1, 1], [50, 25, 0, 1], [39.5, 50, 0, 1], [39.5, 35, 0, 1], [35, 35, 0, 1], [35, 50, 0, 0], [35, 75, 0, 0]]) { assert.equal(ok(l, p, 'Blanc'), !!m, `métal ${l}x${p}`); assert.equal(ok(l, p, C.VERRE), !!v, `verre ${l}x${p}`); }
  assert.ok(!C.faceOk(P(35, 50), 'p:0:0:0', 'plateau', 'Blanc')); assert.equal(C.name('p|Blanc|35|75|tablette'), 'Tablette 35 × 75, blanc'); assert.equal(C.name('p|Verre|35|75|tablette'), 'Tablette en verre 35 × 75');
  const f = { 'p:0:0:0': 'Blanc|tablette', 'p:0:0:2': 'Verre|tablette' }, q = C.calc(P(75, 35, f)); assert.equal(q['p|Blanc|35|75|tablette'], 1); assert.equal(q['p|Verre|35|75|tablette'], 1);
  assert.deepEqual(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: P(75, 35, f) }] }).projets[0].plan.faces, f); assert.ok(!/NaN|undefined/.test(C.draw(P(75, 35, f), { w: 300, h: 200 }).svg));
});
test('écarts entre liste et dessin', () => {
  const plan = { cols: [35], rows: [35], D: 35, off: {}, hide: [], faces: { 'h:0:0': 'Blanc', 'h:0:1': 'Blanc', 'v:0:0': 'Blanc|intérieur' } }, k = 'p|Blanc|35|35|', c = C.calc(plan), e = x => C.ecarts({ ...c, ...x }, plan);
  assert.deepEqual(e({}), { nombre: [], type: [] }); assert.deepEqual(e({ 't|350|': 10, 't|350|trou': 2, 's|pied': 0, 's|connecteur-boule': 3, 'a|Chiffon': 1, [k]: 1, [k + 'abîmé']: 1 }), { nombre: [], type: [] });
  assert.deepEqual(e({ 's|boule': 7 }).nombre, [['s|boule', 7, 8]]); assert.deepEqual(e({ [k]: 0, [k + 'troué']: 2 }), { nombre: [], type: [[k + 'troué', 2, 0]] }); assert.deepEqual(e({ [k]: 3 }), { nombre: [[k, 3, 2]], type: [] });
  // Penderie double : 6 normaux + 2 troués dans la liste, 6 normaux dessinés → seuls les troués ressortent
  assert.deepEqual(e({ [k + 'troué']: 2 }), { nombre: [[k + 'troué', 2, 0]], type: [] });
  assert.deepEqual(e({ 'p|Blanc|35|75|plateau': 1 }).nombre, [['p|Blanc|35|75|plateau', 1, 0]]);
});
test('tringle de penderie, sous une plaque seulement', () => {
  const p = (x = {}) => ({ cols: [75, 35], rows: [35, 66], D: 35, off: {}, hide: [], faces: { 'h:0:2': 'Blanc', 'h:1:2': 'Blanc' }, ...x }), a = C.calc(p()), b = C.calc(p({ tringles: ['0:1'] }));
  assert.equal(b['s|support-penderie'], 1); assert.equal(b['t|750|'], a['t|750|'] + 1); assert.equal(b['s|connecteur'], a['s|connecteur']);
  for (const x of [{ faces: {} }, { faces: { 'h:0:2': 'Verre' } }, { off: { '0:1': 1 } }, { rows: [35, 17.5] }, { cols: [] }]) assert.deepEqual(C.tringles(p({ tringles: ['0:1'], ...x })), []);
  assert.deepEqual(C.suivre({}, p(), p({ tringles: ['1:1'] })), { 's|support-penderie': 1, 't|350|': 1 }); assert.deepEqual(C.suivre({ 's|support-penderie': 1, 't|350|': 9 }, p({ tringles: ['1:1'] }), p()), { 's|support-penderie': -1, 't|350|': -1 });
  const d = C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: p({ tringles: ['0:1', 5, 'x'] }) }] }).projets[0].plan; assert.deepEqual(d.tringles, ['0:1']);
  const v = C.draw(p({ tringles: ['0:1'] }), { w: 300, h: 200 }).svg; assert.ok(!/NaN|undefined/.test(v)); assert.notEqual(v, C.draw(p(), { w: 300, h: 200 }).svg);
});
test('pièces à chercher : manque des projets réuni, et liste en plus', () => {
  const S = { libre: { 's|boule': 3 }, meubles: [], projets: [{ id: 'a', nom: 'A', plan: null, fixe: { 's|boule': 5, 't|350|': 2 } }, { id: 'b', nom: 'B', plan: null, fixe: { 's|boule': 4 } }], cherche: { 's|boule': 3, 'a|Lampe': 1 } };
  assert.deepEqual(C.manques(S), { 's|boule': { n: 6, pour: [['A', 2], ['B', 4]] }, 't|350|': { n: 2, pour: [['A', 2]] } });
  // 6 boules reçues : les projets d'abord, la liste en plus ne bouge pas ; 8 reçues : 2 de moins à chercher
  assert.deepEqual(C.recu(S, [{ id: 's|boule', n: 6 }]).cherche, S.cherche); assert.deepEqual(C.recu(S, [{ id: 's|boule', n: 8 }]).cherche, { 's|boule': 1, 'a|Lampe': 1 }); assert.deepEqual(C.recu(S, [{ id: 's|boule', n: 5 }, { id: 's|boule', n: 5 }]), { libre: { 's|boule': 13 }, cherche: { 'a|Lampe': 1 } });
  assert.deepEqual(C.tidy({ ...S, cherche: { 's|boule': 2, x: 1, 't|350|': -1, 'p|Noir|35|35|': 'a' } }).cherche, { 's|boule': 2 }); assert.equal('cherche' in C.tidy({ libre: {}, meubles: [], projets: [] }), false);
});
test('meubles démontés : comptés une seule fois, avant de réserver le stock', () => {
  const X = { id: 'x', nom: 'X', parts: { 's|boule': 12 } }, P = (id, dem) => ({ id, nom: id, plan: null, fixe: { 's|boule': 8 }, demonte: dem }), S = (libre, ...projets) => ({ libre: { 's|boule': libre }, meubles: [X], projets });
  const deux = S(0, P('a', ['x']), P('b', ['x'])); assert.equal(C.manques(deux)['s|boule'].n, 4); assert.deepEqual(C.projectState(deux, 'a').lack, {}); assert.deepEqual(C.projectState(deux, 'b').lack, { 's|boule': 4 });
  assert.deepEqual(C.manques(S(8, P('a', ['x']), P('b', []))), {}); assert.deepEqual(C.projectState(S(4, P('a', ['x']), P('b', [])), 'b').attend, { 's|boule': 4 });   // b attend que x soit démonté pour a
  assert.deepEqual(C.dispo(S(8, P('a', ['x']), P('b', []))).have, { 's|boule': 4 }); assert.equal(C.projectState(S(0), 'z'), null);
});
test('enlever un tube quand la liste a des fendus', () => { const p = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: {} }; assert.deepEqual(C.suivre({ 't|750|trou': 4 }, p, { ...p, hide: ['w:0:0:0'] }), { 't|750|trou': -1 }); assert.deepEqual(C.suivre({ 't|750|': 1, 't|750|trou': 4 }, p, { ...p, hide: ['w:0:0:0', 'w:0:0:1'] }), { 't|750|': -1, 't|750|trou': -1 }); });
test('Soft Panel : tailles, places, duo retourné', () => {
  const G = 'Soft vert', p = (x = {}) => ({ cols: [75, 39.5], rows: [35, 17.5], D: 50, off: {}, hide: [], faces: {}, ...x }), ok = (k, v = 'diagonal') => C.faceOk(p(), k, v, G);
  assert.equal(Object.keys(C.SOFT).length, 6); assert.deepEqual(C.sizes('rond', G), ['35|35', '35|50', '35|75']);
  for (const k of ['f:0:0', 'b:0:0', 'v:0:0', 'v:1:0']) assert.ok(ok(k), k); for (const k of ['h:0:0', 'f:1:0', 'f:0:1', 'v:0:1', 'p:0:0:0']) assert.ok(!ok(k), k); assert.ok(!ok('f:0:0', '')); assert.ok(!ok('f:0:0', 'porte'));
  const pl = p({ faces: { 'f:0:0': G + '|lisse', 'b:0:0': G + '|vertical', 'v:0:0': G + '|rond' } }), c = C.calc(pl); assert.equal(c['p|Soft vert|35|75|vertical'], 2); assert.equal(c['p|Soft vert|35|50|rond'], 1);
  assert.equal(C.name('p|Soft vert|35|75|vertical'), 'Soft Panel duo 35 × 75, vert / vert clair'); assert.equal(C.name('p|Soft gris foncé|35|35|rond'), 'Soft Panel 35 × 35, gris foncé, rond');
  assert.deepEqual(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: { ...pl, faces: { ...pl.faces, 'v:1:0': 'Soft vert|n importe' } } }] }).projets[0].plan.faces, pl.faces); assert.ok(!/NaN|undefined/.test(C.draw(pl, { w: 300, h: 200 }).svg));
  const st = { 's|boule': 60, 's|pied': 20, 's|connecteur': 200, 't|350|': 40, 't|750|': 40, 'p|Noir|35|75|': 12, 'p|Noir|35|35|': 8 }, idees = x => C.suggest(x, {}).list.map(i => [i.plan, i.parts]); assert.deepEqual(idees({ ...st, 'p|Soft vert|35|75|rond': 20 }), idees(st));
});
test('roulettes : à la place des pieds, avec ou sans frein', () => {
  const p = { cols: [75, 50], rows: [35], D: 35, off: {}, hide: [], faces: {} }, n = (roues, x = {}) => { const c = C.calc({ ...p, ...x, roues }); return [c['s|pied'] || 0, c['s|roulette'] || 0, c['s|roulette-frein'] || 0]; };
  assert.deepEqual([n(), n('libre'), n('avant'), n('frein'), n('n importe')], [[6, 0, 0], [0, 6, 0], [0, 3, 3], [0, 0, 6], [6, 0, 0]]); assert.deepEqual(n('avant', { hide: ['s:0:0:0'] }), [0, 3, 2]);
  assert.deepEqual(C.suivre({ 's|pied': 2, 's|pied-angle': 4 }, p, { ...p, roues: 'avant' }), { 's|roulette': 3, 's|roulette-frein': 3, 's|pied': -2, 's|pied-angle': -4 });
  const t = r => C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: { ...p, roues: r } }] }).projets[0].plan.roues; assert.equal(t('avant'), 'avant'); assert.equal(t('x'), undefined);
  const e = C.ecarts({ ...C.calc({ ...p, roues: 'frein' }) }, p); assert.deepEqual(e, { nombre: [], type: [] });
  const s = C.draw({ ...p, roues: 'avant' }, { w: 300, h: 200, feet: [0, 0, 3, 3] }).svg; assert.ok(!/NaN|undefined/.test(s)); assert.equal(s.split('matrix(').length - 1, 6); assert.equal(C.name('s|roulette-frein'), 'Roulette avec frein');
  const st = { 's|boule': 60, 's|connecteur': 200, 't|350|': 40, 't|750|': 40, 'p|Noir|35|75|': 12, 'p|Noir|35|35|': 8, 's|roulette': 9 }; assert.ok(C.suggest(st, {}).list.every(i => !i.parts['s|roulette']));
});
test('pots de fleur : seulement dans un panneau plante à plat, avec la place dessous', () => {
  const F = 'Vert|plante', p = (x = {}) => ({ cols: [75], rows: [35, 35], D: 35, off: {}, hide: [], faces: { 'h:0:0': F, 'h:0:1': F, 'h:0:2': F }, pots: { '0:0:0': 'terracotta', '0:1:0': 'terracotta', '0:1:2': 'basalte', '0:1:3': 'basalte', '0:2:1': 'basalte', '0:2:0': 'rose' }, ...x }), n = x => { const c = C.calc(p(x)); return [c['s|pot-terracotta'] || 0, c['s|pot-basalte'] || 0]; };
  assert.deepEqual(n(), [1, 2]); assert.deepEqual(n({ rows: [15, 35] }), [0, 1]); assert.deepEqual(n({ faces: { 'h:0:1': 'Vert', 'h:0:2': F } }), [0, 1]);
  assert.deepEqual(n({ faces: { 'h:0:1': F, 'h:0:2': F, 'p:0:0:0': 'Vert|plateau' } }), [0, 1]); assert.deepEqual(n({ off: { '0:1': 1 } }), [1, 1]);
  for (const x of [p(), p({ off: { '0:0': 1 } })]) assert.ok(!/NaN|undefined/.test(C.draw(x, { w: 300, h: 200 }).svg));
  const t = C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: p({ pots: { '0:1:0': 'basalte', x: 'basalte', '0:1:1': 'toString' } }) }] }).projets[0].plan.pots; assert.deepEqual(t, { '0:1:0': 'basalte' });
  assert.deepEqual(C.suivre({}, p({ pots: {} }), p({ pots: { '0:2:0': 'basalte' } })), { 's|pot-basalte': 1 }); assert.equal(C.name('s|pot-basalte'), 'Pot basalte');
});
test('portes ouvertes : dessin seulement, toutes les ouvertures', () => {
  const p = { cols: [75, 50], rows: [35, 35], D: 35, off: {}, hide: [], faces: { 'f:0:0': 'Rouge|porte', 'f:1:1': 'Verre|porte', 'f:0:1': 'Rouge', 'b:0:0': 'Rouge' } };
  assert.deepEqual(C.portes(p).sort(), ['f:0:0', 'f:1:1']); const avant = JSON.stringify(p), d = ouvert => C.draw(p, { w: 350, h: 240, feet: [6, 0], clic: true, ouvert }), a = d({});
  for (const x of [0, .1, .5, .9, 1]) { const o = d({ 'f:0:0': x, 'f:1:1': x, 'f:0:1': 1 }); assert.ok(!/NaN|undefined|Infinity/.test(o.svg + o.pos(350, 240))); assert.ok(o.k <= a.k && o.gw <= 351 && o.gh <= 241); }
  assert.equal(JSON.stringify(p), avant); assert.ok(!C.draw(p, { w: 350, h: 240 }).svg.includes('data-a'));
});
test('porte coulissante : une porte, un plateau et un jeu de fixations', () => {
  const p = (x = {}) => ({ cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'f:0:0': 'Rouge|coulissante' }, ...x }), c = x => Object.fromEntries(Object.entries(C.calc(p(x))).filter(([i]) => i[0] === 'p' || /fixation/.test(i)));
  assert.deepEqual(c(), { 'p|Rouge|35|75|porte': 1, 's|fixation-coulissante': 1, 'p|Rouge|35|75|plateau': 1 });
  assert.deepEqual(c({ faces: { 'f:0:0': 'Rouge|coulissante', 'p:0:0:2': 'Blanc|plateau' } }), { 'p|Rouge|35|75|porte': 1, 's|fixation-coulissante': 1, 'p|Blanc|35|75|plateau': 1 });
  assert.equal(c({ rows: [17.5], D: 50 })['p|Rouge|50|75|plateau'], 1);
  const ok = (w, h, D, v = 'coulissante', col = 'Rouge') => C.faceOk(p({ cols: [w], rows: [h], D }), 'f:0:0', v, col), t = [];
  for (const w of [35, 39.5, 50, 75]) for (const h of [17.5, 25, 35, 39.5]) if (ok(w, h, 35)) t.push(w + 'x' + h);
  assert.deepEqual(t, ['39.5x35', '50x17.5', '50x25', '50x35', '50x39.5', '75x17.5', '75x25', '75x35', '75x39.5']); assert.ok(!ok(75, 35, 25)); assert.ok(!ok(75, 35, 75)); assert.ok(!ok(75, 35, 35, 'coulissante', 'Verre')); assert.ok(!C.faceOk(p(), 'b:0:0', 'coulissante', 'Rouge'));
  assert.deepEqual(C.suivre({ 'p|Rouge|35|75|porte': 1 }, p({ faces: { 'f:0:0': 'Rouge|porte' } }), p()), { 's|fixation-coulissante': 1, 'p|Rouge|35|75|plateau': 1 });
  for (const h of [17.5, 25, 35]) for (const x of [0, .3, 1]) { const o = C.draw(p({ rows: [h, 35] }), { w: 350, h: 240, clic: true, ouvert: { 'f:0:0': x } }); assert.ok(!/NaN|undefined|Infinity/.test(o.svg)); assert.ok(o.gw <= 351 && o.gh <= 241); }
  assert.equal(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: p() }] }).projets[0].plan.faces['f:0:0'], 'Rouge|coulissante');
});
test('plateaux seuls : lesquels sortent, et le dessin tient dans son cadre', () => {
  const p = { cols: [75, 50], rows: [35, 35], D: 50, off: {}, hide: [], faces: { 'p:0:0:0': 'Rouge|plateau', 'p:0:0:2': 'Rouge|plateau avant', 'p:1:0:1': 'Rouge|tablette', 'f:1:1': 'Rouge|porte', 'p:1:1:0': 'Bleu|plateau', 'f:0:1': 'Rouge|coulissante', 'p:0:1:2': 'Bleu|plateau' } };
  assert.deepEqual(C.tiroirs(p).sort(), ['p:0:0:0', 'p:0:0:2', 'p:1:1:0']); assert.deepEqual(C.tiroirs({ ...p, faces: { ...p.faces, 'f:0:0': 'Rouge' } }), ['p:1:1:0']);
  for (const x of [0, .4, 1]) { const o = C.draw(p, { w: 350, h: 240, clic: true, ouvert: Object.fromEntries([...C.tiroirs(p), ...C.portes(p)].map(k => [k, x])) }); assert.ok(!/NaN|undefined|Infinity/.test(o.svg)); assert.ok(o.gw <= 351 && o.gh <= 241); }
});
test('porte escamotable : deux tailles, une porte à elle et un mécanisme', () => {
  const E = 'Rouge|porte escamotable', p = (x = {}) => ({ cols: [75], rows: [35, 35], D: 35, off: {}, hide: [], faces: { 'f:0:0': E, 'h:0:1': 'Rouge' }, ...x }), ok = (w, h, D, k = 'f:0:0') => C.faceOk({ cols: [w], rows: [h], D, off: {}, hide: [], faces: {} }, k, 'porte escamotable', 'Rouge'), c = C.calc(p()), t = [];
  assert.equal(c['p|Rouge|35|75|porte escamotable'], 1); assert.equal(c['s|mecanisme-escamotable'], 1); assert.equal(C.name('p|Rouge|35|75|porte escamotable'), 'Porte 35 × 75 escamotable, rouge');
  for (const w of [35, 39.5, 50, 75]) for (const h of [17.5, 25, 35, 39.5, 50]) for (const D of [25, 35, 50, 75]) if (ok(w, h, D)) t.push([w, h, D].join('x')); assert.deepEqual(t, ['50x35x35', '50x35x50', '75x35x35', '75x35x50']); assert.ok(!ok(75, 35, 35, 'b:0:0'));
  assert.deepEqual(C.sizes('porte escamotable', 'Rouge'), ['35|50', '35|75']); assert.ok(!C.tringleOk(p(), 0, 0)); assert.ok(C.tringleOk(p({ faces: { 'h:0:1': 'Rouge' } }), 0, 0)); assert.ok(!C.potOk(p({ faces: { 'f:0:0': E, 'h:0:1': 'Rouge|plante' } }), 0, 1));
  for (const x of [0, .2, .55, .8, 1]) { const o = C.draw(p(), { w: 350, h: 240, clic: true, ouvert: { 'f:0:0': x } }); assert.ok(!/NaN|undefined|Infinity/.test(o.svg)); assert.ok(o.gw <= 351 && o.gh <= 241); }
  assert.equal(C.tidy({ libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: p() }] }).projets[0].plan.faces['f:0:0'], E);
});
test('mécanisme de porte abattante : dans les meubles, pas dans les projets', () => {
  const p = (x = {}) => ({ cols: [75, 75], rows: [35], D: 35, off: {}, hide: [], faces: { 'f:0:0': 'Rouge|porte', 'f:1:0': 'Rouge|porte' }, ...x }), M = C.MECA;
  assert.equal(C.calc(p())[M], undefined); assert.equal(C.calcMeuble(p())[M], 2); assert.equal(C.calcMeuble(p({ faces: { 'f:0:0': 'Rouge|coulissante', 'f:1:0': 'Rouge|porte escamotable' } }))[M], undefined); assert.equal(C.calcMeuble(p({ faces: { 'f:0:0': 'Verre|porte' } }))[M], undefined);
  assert.equal(C.abattantes({ 'p|Rouge|35|75|porte': 3, 's|fixation-coulissante': 1, 'p|Verre|35|75|porte': 2, 'p|Rouge|35|75|porte escamotable': 1 }), 2);
  const un = p({ faces: { 'f:0:0': 'Rouge|porte', 'f:1:0': 'Rouge|coulissante' } }), l = C.calcMeuble(p()); assert.equal(C.suivre(l, p(), un, true, true)[M], -1); assert.equal(C.suivre(l, p(), un)[M], undefined);
  assert.deepEqual(C.ecarts(l, p(), true), { nombre: [], type: [] }); assert.deepEqual(C.ecarts(C.calc(p()), p()), { nombre: [], type: [] });
});

test('mécanisme de porte abattante : il tient à tous les angles, et n\'apparaît que porte ouverte', () => {
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); let avant = -99;
  for (let i = 0; i <= 90; i++) { const { P, F, B } = C.brasPose(i * Math.PI / 180);
    assert.ok(Math.abs(d(P, B) - C.BRAS.bielle) < 1e-6, 'bielle à ' + i); assert.ok(Math.abs(d(F, B) - C.BRAS.levier) < 1e-6, 'levier à ' + i);
    assert.ok(B[0] > avant, 'le levier avance toujours'); avant = B[0]; }   // donc les ressorts se tendent en ouvrant
  const p = v => ({ cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'f:0:0': v } }), svg = (v, o) => C.draw(p(v), { w: 300, h: 300, ouvert: { 'f:0:0': o } }).svg.split('#u-bras').length;
  assert.equal(svg('Blanc|porte', 0), 1); assert.ok(svg('Blanc|porte', .5) > 1); assert.ok(!/NaN|undefined/.test(C.draw(p('Blanc|porte'), { w: 300, h: 300, ouvert: { 'f:0:0': .01 } }).svg));
  assert.equal(svg('Verre|porte', 1), 1); assert.equal(svg('Blanc|coulissante', 1), 1); });

test('données abîmées : refusées ou nettoyées, jamais de panne', () => {
  const d = x => ({ v: 1, libre: {}, meubles: [], projets: [], ...x }), plan = { cols: [75], rows: [35], D: 35 };
  for (const x of [{ meubles: [null] }, { projets: [3] }, { projets: [{ fixe: { 't|750|': 'x' } }] }, { projets: [{ fixe: 3 }] }]) assert.ok(!C.valid(d(x)), JSON.stringify(x));
  for (const x of [{ projets: [{ demonte: 'abc' }] }, { projets: [{ demonte: {} }] }, { projets: [{ plan: { ...plan, hide: 'x' } }] }]) { const b = d(x); assert.ok(C.valid(b)); const t = C.tidy(b); assert.doesNotThrow(() => C.manques(t)); if (t.projets[0].plan) C.draw(t.projets[0].plan, { w: 100, h: 100 }); }
  const p = { ...plan, off: {}, hide: [], faces: {} }; assert.ok(!C.faceOk(p, 'h:0:0', 'diagonal', 'Blanc')); assert.ok(!C.faceOk(p, 'v:0:0', 'plateau', 'Blanc')); assert.ok(C.faceOk(p, 'v:0:0', 'intérieur', 'Blanc'));
});

test('tiroirs : largeur 39,5, profondeur 50, quatre hauteurs, seuls dans leur case', () => {
  const T = 'Blanc|tiroir', p = (x = {}) => ({ cols: [39.5], rows: [17.5, 35], D: 50, off: {}, hide: [], faces: { 'f:0:0': T, 'f:0:1': T, 'h:0:2': 'Blanc' }, ...x });
  const ok = (w, h, D, k = 'f:0:0', c = 'Blanc') => C.faceOk({ cols: [w], rows: [h], D, off: {}, hide: [], faces: {} }, k, 'tiroir', c);
  for (const h of [10, 17.5, 25, 35]) assert.ok(ok(39.5, h, 50)); for (const h of [15, 20, 39.5, 50]) assert.ok(!ok(39.5, h, 50));
  assert.ok(!ok(39.5, 25, 35)); assert.ok(!ok(35, 25, 50)); assert.ok(!ok(50, 25, 50)); assert.ok(!ok(39.5, 25, 50, 'b:0:0')); assert.ok(!ok(39.5, 25, 50, 'f:0:0', 'Verre')); assert.ok(!ok(39.5, 25, 50, 'f:0:0', 'Soft gris'));
  const c = C.calc(p()); assert.equal(c['p|Blanc|17.5|39.5|tiroir'], 1); assert.equal(c['p|Blanc|35|39.5|tiroir'], 1); assert.equal(C.calcMeuble(p())['s|mecanisme-abattante'], undefined);
  assert.deepEqual(C.sizes('tiroir', 'Blanc'), ['10|39.5', '17.5|39.5', '25|39.5', '35|39.5']); assert.equal(C.name('p|Blanc|17.5|39.5|tiroir'), 'Tiroir A6 17,5 × 39,5, blanc'); assert.equal(C.name('p|Noir|10|39.5|tiroir'), 'Petit tiroir 10 × 39,5, noir');
  assert.ok(!C.faceOk(p(), 'p:0:1:0', 'plateau', 'Blanc')); assert.ok(!C.tringleOk(p(), 0, 1)); assert.ok(!C.potOk(p({ faces: { 'f:0:1': T } }), 0, 2)); assert.ok(!C.potOk(p({ faces: { 'f:0:1': T } }), 0, 1));
  assert.deepEqual(C.portes(p()), ['f:0:0', 'f:0:1']); assert.deepEqual(C.ecarts(c, p()), { nombre: [], type: [] });
  // un tiroir remplace un panneau : la liste suit, sans prendre l'un pour l'autre
  assert.deepEqual(C.suivre({ 'p|Blanc|35|39.5|': 1, 'p|Blanc|35|39.5|tiroir': 1 }, p(), p({ faces: { 'f:0:0': T, 'f:0:1': 'Blanc', 'h:0:2': 'Blanc' } })), { 'p|Blanc|35|39.5|tiroir': -1, 'p|Blanc|35|39.5|': 1 });
  assert.ok(C.sorted(['p|Noir|10|35|', 'p|Blanc|35|39.5|tiroir', 'p|Blanc|39.5|75|porte'])[1].includes('tiroir'));
});

test('deux tiroirs côte à côte dans une case de 75 × 50 : deux pièces, deux ouvertures', () => {
  const p = (x = {}) => ({ cols: [75], rows: [17.5], D: 50, off: {}, hide: [], faces: { 'f:0:0': 'Blanc|tiroir' }, ...x });
  for (const h of [10, 17.5, 25, 35]) assert.ok(C.faceOk({ ...p(), rows: [h] }, 'f:0:0', 'tiroir', 'Blanc')); assert.ok(!C.faceOk(p({ D: 35 }), 'f:0:0', 'tiroir', 'Blanc'));
  assert.equal(C.calc(p())['p|Blanc|17.5|39.5|tiroir'], 2); assert.ok(!Object.keys(C.calc(p())).some(i => /75\|tiroir/.test(i)));
  assert.deepEqual(C.portes(p()), ['f:0:0', 'f:0:0:1']); assert.deepEqual(C.ecarts(C.calc(p()), p()), { nombre: [], type: [] });
  for (const o of [{}, { 'f:0:0': 1 }, { 'f:0:0:1': 1 }, { 'f:0:0': .4, 'f:0:0:1': 1 }]) { const s = C.draw(p(), { w: 300, h: 200, ouvert: o, clic: true }).svg; assert.ok(!/NaN|undefined/.test(s)); for (const i of ['f:0:0', 'f:0:0:1']) assert.ok(s.includes(`data-v="${i}"`)); }
});

test('tiroir plus bas que sa case : il pend en haut, garde sa hauteur dans la liste', () => {
  const p = (v, h = 35, x = {}) => ({ cols: [75], rows: [h], D: 50, off: {}, hide: [], faces: { 'f:0:0': 'Blanc|' + v }, ...x });
  assert.deepEqual(C.tiroirsDe(p('tiroir'), 'f:0:0'), ['tiroir petit', 'tiroir moyen', 'tiroir grand', 'tiroir']);
  assert.deepEqual(C.tiroirsDe(p('tiroir', 50), 'f:0:0'), ['tiroir petit', 'tiroir moyen', 'tiroir grand', 'tiroir haut']);
  assert.deepEqual(C.tiroirsDe(p('tiroir', 35, { D: 35 }), 'f:0:0'), []); assert.deepEqual(C.tiroirsDe(p('tiroir', 35, { cols: [50] }), 'f:0:0'), []);
  const ok = (v, h) => C.faceOk(p(v, h), 'f:0:0', v, 'Blanc'); assert.ok(ok('tiroir moyen', 35)); assert.ok(ok('tiroir moyen', 17.5)); assert.ok(!ok('tiroir grand', 17.5)); assert.ok(!ok('tiroir', 50)); assert.ok(!ok('tiroir douze', 35)); assert.ok(!ok('tiroir x', 35));
  assert.deepEqual(Object.entries(C.calc(p('tiroir moyen'))).filter(([i]) => /tiroir/.test(i)), [['p|Blanc|17.5|39.5|tiroir', 2]]);
  assert.equal(C.portes(p('tiroir moyen')).length, 2); assert.ok(!C.faceOk(p('tiroir moyen'), 'p:0:0:0', 'plateau', 'Blanc')); assert.deepEqual(C.ecarts(C.calc(p('tiroir moyen')), p('tiroir moyen')), { nombre: [], type: [] });
  // l'enregistrement et la synchro ne l'effacent pas
  for (const v of ['tiroir', 'tiroir petit', 'tiroir moyen', 'tiroir grand']) assert.equal(C.tidy({ v: 1, libre: {}, meubles: [], projets: [{ id: 'x', nom: 'x', plan: p(v) }] }).projets[0].plan.faces['f:0:0'], 'Blanc|' + v);
});

test('serre-livres : trois couleurs, une taille, rangé en dernier, jamais réclamé par le dessin', () => {
  const i = 'p|Noir|14.2|16|serre-livres'; assert.equal(C.panelId('Noir', 14.2, 16, C.SERRE), i); assert.deepEqual(C.sizes(C.SERRE, 'Noir'), ['14.2|16']); assert.equal(C.name(i), 'Serre-livres, noir');
  assert.equal(C.tidy({ libre: { [i]: 2 }, meubles: [], projets: [] }).libre[i], 2);
  assert.deepEqual(C.sorted([i, 'p|Noir|35|39.5|tiroir', 'p|Noir|50|75|']), ['p|Noir|50|75|', 'p|Noir|35|39.5|tiroir', i]);
  const pl = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'h:0:0': 'Noir' } }, l = C.calc(pl); assert.deepEqual(C.ecarts({ ...l, [i]: 2 }, pl), C.ecarts(l, pl));
});

test('Inos : chaque modèle proposé a son dessin, et les anciens noms restent reconnus', () => {
  for (const [n, ouvert] of [[2, false], [5, false], [5, true], [10, false], [10, true]]) for (const col of C.inosCol(n, ouvert)) { const o = C.objet(C.nomInos({ type: 'tiroirs', n, col, ouvert })); assert.deepEqual([o.n, o.col, !!o.ouvert], [n, col, ouvert]); assert.ok(!/NaN|undefined/.test(C.drawObjet(o, { w: 150, h: 150 }))); }
  for (const large of [25, 50]) for (const haut of [10, 20]) for (const col of ['Gris clair', 'Anthracite']) for (const couvercle of [true, false]) { const o = C.objet(C.nomInos({ type: 'feutre', large, haut, col, couvercle })); assert.deepEqual([o.large || 25, o.haut, o.col, o.couvercle], [large, haut, col, couvercle]); assert.ok(!/NaN|undefined/.test(C.drawObjet(o, { w: 150, h: 150 }))); }
  assert.deepEqual(C.objet('Inos C4 gris clair'), C.objet('Inos C4 (5) gris clair')); assert.deepEqual(C.objet('Inos 25 X 35 X 10'), C.objet('Inos 25 x 35 x 10 anthracite')); assert.equal(C.inosCol(5, false).length, 16); assert.equal(C.name('a|Inos C4 gris clair'), 'Inos C4 (5) gris clair'); assert.equal(C.name('a|Inos C4 (2) noir'), 'Inos C4 (2) noir');
  assert.equal(C.objet('Inos C4 (2 ouvert) noir'), null); assert.equal(C.tidy({ libre: { 'a|Inos C4 (5 ouvert) noir': 2 }, meubles: [], projets: [] }).libre['a|Inos C4 (5 ouvert) noir'], 2);
});

test('taille : largeur et profondeur de boule à boule, hauteur depuis le sol, pieds ou roulettes compris', () => {
  const t = (cols, rows, D, plus = {}, parts) => { const d = C.horsTout({ cols, rows, D, off: {}, hide: [], faces: {}, ...plus }, parts); return [d.W, d.D, d.H]; };
  assert.deepEqual(t([75, 75], [35, 35], 35), [152.3, 37.3, 74]);                        // buffet : 74 de haut chez Smow
  assert.deepEqual(t([75], [15], 35, { roues: 'libre' }), [77.3, 37.3, 23]);             // caisson à roulettes : 23 de haut chez Smow
  assert.deepEqual(t([39.5], [17.5, 17.5, 17.5], 50, { roues: 'avant' }), [41.8, 52.3, 60.5]);
  // la liste de pièces du meuble passe avant le plan
  assert.deepEqual(t([75], [35], 35, {}, { 's|boule': 8 }), [77.3, 37.3, 37.3]);         // sans pieds : rien en plus
  assert.deepEqual(t([75], [35], 35, {}, { 's|pied': 4 }), [77.3, 37.3, 39]);
  assert.deepEqual(t([75], [35], 35, {}, { 's|pied-angle': 4 }), [77.3, 37.3, 39]);
  assert.deepEqual(t([75], [35], 35, {}, { 's|roulette': 2, 's|roulette-frein': 2 }), [77.3, 37.3, 43]);
  assert.deepEqual(t([35], [], 35, {}, {}), [37.3, 37.3, 2.3]);                          // un plateau seul
  assert.deepEqual(t([75, 50], [35], 35, { off: { '1:0': 1 } }), [77.3, 37.3, 39]);      // une colonne enlevée ne compte plus
  const S = { 's|pied': 40, 't|750|': 40, 't|350|': 60, 't|500|': 40, 's|boule': 60, 's|connecteur': 300, 'p|Blanc|35|75|': 20, 'p|Blanc|35|50|': 20, 'p|Blanc|35|35|': 20 }, l = C.suggest(S, { max: { W: 77.3, H: 75, D: 37.3 } }).list;
  assert.ok(l.length); for (const i of l) { const d = C.horsTout(i.plan); assert.ok(d.W <= 77.3 && d.H <= 75 && d.D <= 37.3, JSON.stringify(d)); }
});

test('meubles imaginés (repartir à 0) : gardés, nettoyés, et sans effet sur les vrais projets', () => {
  const plan = { cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'h:0:0': 'Blanc' } }, d = { v: 1, libre: { 's|boule': 4 }, meubles: [], projets: [{ id: 'p1', nom: 'A', plan }] };
  const t = C.tidy({ ...d, futurs: [{ id: 'z1', nom: 'Salon', plan }, { id: 'z2', nom: 'Sans dessin' }, null] });
  assert.deepEqual(t.futurs.map(x => x.nom), ['Salon']); assert.equal(C.tidy(d).futurs, undefined); assert.deepEqual(C.manques(t), C.manques(C.tidy(d)));
});

test('règle USM : un panneau intérieur debout entre deux cases, et nulle part ailleurs par défaut', () => {
  const P = { cols: [75, 50], rows: [35, 35], D: 35, off: { '1:1': 1 }, hide: [], faces: { 'v:0:0': 'Blanc', 'v:1:0': 'Blanc', 'v:1:1': 'Rouge', 'v:2:0': 'Blanc', 'h:0:1': 'Blanc' } };
  assert.deepEqual(C.cloisons(P), ['v:1:0']); assert.ok(!C.entreDeux(P, 'h:0:1') && !C.entreDeux(P, 'v:1:1') && !C.entreDeux(P, 'v:0:0'));
  let m = C.accorde(P, []); assert.equal(P.faces['v:1:0'], 'Blanc|intérieur'); assert.equal(P.faces['v:1:1'], 'Rouge'); assert.equal(P.faces['h:0:1'], 'Blanc');
  P.off = {}; m = C.accorde(P, m); assert.equal(P.faces['v:1:1'], 'Rouge|intérieur'); P.off = { '1:0': 1 }; m = C.accorde(P, m); assert.equal(P.faces['v:1:0'], 'Blanc');
  P.faces['v:1:1'] = 'Blanc'; C.accorde(P, m); assert.equal(P.faces['v:1:1'], 'Blanc');   // choisi à la main : gardé
  const st = { 's|boule': 80, 's|pied': 40, 's|connecteur': 400, 't|350|': 80, 't|500|': 40, 't|750|': 60, 'p|Blanc|35|75|': 30, 'p|Blanc|35|50|': 30, 'p|Blanc|35|35|': 30 };
  for (const s of [st, { ...st, 'p|Blanc|35|35|intérieur': 9 }]) { const l = C.suggest(s, {}).list, v = l.flatMap(i => C.cloisons(i.plan).map(k => i.plan.faces[k]).filter(Boolean)); assert.ok(l.some(i => i.plan.cols.length > 1)); assert.ok(v.every(x => /\|intérieur$/.test(x))); assert.equal(v.length > 0, 'p|Blanc|35|35|intérieur' in s); }
});
