'use strict';
{
const C = Core, $ = s => document.querySelector(s), KEY = 'boule', CFG = 'boule-serveur';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`, fr = C.fr, copy = o => JSON.parse(JSON.stringify(o));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const EMPTY = () => ({ v: 1, libre: {}, meubles: [], projets: [], journal: [] });

/* ---------- Données ---------- */
let L = load(KEY, null), S;
// données illisibles : on en garde une copie, et la version en ligne reprend la main
if (L && !C.valid(L.data)) { try { localStorage.setItem('boule-secours', localStorage.getItem(KEY)); } catch {} L = null; }
if (!L) L = { data: window.SEED ? copy(window.SEED) : EMPTY(), rev: 0, dirty: !!window.SEED };
S = L.data = C.tidy(L.data);
const META = n => document.querySelector(`meta[name="${n}"]`)?.content || '', API_URL = META('sauvegarde'), VERSION = META('version');
let undo = null, srv = load(CFG, null), status = '';
const U = { tab: 'pieces', sub: 'tubes', free: true, col: '', m: null, p: null, build: null, tray: [], qty: 1, type: '', maxi: {}, dem: '', prio: true,
  pick: { fam: 't', len: 350, trou: false, col: 'Blanc', size: '35|75', v: '', s: 'boule' } };
const firstM = () => (S.meubles.find(m => m.plan) || S.meubles[0])?.id;
U.m = firstM();
function save() { L = { data: S, rev: L.rev, dirty: true }; if (!keep(KEY, L)) toast('Impossible d’enregistrer sur cet appareil. Exporte une sauvegarde depuis les réglages.'); push(); }
// Toute modification passe ici : elle peut être annulée depuis le message affiché
function change(msg, fn) { const before = JSON.stringify(S); fn(); S.libre = Object.fromEntries(Object.entries(S.libre).map(([k, n]) => [k, Math.max(0, n)]));
  S.journal = [{ d: new Date().toISOString(), t: msg }, ...S.journal].slice(0, 100); undo = before; save(); render(); toast(msg, 'undo'); }
// La liste « À ranger » survit à une fermeture de l'app
const RECU = 'boule-reception', holdTray = () => keep(RECU, U.tray); { const l = load(RECU, []); if (Array.isArray(l)) U.tray = l.filter(r => r && typeof r.id === 'string' && Number.isInteger(r.n) && r.n > 0); }
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------- Corrections de dessins, appliquées une seule fois ---------- */
const FIXES = [
  // 1 : meuble 50 × 35 × 150 dessiné debout, en réalité couché (mêmes pièces)
  d => d.meubles.forEach(m => { const p = m.plan; if (p && p.D === 35 && '' + p.cols === '50' && '' + p.rows === '75,75' && !p.faces['f:0:0'])
    m.plan = { cols: [75, 75], rows: [50], D: 35, off: {}, hide: [], faces: { ...Object.fromEntries(['h:0:0', 'h:1:0', 'h:0:1', 'h:1:1'].map(k => [k, p.faces['v:0:0'] || 'Blanc'])), 'v:0:0': p.faces['h:0:0'] || 'Blanc', 'v:2:0': p.faces['h:0:0'] || 'Blanc' } }; }),
  // 2 : bureau 110 × 50 × 70, pas de tube en bas devant à la place des jambes (la liste des pièces en compte bien un de moins)
  d => d.projets.concat(d.meubles).forEach(m => { const p = m.plan, h = p && p.hide || []; if (p && '' + p.cols === '35,75' && p.D === 50 && h.includes('w:1:1:0') && h.includes('w:1:2:0') && !h.includes('w:1:0:0')) p.hide = [...h, 'w:1:0:0']; }),
  // 3 : ordre voulu dans « Tous à la même échelle » ; un nom inconnu se place avant les deux derniers
  d => { const o = ['bureau', 'meuble tele', 'penderie double', 'penderie simple', 'console entree', 'petit meuble entree', 'console vinyle', 'meuble salon', 'table basse', 'casier canape', 'cache pot', 'salle de bain', 'meuble cave', '', 'plateau', 'cuisine'],
    n = m => { const i = o.indexOf(m.nom.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')); return i < 0 ? 13 : i; }; d.meubles.sort((a, b) => n(a) - n(b)); },
  // 4 : Meuble Salon, fonds de 35 posés en bas de cases de 50 ; dessiné ici s'il ne l'était pas encore (la liste des pièces ne change pas)
  d => d.meubles.filter(m => /^meuble salon$/i.test(m.nom.trim())).forEach(m => { const B = 'Blanc', p = m.plan;
    if (!p) { m.plan = { cols: [75, 35, 75], rows: [50], D: 35, off: {}, hide: [], faces: Object.fromEntries([0, 1, 2].flatMap(c => [[`h:${c}:0`, B], [`h:${c}:1`, B], [`b:${c}:0`, B + '|bas']])) }; return; }
    for (const [c, r] of C.cells(p)) { const k = `b:${c}:${r}`; if (C.faceOk(p, k, 'bas')) p.faces[k] = (p.faces[k] || B).split('|')[0] + '|bas'; } }),
  // 5 : Bureau, plateau coulissant de 35 × 75 posé devant dans une case de 50 de profondeur (déjà dans la liste, qui ne change pas)
  d => d.projets.concat(d.meubles).forEach(m => { const p = m.plan, l = m.parts || m.fixe || {}, id = Object.keys(l).find(i => /\|35\|75\|plateau$/.test(i) && l[i]); if (!p || !id || '' + p.cols !== '35,75' || p.D !== 50) return;
    const mis = Object.keys(p.faces).filter(k => /^p:1:/.test(k) && /\|plateau$/.test(p.faces[k]));
    if (!mis.length) { if (!Object.keys(p.faces).some(k => k[0] === 'p')) p.faces[`p:1:${p.rows.length - 1}:0`] = id.split('|')[1] + '|plateau avant'; return; }
    // déjà placé à la main en 50 × 75 : il redevient le 35 × 75, sans pièce en plus
    for (const k of mis) { const c = p.faces[k].split('|')[0], g = `p|${c}|50|75|plateau`; p.faces[k] = c + '|plateau avant'; if (l[g] > 1) l[g]--; else delete l[g]; } }),
  // 6 : un mécanisme par porte abattante, dans chaque meuble monté (il y est déjà pour de vrai : rien ne sort du stock)
  d => d.meubles.forEach(m => { const n = C.abattantes(m.parts || {}); if (n > (m.parts?.[C.MECA] || 0)) m.parts = { ...m.parts, [C.MECA]: n }; }),
];
// À lancer sur des données à jour (après la synchronisation), pour ne pas créer deux versions différentes
function migrate() { const n = S.maj || 0; if (n >= FIXES.length || !hasData()) return; FIXES.slice(n).forEach(f => f(S)); S.maj = FIXES.length; save(); if (!U.build && !sheetOpen()) render(); else U.stale = true; }

/* ---------- Sauvegarde Cloudflare ---------- */
let timer, busy = false, weak = false;
const api = async (method, body, path = '/api/etat') => { const r = await fetch(srv.url + path, { method, signal: AbortSignal.timeout?.(20000), headers: { Authorization: 'Bearer ' + encodeURIComponent(srv.mdp), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok && r.status !== 409) { if (r.status === 401 || r.status === 429) srv.bad = true; throw new Error(r.status === 401 ? 'Mot de passe refusé' : j.erreur || 'Erreur ' + r.status); } return { code: r.status, ...j }; };
function push() { if (!srv) return; status = 'À enregistrer'; clearTimeout(timer); timer = setTimeout(sync, 700); warn(); }
async function sync(first) {
  if (!srv || busy || srv.bad && first !== true) return; busy = true; delete srv.bad; let again = false;
  try {
    const r = await api('GET'); weak = !!r.faible;
    if (r.data && !C.valid(r.data)) throw new Error('Données du serveur illisibles');
    if (!r.rev || (r.rev === L.rev && L.dirty)) {
      const sent = JSON.stringify(S), w = await api('PUT', { rev: r.rev || 0, data: S });
      if (w.code === 409) again = true; else { L.rev = w.rev; L.dirty = JSON.stringify(S) !== sent; again = L.dirty; keep(KEY, L); }
    } else if (r.rev !== L.rev) {
      if (!L.dirty || (first && !hasData())) take(r); else { busy = false; return conflict(r); }
    }
    status = 'Enregistré en ligne';
  } catch (e) { status = navigator.onLine === false ? 'Hors connexion, à enregistrer' : e.name === 'TypeError' || e.name === 'TimeoutError' || e.name === 'AbortError' ? 'Serveur injoignable' : e.message; if (first === true) { busy = false; throw new Error(status); } if (L.dirty && !srv.bad) { clearTimeout(timer); timer = setTimeout(sync, 30000); } }
  busy = false; if (again) push(); else if (status === 'Enregistré en ligne') migrate(); const s = $('#sync'); if (s) s.textContent = status; warn();
}
// Point orange sur les réglages quand rien n'est sauvegardé en ligne
const unsafe = () => !window.PREVIEW && (!srv || srv.bad || !/^(Enregistré en ligne|À enregistrer)?$/.test(status)), warn = () => { const e = $('[data-a=settings]'); if (e) e.classList.toggle('alerte', !!unsafe()); };
const hasData = () => S.meubles.length || S.projets.length || C.sum(S.libre);
function take(r) { S = C.tidy(r.data); L = { data: S, rev: r.rev, dirty: false }; undo = null; keep(KEY, L); if (!U.build && !sheetOpen()) render(); else U.stale = true; }
function conflict(r) { sheet(`<h2>Deux versions différentes</h2><p>Le stock a changé sur un autre appareil pendant que tu le modifiais ici. Laquelle veux-tu garder ?</p>
  <button class="btn big dark" data-a="keep-here">Celle de cet appareil</button><p></p><button class="btn big" data-a="keep-there">Celle en ligne</button>`); U.conf = r; }

/* ---------- Petits dessins ---------- */
// tube fendu : une fente à 60 mm de chaque bout (allongée pour rester lisible en petit), et deux petits trous au milieu du 750 seulement
const slots = (len, up) => [[62, 50], [len - 62, 50], ...(len >= 750 ? [[len / 2 - 40, 8], [len / 2 + 40, 8]] : [])].map(([x, l]) => `<i${l < 9 ? ' class="o"' : ''} style="${up ? 'top' : 'left'}:${(x - l / 2) / len * 100}%${l < 9 ? '' : `;${up ? 'height' : 'width'}:${l / len * 100}%`}"></i>`).join('');
const bar = (len, w, n = 1, fendu) => `<span class="bar${n ? '' : ' none'}" style="width:${Math.round(len / 750 * w)}px">${fendu ? slots(len) : ''}</span>`;
const pane = (id, k, txt = '', on) => { const p = C.parse(id), vitre = p.col === C.VERRE && p.v === 'porte', [H, W] = (vitre && p.a === 39.5 && p.b === 50 ? [p.b, p.a] : [p.a, p.b]).map(x => Math.round(x * k)), [bg, ink] = C.tint(p.col, p.v) || ['#ccc', '#17181a'], soft = C.SOFT[p.col];
  const rond = p.v === 'plante' ? ';background-image:' + C.pots(p.b, p.a).map(([x, y]) => { const r = 10.2 * k; return `radial-gradient(circle at ${(x * k).toFixed(1)}px ${(y * k).toFixed(1)}px,#dedcd6 ${(r - 1).toFixed(1)}px,#8f8c84 ${(r - .6).toFixed(1)}px,#8f8c84 ${r.toFixed(1)}px,transparent ${(r + .5).toFixed(1)}px)`; }).join() : '';
  return `<span class="pl${vitre ? ' vitre' : /porte/.test(p.v) ? ' porte' : /trou/.test(p.v) ? ' trou' : /^int/.test(p.v) ? ' inter' : ''}${soft ? ' soft-p' : ''}${p.col === C.VERRE ? ' verre' : ''}${on ? ' on' : ''}" style="width:${W}px;height:${H}px;background-color:${bg};color:${ink}${/porte/.test(p.v) && !vitre ? `;--s:${Math.max(5, 4.6 * k).toFixed(1)}px;--y:${(p.v === 'porte escamotable' ? H - Math.max(4, 4.8 * k) : Math.max(4, 4.8 * k)).toFixed(1)}px` : ''}${/trou|^int/.test(p.v) ? `;--trou:${ink === '#ffffff' ? '#dedcd6' : '#8f8c84'}` : ''}${rond}">${vitre ? `<svg width="${W}" height="${H}" fill="none" aria-hidden="true">${C.ferrure(W, H, k)}</svg>` : ''}${soft ? `<svg width="${W}" height="${H}" fill="none" aria-hidden="true">${C.rainures(p.b, p.a, p.v, (u, t) => [u * k, t * k], k)}</svg>` : ''}${(soft || /trou|plante/.test(p.v)) && txt !== '' ? `<span style="background:${bg}">${txt}</span>` : txt}</span>`; };
const objet = (id, w, h, pad, ech) => { const o = id[0] === 'a' && C.objet(id.slice(2)); const y = o && ech ? C.hautObjet(o, { w, h, pad }) : 0; return o ? `<svg class="obj" width="${w}" height="${h - y}" viewBox="0 ${y} ${w} ${h - y}" fill="none" aria-hidden="true">${C.drawObjet(o, { w, h, pad, ech })}</svg>` : ''; };
const thumb = (id, w = 74) => { const p = C.parse(id); return p.fam === 'a' ? objet(id, w * .8, w * .8, 2) : p.fam === 't' ? bar(p.len, w, 1, p.v) : p.fam === 'p' ? pane(id, w / 85) : p.fam === 's' && p.name !== 'boule' ? `<span class="ic">${ICON[p.name] || ''}</span>` : p.fam === 's' ? '<span class="ball"></span>' : ''; };
const feet = parts => ['pied', 'pied-angle', 'roulette', 'roulette-frein'].map(k => parts['s|' + k] || 0);
const drawing = (plan, w, h, o = {}) => { const d = C.draw(plan, { w, h, ...o }); return `<svg class="dr" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g transform="${d.pos(w, h)}">${d.svg}</g></svg>`; };
// Dessin dont les portes s'ouvrent au doigt. L'ouverture n'est pas enregistrée : changer de meuble referme tout
const OUV = { id: '', t: {}, vise: {}, vue: null, raf: 0 };
const avecPortes = (id, plan, w, h, o) => { if (OUV.id !== id) { cancelAnimationFrame(OUV.raf); Object.assign(OUV, { id, t: {}, vise: {}, raf: 0 }); } const po = C.portes(plan), ti = C.tiroirs(plan), l = [...po, ...ti]; OUV.liste = l; if (!l.length) { OUV.vue = null; return `<div class="portes">${drawing(plan, w, h, o)}</div>`; }
  OUV.vue = () => drawing(plan, w, h, { ...o, clic: true, ouvert: Object.fromEntries(Object.entries(OUV.t).map(([k, x]) => [k, x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2])) });
  return `<div class="portes">${OUV.vue()}</div><div class="row soft" style="font-size:14px;margin-top:6px"><span>${!ti.length ? 'Touche une porte pour l’ouvrir.' : !po.length ? 'Touche un plateau pour le sortir.' : 'Touche une porte ou un plateau.'}</span>${l.length > 1 ? `<button class="link" data-a="portes" style="font-size:14px">${toutes()}</button>` : ''}</div>`; };
const toutes = () => OUV.liste.every(k => OUV.vise[k]) ? 'Tout fermer' : 'Tout ouvrir';
// Images des dessins (boules, pieds, serrures) : une image recréée met un instant à s'afficher. Celles d'un écran qu'on quitte vont donc
// en réserve, déjà chargées, et le suivant s'en sert. La réserve est remplie une première fois au démarrage
const RES = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); RES.setAttribute('aria-hidden', 'true'); RES.setAttribute('style', 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:.01;pointer-events:none');
RES.innerHTML = [['chrome-schema', 380], ['chrome-schema-face', 300], ['chrome-pied', 130], ['chrome-poignee', 50], ['chrome-pied-angle', 40]].map(([n, q]) => `<image href="${n}.webp" width="1" height="1"/>`.repeat(q)).join('') + '<image href="chrome-angle.webp?v=3" width="1" height="1"/>';
const VIDE = document.implementation.createHTMLDocument(''), images = e => e.tagName === 'image' ? [e] : e.querySelectorAll ? [...e.querySelectorAll('image')] : [];
const range = e => { if (RES.childElementCount < 2500) for (const i of images(e)) { for (const { name } of [...i.attributes]) if (name !== 'href') i.removeAttribute(name); i.setAttribute('width', 1); i.setAttribute('height', 1); RES.append(i); } };
const puise = e => { const l = images(e); if (!l.length) return e; const tas = {}; for (const i of RES.children) (tas[i.getAttribute('href')] ||= []).push(i);
  for (const i of l) { const r = tas[i.getAttribute('href')]?.pop(); if (!r) continue; for (const { name, value } of i.attributes) r.setAttribute(name, value); if (i === e) e = r; else i.replaceWith(r); } return e; };
const neuf = html => { const d = VIDE.createElement('div'); d.innerHTML = html; return d; };
const pose = (el, html) => { const d = neuf(html); range(el); puise(d); el.replaceChildren(...d.childNodes); };
// Passe d'un dessin au suivant sans recréer ses éléments : une image recréée à chaque pas disparaîtrait le temps de se recharger
function morph(a, b) { if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; } for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name); for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const cle = e => e.nodeType !== 1 ? '#' : e.tagName + (e.getAttribute('href') || '') + (e.dataset.v || ''), A = [...a.childNodes], B = [...b.childNodes]; let n = 0, m = 0;
  while (n < A.length && n < B.length && cle(A[n]) === cle(B[n])) n++;
  while (m < A.length - n && m < B.length - n && cle(A[A.length - 1 - m]) === cle(B[B.length - 1 - m])) m++;
  for (let i = 0; i < n; i++) morph(A[i], B[i]); for (let i = 1; i <= m; i++) morph(A[A.length - i], B[B.length - i]);
  // au milieu, la plus longue suite commune ; les images comptent double, triple… pour ne jamais être sacrifiées
  const p = A.slice(n, A.length - m), q = B.slice(n, B.length - m); if (!p.length && !q.length) return; const fin = m ? A[A.length - m] : null, kp = p.map(cle), kq = q.map(cle), poids = e => e.nodeType === 1 && (e.tagName === 'image' || e.dataset.v || e.querySelector('image')) ? 1e4 : 1, W = q.length + 1, T = new Float64Array((p.length + 1) * W);
  for (let i = p.length - 1; i >= 0; i--) for (let j = q.length - 1; j >= 0; j--) T[i * W + j] = Math.max(T[(i + 1) * W + j], T[i * W + j + 1], kp[i] === kq[j] ? T[(i + 1) * W + j + 1] + poids(p[i]) : 0);
  let i = 0, j = 0; while (i < p.length || j < q.length) if (i < p.length && j < q.length && kp[i] === kq[j] && T[i * W + j] === T[(i + 1) * W + j + 1] + poids(p[i])) morph(p[i++], q[j++]); else if (j < q.length && (i === p.length || T[i * W + j] === T[i * W + j + 1])) a.insertBefore(puise(q[j++]), i < p.length ? p[i] : fin); else { range(p[i]); p[i++].remove(); } }
const porteDe = k => 'f:' + k.split(':').slice(1, 3).join(':');
function bouge() { cancelAnimationFrame(OUV.raf); const b = document.querySelector('[data-a=portes]'); if (b) b.textContent = toutes(); let avant = 0; const net = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pas = now => { const d = net ? 1 : avant ? Math.min(.12, (now - avant) / 520) : .02; avant = now; let encore = false;
    for (const k of OUV.liste) { const but = OUV.vise[k] ? 1 : 0, x = OUV.t[k] || 0; if (x !== but) {
      // la porte d'abord, le plateau ensuite ; et l'inverse pour refermer
      if (but ? k[0] === 'p' && OUV.liste.includes(porteDe(k)) && (OUV.t[porteDe(k)] || 0) < 1 : k[0] === 'f' && OUV.liste.some(q => q[0] === 'p' && porteDe(q) === k && OUV.t[q] > 0)) { encore = true; continue; } OUV.t[k] = but > x ? Math.min(1, x + d) : Math.max(0, x - d); if (OUV.t[k] !== but) encore = true; } }
    const z = document.querySelector('#view .portes'); if (!z || !OUV.vue) return; morph(z.firstElementChild, neuf(OUV.vue()).firstElementChild); if (encore) OUV.raf = requestAnimationFrame(pas); };
  OUV.raf = requestAnimationFrame(pas); }
// Écran large : deux colonnes (.g à gauche, .d à droite). Sur téléphone ces blocs n'existent pas pour l'affichage (display:contents).
const LARGE = matchMedia('(min-width:900px) and (min-height:500px)'); LARGE.addEventListener('change', () => { if (!sheetOpen()) render(); });
const HERO = '<img src="chrome-angle.webp?v=3" width="166" height="190" alt="">';

/* ---------- Pièces ---------- */
const known = () => C.sorted(new Set([...Object.keys(S.libre), ...S.meubles.flatMap(m => Object.keys(m.parts))]));
const nb = id => U.free ? S.libre[id] || 0 : C.total(S, id);
// une rangée par petit côté : tous les 17,5, puis les 20, les 25…
const bySide = (l, side) => [...new Set(l.map(side))].map(a => l.filter(x => side(x) === a));
function vPieces() {
  const f = U.free, all = known(), by = k => all.filter(i => i[0] === k), tot = l => l.reduce((a, i) => a + nb(i), 0);
  let b = `<div class="row"><h1 class="inv">Inventaire</h1><div class="row" style="gap:4px"><div class="seg"><button data-a="free" data-v="1" class="${f ? 'on' : ''}" aria-pressed="${f}">Libre</button><button data-a="free" data-v="" class="${f ? '' : 'on'}" aria-pressed="${!f}">Total</button></div><button class="icon" data-a="settings" aria-label="Réglages" style="margin-right:-12px"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 6h18M2 16h18"/><circle cx="14" cy="6" r="3" fill="var(--bg)"/><circle cx="8" cy="16" r="3" fill="var(--bg)"/></svg></button></div></div>
  <div class="tabs">${[['tubes', 'Tubes et boules'], ['panneaux', 'Panneaux'], ['autres', 'Autres']].map(([k, t]) => `<button data-a="sub" data-v="${k}" class="${U.sub === k ? 'on' : ''}" aria-pressed="${U.sub === k}">${t}</button>`).join('')}</div>`;
  if (!hasData()) return b + `<div class="sec"><h2>Ton stock est vide</h2><p>Importe ton inventaire, ou ajoute tes pièces depuis « + Reçu ».</p><button class="btn dark big" data-a="import">Importer mon inventaire</button></div>`;
  if (U.sub === 'tubes') {
    const t = by('t');
    b += `<div class="duo pieces"><div class="g"><button class="hero" data-a="piece" data-v="s|boule">${HERO}<span><b${nb('s|boule') > 999 ? ' class="long"' : ''}>${nb('s|boule')}</b>boules<br><small style="font-size:15px;font-weight:400">${f ? pl(C.total(S, 's|boule') - nb('s|boule'), 'montée') : 'dont ' + pl(S.libre['s|boule'] || 0, 'libre')}</small></span></button>
    ${petites(k => nb('s|' + k))}</div><div class="d">
    <div class="sec row" style="margin-top:12px"><h2>Tubes à l'échelle, en mm</h2><b>${tot(t)} ${f ? 'libres' : 'au total'}</b></div>
    ${t.map(i => { const p = C.parse(i), n = nb(i); return `<button class="tube" data-a="piece" data-v="${esc(i)}" aria-label="${esc(C.name(i))}, ${n}"><b>${p.len}</b><span>${bar(p.len, LARGE.matches ? Math.min(460, (innerWidth - 266) * .636 - 225) : Math.min(205, innerWidth - 184), n, p.v)}${p.v ? 'fendu' : ''}</span><strong${n ? '' : ' class="soft"'}>${n}</strong></button>`; }).join('')}</div></div>`;
  } else if (U.sub === 'panneaux') {
    const p = by('p').filter(nb), cols = [...Object.keys(C.COLORS), C.VERRE, ...Object.keys(C.SOFT)].filter(c => p.some(i => C.parse(i).col === c));
    const softs = cols.filter(c => C.SOFT[c]), est = c => U.col === 'Soft' ? C.SOFT[c] : c === U.col;
    if (!cols.some(est)) U.col = '';
    const vis = p.filter(i => !U.col || est(C.parse(i).col)), blk = (c, l) => l.length ? `<section class="coul"><div class="row" style="background:${C.tint(c)[0]};color:${C.tint(c)[1]}"><h2>${esc(c.replace('Soft', 'Soft Panel'))}</h2></div>${['Panneaux', 'Plateaux', 'Tablettes', 'Portes'].map((t, n) => [t, l.filter(i => C.kind(C.parse(i).v) === n)]).filter(g => g[1].length).map(([t, g], _, all) => `${t !== 'Panneaux' || all.length > 1 ? `<h3>${t}</h3>` : ''}${bySide(g, i => C.parse(i).a).map(r => `<div class="pans">${r.map(i => { const q = C.parse(i); return `<button class="pan" data-a="piece" data-v="${esc(i)}">${pane(i, 1.85, nb(i))}<em>${fr(q.a)} × ${fr(q.b)} <i>${esc(q.v.replace(/^(porte|plateau|tablette) ?/, '').replace('vertical', 'duo'))}</i></em></button>`; }).join('')}</div>`).join('')}`).join('')}</section>` : '';
    b += `<div class="sw"><button class="chip${U.col ? '' : ' on'}" data-a="col" data-v="" aria-pressed="${!U.col}">Tout</button>${cols.filter(c => C.COLORS[c]).map(c => dot(c, U.col === c, 'col')).join('')}${cols.includes(C.VERRE) ? glassChip(U.col, 'col') : ''}${softs.length ? softChip(U.col, 'col', 'Soft') : ''}</div>`
      + `<small style="display:block;margin-top:14px">Dimensions en cm</small><div class="couls">` + cols.map(c => blk(c, vis.filter(i => C.parse(i).col === c))).join('') + '</div>';
  } else { const vu = by('a').filter(i => C.objet(i.slice(2))).sort((a, b) => ((r = i => ['tiroirs', 'feutre', 'verre', 'nuancier', 'chiffon'].indexOf(C.objet(i.slice(2)).type)) => r(a) - r(b))());
    if (vu.length) b += `<div class="objs">${vu.map(i => `<button data-a="piece" data-v="${esc(i)}">${objet(i, 150, 150, 6, true)}<strong>${nb(i)}</strong><span>${esc(C.name(i))}</span></button>`).join('')}</div>`;
    b += `<div class="list" style="margin-top:14px">${by('a').filter(i => !vu.includes(i)).map(i => `<button class="edit" style="border:0;border-bottom:1px solid var(--line);background:none;text-align:left;min-height:52px" data-a="piece" data-v="${esc(i)}"><span style="font-size:17px">${esc(C.name(i))}</span><strong style="font-size:22px">${nb(i)}</strong></button>`).join('')}</div>`; }
  return b;
}
const glassChip = (now, a) => `<button class="chip verre${now === C.VERRE ? ' on' : ''}" data-a="${a}" data-v="${C.VERRE}" aria-pressed="${now === C.VERRE}">Verre</button>`;
// Petites pièces sous les boules : dessin, nombre, nom. Les accessoires n'apparaissent que si on en a ; le nombre de colonnes évite une pièce seule à la ligne
const PETITES = [['connecteur', 'connec­teurs'], ['pied', 'pieds'], ['pied-angle', 'pieds d’angle'], ['connecteur-boule', 'connec­teurs de meubles'], ['support-penderie', 'supports penderie'], ['roulette', 'roulettes'], ['roulette-frein', 'roulettes à frein'], ['fixation-coulissante', 'fixations coulis­santes'], ['mecanisme-abattante', 'méca­nismes abattants'], ['mecanisme-escamotable', 'méca­nismes escamo­tables'], ['pot-terracotta', 'pots terracotta'], ['pot-basalte', 'pots basalte']];
const petites = nb => { const l = PETITES.filter(([k], i) => i < 3 || C.total(S, 's|' + k)), n = l.length, col = n < 6 ? n : n % 3 === 0 && n < 12 ? 3 : n % 5 === 0 || n === 11 ? 5 : 4, seul = s => s.replace(/s(?= |$)/, '').replace('santes', 'sante').replace('tables', 'table').replace('tants', 'tant');
  return `<div class="small" style="--n:${col};--m:${n === 5 ? 3 : Math.min(4, col)}">${l.map(([k, nom]) => `<button data-a="piece" data-v="s|${k}"><span class="im">${ICON[k]}</span><b>${nb(k)}</b>${nb(k) > 1 ? nom : seul(nom)}</button>`).join('')}</div>`; };
const softChip = (now, a, v) => `<button class="chip${/^Soft/.test(now) ? ' on' : ''}" data-a="${a}" data-v="${v}" aria-pressed="${/^Soft/.test(now)}">Soft Panel</button>`;
const dot = (c, on, a) => `<button class="dot${on ? ' on' : ''}" data-a="${a}" data-v="${esc(c)}" aria-label="${esc(c)}" aria-pressed="${on}" style="background:${C.tint(c)[0]}"></button>`;
function sPiece(id) {
  const w = C.where(S, id), pr = S.projets.map(p => [p.nom, C.partsOf(p)[id] || 0]).filter(x => x[1]);
  U.sheetQty = S.libre[id] || 0;
  sheet(`<div class="row"><h2>${esc(C.name(id))}</h2>${id[0] === 'a' ? '' : thumb(id, 96)}</div>${objet(id, 230, ({ 2: 160, 10: 145 })[(o => o?.n || o?.haut)(C.objet(id.slice(2)))] || 210).replace('class="obj"', 'class="obj big"')}
  <div class="sec row"><span><b>Libres</b><br><small>${pl(C.total(S, id), 'pièce')} au total</small></span>${stepper('sheetQty', U.sheetQty)}</div>
  <button class="btn big dark" style="margin-top:14px" data-a="setfree" data-v="${esc(id)}">Enregistrer</button>
  ${w.length ? `<div class="sec"><h2>Dans tes meubles</h2>${w.map(x => `<div class="edit"><span>${esc(x[0])}</span><b>${x[1]}</b></div>`).join('')}</div>` : ''}
  ${pr.length ? `<div class="sec"><h2>Prévues pour tes projets</h2>${pr.map(x => `<div class="edit"><span>${esc(x[0])}</span><b>${x[1]}</b></div>`).join('')}</div>` : ''}`);
}
const stepper = (k, n, s = '', id = '') => `<div class="step ${s}"><button data-a="dec" data-k="${k}" data-v="${esc(id)}" aria-label="Un de moins">−</button><input type="number" inputmode="numeric" min="0" data-q="${k}" data-v="${esc(id)}" value="${n}" aria-label="Quantité"><button data-a="inc" data-k="${k}" data-v="${esc(id)}" aria-label="Un de plus">+</button></div>`;

/* ---------- Meubles ---------- */
const dimTxt = plan => { const d = C.dims(plan); return [d.W, d.D, d.H].filter(Boolean).map(fr).join(' × ') + ' cm'; };
function composition(parts) {
  const ids = C.sorted(Object.keys(parts).filter(i => parts[i])), g = k => ids.filter(i => i[0] === k);
  return `<div class="comp"><div>${g('t').map(i => { const p = C.parse(i); return `<div><div class="row"><span>${p.len} mm${p.v ? ' fendu' : ''}</span><b>× ${parts[i]}</b></div>${bar(p.len, 160, 1, p.v)}</div>`; }).join('') || '<small>Aucun tube</small>'}</div><div>
  ${g('s').map(i => `<div class="row" style="justify-content:flex-start;gap:8px;font-size:14px">${i === 's|boule' ? '<span class="ball"></span>' : i === 's|connecteur' ? '<span class="con mini-c"></span>' : /^s.pied/.test(i) ? `<span class="pied mini-p${i === 's|pied' ? '' : ' angle'}"></span>` : /^s.(roulette|pot|fixation|mecanisme)/.test(i) ? ICON[i.slice(2)] : i === 's|support-penderie' ? SUPPORT : i === 's|connecteur-boule' ? LIAISON : ''}<span><b style="font-size:16px">× ${parts[i]}</b> ${esc(C.name(i).toLowerCase().replace(/^\S+/, w => parts[i] > 1 ? w + 's' : w))}</span></div>`).join('')}
  <div class="mini">${g('p').map(i => `<div>${pane(i, .85)}<b style="font-size:16px">× ${parts[i]}</b> ${esc([C.parse(i).col === 'Blanc' ? '' : C.parse(i).col.toLowerCase(), C.parse(i).v].filter(Boolean).join(' '))}</div>`).join('')}</div>${g('a').map(i => `<div><b>× ${parts[i]}</b> ${esc(C.name(i))}</div>`).join('')}</div></div>`;
}
function vMeubles() {
  const m = S.meubles.find(x => x.id === U.m) || S.meubles.find(x => x.plan) || S.meubles[0];
  let b = `<div class="row"><h1>Meubles</h1><b>${pl(S.meubles.length, 'monté')}</b></div>`;
  if (!m) return b + `<div class="sec"><p>Aucun meuble pour l'instant. Quand tu montes un projet, il arrive ici.</p></div>`;
  b += '<div class="duo meubles"><div class="g">' + (m.plan ? avecPortes(m.id, m.plan, 350, 250, { feet: feet(m.parts) }) : `<div style="padding:30px 0 10px"><div class="ghost" style="width:100%;height:150px;font-size:16px"><span style="text-align:center">Je ne connais pas encore sa forme<br><button class="btn" style="margin-top:12px" data-a="shape" data-v="${m.id}">Dessiner ce meuble</button></span></div></div>`);
  b += `<div class="row" style="margin-top:8px"><div><h2 style="font-size:26px;font-weight:800;overflow-wrap:anywhere">${esc(m.nom)}</h2><div class="soft">${m.plan ? dimTxt(m.plan) : pl(C.sum(m.parts), 'pièce')}</div></div><div class="row" style="gap:6px;flex:none"><button class="btn" data-a="medit" data-v="${m.id}">Modifier</button></div></div>
  <div class="sec" style="margin-top:14px">${composition(m.parts)}</div><button class="btn big" style="margin-top:18px" data-a="demonter" data-v="${m.id}">Démonter</button></div><div class="d">
  <div class="scene"><h2>Tous à la même échelle</h2><div class="shelf">${S.meubles.map(x => { let art, w = 70; if (x.plan) { const d = C.draw(x.plan, { w: 9999, h: 9999, max: LARGE.matches ? 1.25 : 1, pad: 4, feet: feet(x.parts) }); w = Math.ceil(d.gw); const h = Math.ceil(d.gh); art = `<svg width="${w}" height="${h}" aria-hidden="true"><g transform="${d.pos(w, h)}">${d.svg}</g></svg>`; } else art = '<div class="ghost">?</div>';
    return `<button data-a="m" data-v="${x.id}" aria-pressed="${x.id === m.id}">${art}<span style="width:${Math.max(63, Math.min(w, 330))}px">${x.id === m.id ? `<u>${esc(x.nom)}</u>` : esc(x.nom)}</span></button>`; }).join('')}</div></div></div></div>`;
  return b;
}
// Liste de pièces modifiable (meuble ou projet)
function sParts(title, kind) {
  const ids = C.sorted(Object.keys(U.ed.parts));
  sheet(`<h2>${title}</h2><label class="f">Nom<input type="text" id="edname" maxlength="60" value="${esc(U.ed.nom)}"></label>
  ${kind === 'm' ? `<button class="link" data-a="shape" data-v="${U.ed.id}">${U.ed.plan ? 'Modifier le dessin' : 'Dessiner ce meuble'}</button>` : ''}
  <div class="sec">${ids.map(i => `<div class="edit"><span class="row" style="justify-content:flex-start">${`<span style="width:62px;flex:none">${thumb(i, 56)}</span>`}<span>${esc(C.name(i))}</span></span>${stepper('ed', U.ed.parts[i], 's', i)}</div>`).join('')}</div>
  <button class="btn" style="margin-top:14px" data-a="edadd" data-v="${kind}">+ Ajouter une pièce</button>
  ${kind === 'm' ? `<label class="ck" style="margin-top:8px"><input type="checkbox" id="edstock" ${U.ed.stock ? 'checked' : ''}><span>Prendre ces pièces dans le stock, ou les y remettre</span></label>` : ''}
  <button class="btn big dark" style="margin-top:12px" data-a="edsave" data-v="${kind}">Enregistrer</button>`);
}

/* ---------- Projets ---------- */
// tout ce qu'il reste à trouver : le manque des projets, plus ce qu'on ajoute à la main (S.cherche)
function vCherche() {
  const m = C.manques(S), plus = S.cherche || {}, a = C.sorted(Object.keys(m)), b = C.sorted(Object.keys(plus)), n = C.sum(a.map(i => m[i].n)), k = C.sum(plus);
  const ligne = (i, sous, fin) => `<div class="tr ch">${`<span class="ic2">${thumb(i, 62)}</span>`}<span><b style="font-weight:600">${esc(C.name(i))}</b>${sous ? `<br><small>${sous}</small>` : ''}</span>${fin}</div>`;
  return `<button class="link" data-a="cher" data-v="" style="margin-top:-12px">‹ Projets</button><h1>Pièces à chercher</h1><div class="soft" style="margin-top:4px">${n + k ? `${pl(n + k, 'pièce')} en tout` : 'Rien à chercher pour l’instant'}</div>
  <div class="row wrap chh" style="margin-top:12px;gap:8px;justify-content:flex-start"><button class="btn" data-a="edadd" data-v="c">+ Ajouter une pièce</button>${n + k ? '<button class="btn" data-a="chcopie">Copier la liste</button>' : ''}</div><div class="duo projet"><div class="g">
  <div class="sec row"><h2>Pour tes projets</h2><b>${n}</b></div>${a.map(i => ligne(i, m[i].pour.map(([p, q]) => esc(p) + (m[i].pour.length > 1 ? '\u00a0×\u00a0' + q : '')).join(', '), `<strong>× ${m[i].n}</strong>`)).join('') || `<p class="soft">${S.projets.length ? 'Tes projets ont tout ce qu’il faut.' : 'Aucun projet.'}</p>`}</div><div class="d">
  <div class="sec row"><h2>En plus</h2><b>${k}</b></div>${b.map(i => ligne(i, m[i] ? 'aussi pour un projet' : '', stepper('cher', plus[i], 's', i))).join('') || '<p class="soft">Ajoute ici les pièces que tu cherches en dehors de tes projets.</p>'}<small style="display:block;margin-top:10px">Quand tu ranges des pièces depuis « + Reçu », cette liste se met à jour.</small></div></div>`;
}
function vProjets() {
  if (U.build) return vBuild();
  if (U.p) { const p = S.projets.find(x => x.id === U.p); if (p) return vProjet(p); U.p = null; }
  if (U.cher) return vCherche();
  const nc = C.sum(Object.values(C.manques(S)).map(x => x.n)) + C.sum(S.cherche || {});
  const rows = S.projets.map(p => { const st = C.projectState(S, p.id), n = C.sum(st.lack); return `<button class="item" data-a="p" data-v="${p.id}">${p.plan ? drawing(p.plan, 96, 70, { edge: .8, feet: feet(st.need) }) : '<div class="ghost" style="width:90px">?</div>'}<span><b>${esc(p.nom)}</b><span class="soft">${pl(C.sum(st.need), 'pièce')}</span></span><span style="font-weight:700;text-align:right" class="${n ? 'bad' : ''}">${n ? 'Manque ' + n : 'Complet'}</span></button>`; }).join('');
  return `<div class="row"><h1>Projets</h1><button class="btn dark" data-a="new">+ Nouveau</button></div><div class="duo projets"><div class="g"><div class="list" style="margin-top:12px">${rows || '<p>Aucun projet. Crée le premier avec « Nouveau ».</p>'}</div>${S.projets.length > 1 ? '<small style="display:block;margin-top:8px">Le stock est réservé dans cet ordre : le premier projet se sert d’abord.</small>' : ''}<button class="btn big cher" data-a="cher" data-v="1"><span>Pièces à chercher</span><b>${nc}</b></button></div><div class="d">
  ${vIdees()}</div></div>`;
}
/* ---------- Que monter avec mon stock ? ---------- */
// Le calcul tourne à part (« worker ») : l'app reste fluide, et une réponse déjà calculée est gardée tant que le stock ne change pas
const SUG = (() => { const got = new Map(), wait = new Set(); let w = null, dead = false;
  const done = (k, res) => { wait.delete(k); if (got.size > 30) got.clear(); got.set(k, res); if (sheetOpen()) { U.stale = true; fillRest(); } else if (U.tab === 'projets' && !U.build && !U.p) render(); };
  const run = (fn, a) => fn === 'clearOut' ? C.clearOut(a[0], a[1]) : C.suggest(a[0], { max: a[1], ...a[2] });
  const start = () => { try { const src = [...document.scripts].find(s => /core\.js/.test(s.src)).src; w = new Worker(URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(src)});onmessage=e=>{const[k,fn,a]=e.data;postMessage([k,fn==='clearOut'?Core.clearOut(a[0],a[1]):Core.suggest(a[0],{max:a[1],...a[2]})])}`], { type: 'text/javascript' })));
    w.onmessage = e => done(...e.data); w.onerror = () => { dead = true; w = null; wait.clear(); if (U.tab === 'projets' && !U.build && !U.p) render(); }; } catch { dead = true; } };
  return (fn, a) => { const k = fn + JSON.stringify(a); if (got.has(k)) return got.get(k); if (!wait.has(k)) { wait.add(k); if (!w && !dead) start(); if (w) w.postMessage([k, fn, a]); else setTimeout(() => done(k, run(fn, a)), 30); } return null; }; })();
const MAXI = { W: ['Largeur', [50, 75, 100, 125, 150, 200]], H: ['Hauteur', [40, 50, 75, 100, 150]], D: ['Profondeur', [25, 35, 50]] };
const stockFor = () => { const m = S.meubles.find(x => x.id === U.dem && !(U.keep && S.projets.some(p => (p.demonte || []).includes(x.id)))); return C.clean(C.add(U.keep ? C.fit(S.projets.reduce((a, p) => C.add(a, C.partsOf(p)), {}), S.libre).left : S.libre, m ? m.parts : {})); };
const lackTxt = l => Object.entries(l).map(([k, n]) => n + ' × ' + C.name(k).toLowerCase()).join(', ');
const traits = i => { const v = Object.entries(i.plan.faces), col = [...new Set(v.map(([, x]) => x.split('|')[0]))], n = v.filter(([, x]) => /porte|coulissante/.test(x)).length;
  return [col.map(c => c.toLowerCase()).join(' et '), n && pl(n, 'porte'), v.some(([k, x]) => k[0] === 'b' && /trou/.test(x)) && 'fond troué'].filter(Boolean).join(', '); };
const ideaCard = (i, a, v) => `<button class="card" data-a="${a}" data-v="${v}" style="background:var(--bg);border-color:var(--bg)">${drawing(i.plan, 140, 96, { lack: tubeLack(i.lack), edge: .9, feet: feet(i.parts) })}<small>${C.TYPES[i.type]}</small><b>${dimTxt(i.plan)}</b><small style="display:block">${esc(traits(i))}</small><span class="${i.miss ? 'bad' : ''}">${i.miss ? 'Il manque ' + esc(lackTxt(i.lack)) : 'Faisable maintenant'}</span></button>`;
function vIdees() {
  const have = stockFor(), max = Object.fromEntries(Object.entries(U.maxi).filter(x => x[1])), many = U.type === 'plusieurs', res = SUG(many ? 'clearOut' : 'suggest', [have, max]), nf = Object.keys(max).length + (S.meubles.some(m => m.id === U.dem) ? 1 : 0) + (U.keep ? 1 : 0);
  const chip = (k, n) => `<button class="chip${U.type === k ? ' on' : ''}" data-a="itype" data-v="${k}" aria-pressed="${U.type === k}">${n}</button>`;
  let b = `<div class="scene"><div class="row"><h2>Que monter avec mon stock ?</h2></div><div class="types">${chip('', 'Tout')}${chip('plusieurs', 'Plusieurs à la fois')}${Object.entries(C.TYPES).map(([k, n]) => chip(k, n)).join('')}</div>
  <button class="link" data-a="iopt" aria-expanded="${!!U.opt}">${U.opt ? 'Masquer les options' : 'Place disponible et options'}${nf ? ` (${nf})` : ''}</button>`;
  if (U.opt) b += `<div class="soft">Taille maximum</div><div class="three opts">${Object.entries(MAXI).map(([k, [n, l]]) => `<label class="f">${n}<select data-c="maxi" data-i="${k}"><option value="">Libre</option>${l.map(x => `<option value="${x}" ${+U.maxi[k] === x ? 'selected' : ''}>${x} cm</option>`).join('')}</select></label>`).join('')}</div>
    <label class="f">Et si je démonte<select data-c="idem"><option value="">Aucun meuble</option>${S.meubles.map(m => `<option value="${m.id}" ${U.dem === m.id ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>
    <label class="ck"><input type="checkbox" data-c="keep" ${U.keep ? 'checked' : ''}><span>Garder de côté les pièces de mes projets</span></label>`;
  if (!res) return b + '<p class="soft" role="status">Je cherche les meilleures combinaisons…</p></div>';
  if (many) { U.ideas = res.list; const n = C.sum(have) - C.sum(res.left);
    return b + (res.list.length ? `<p style="margin:6px 0 0"><b>${res.list.length > 1 ? `Ces ${res.list.length} meubles sont montables en même temps.` : 'Un seul meuble tient avec ce stock.'}</b> <span class="soft">Ils utilisent ${pl(n, 'pièce')}.</span></p><div class="cards">${res.list.map((x, i) => ideaCard(x, 'idea', i)).join('')}</div>${res.list.length > 1 ? `${S.projets.length && !U.keep ? prio(S.projets.map(p => p.nom)).replace('Le faire', 'Les faire') : ''}<button class="btn" style="margin-top:14px" data-a="iall">En faire des projets</button>` : ''}` : '<p>Pas assez de pièces libres pour ces dimensions.</p>') + '</div>'; }
  const l = U.type ? res.list.filter(i => i.type === U.type) : C.mix(res.list), lim = U.more ? 99 : 8; U.ideas = l; const y = res.buy;
  if (y) U.buy = y.best;
  return b + `<div class="cards">${l.slice(0, lim).map((x, i) => ideaCard(x, 'idea', i)).join('') || `<p style="grid-column:1/-1">Rien de possible pour ${U.type ? `« ${C.TYPES[U.type]} »` : 'ces dimensions'}, même en achetant quelques pièces.</p>`}</div>${l.length > lim ? `<button class="btn" style="margin-top:14px" data-a="imore">Voir ${pl(l.length - lim, 'autre')}</button>` : ''}
  ${y ? `<button class="tip" data-a="ibuy"><small>À acheter en priorité</small><b>${y.n} × ${esc(C.name(y.id).toLowerCase())}</b><span>${y.opens > 1 ? `Avec ${y.n > 1 ? 'ces pièces' : 'cette pièce'}, au moins ${y.opens} formats de plus deviennent possibles` : 'Un format de plus devient possible'}, par exemple : ${C.TYPES[y.best.type].toLowerCase()} de ${dimTxt(y.best.plan)}.</span></button>` : ''}</div>`;
}
// Fiche d'une idée : couleurs, pièces, et ce que le reste permet encore
function sIdee() { const i = U.idea, have = stockFor(), vs = C.versions(i, have); U.vers = vs;
  const same = v => JSON.stringify(v.plan.faces) === JSON.stringify(i.plan.faces), test = C.rivals(S, { id: '?', nom: '', plan: i.plan, fixe: i.parts, demonte: U.dem ? [U.dem] : [] }), clash = i.miss ? [] : test;
  sheet(`<h2>${C.TYPES[i.type]}</h2><div class="soft">${dimTxt(i.plan)}, ${esc(traits(i))}</div>${drawing(i.plan, 350, 230, { lack: tubeLack(i.lack), feet: feet(i.parts) })}
  <b class="${i.miss ? 'bad' : ''}">${i.miss ? 'Il manque ' + esc(lackTxt(i.lack)) : 'Tu as toutes les pièces'}</b>${clash.length ? prio(clash) : ''}
  ${vs.length > 1 ? `<div class="sw" role="group" aria-label="Couleurs">${vs.map((v, n) => `<button class="dot${same(v) ? ' on' : ''}" data-a="iver" data-v="${n}" aria-label="${esc(traits(v))}" aria-pressed="${same(v)}" style="background:${C.COLORS[v.main][0]}"></button>`).join('')}</div>` : ''}
  <button class="btn big dark" style="margin-top:16px" data-a="iproj">En faire un projet</button><button class="btn big" style="margin-top:10px" data-a="iedit">Modifier le dessin</button>
  <div class="sec"><h2>Pièces utilisées</h2><div style="margin-top:12px">${composition(i.parts)}</div></div>
  <div id="reste"></div>`); fillRest(); }
function fillRest() { const e = $('#reste'); if (!e || !U.idea) return; const res = SUG('suggest', [U.idea.left, {}, { most: 0, per: 2 }]); U.rest = res ? C.mix(res.list).slice(0, 4) : [];
  e.innerHTML = !res ? '<p class="soft">Je regarde ce que le reste permet…</p>' : U.rest.length ? `<div class="sec"><h2>Et avec ce qui reste</h2><div class="cards">${U.rest.map((x, n) => ideaCard(x, 'irest', n)).join('')}</div></div>` : ''; }
const et = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0];
const prio = l => `<label class="ck"><input type="checkbox" data-c="prio" ${U.prio ? 'checked' : ''}><span>Le faire avant ${esc(et(l))} <small style="display:block">Des pièces sont prévues pour les deux : le premier de la liste se sert d’abord.</small></span></label>`;
const enter = l => S.projets = U.prio ? [...l, ...S.projets] : [...S.projets, ...l];
const freeName = n => { const has = x => S.projets.concat(S.meubles, U.names || []).some(p => p.nom === x); let k = 1, x = n; while (has(x)) x = `${n} ${++k}`; return x; };
const newProject = i => ({ id: uid('p'), nom: freeName(C.TYPES[i.type]), plan: copy(i.plan), fixe: copy(i.parts), demonte: S.meubles.some(m => m.id === U.dem) ? [U.dem] : [] });
const tubeLack = l => { const o = {}; for (const i in l) { const p = C.parse(i); if (p.fam === 't' && !p.v) o[p.len] = l[i]; } return o; };
function vProjet(p) {
  const st = C.projectState(S, p.id), n = C.sum(st.lack), ids = C.sorted(Object.keys(st.lack)), miss0 = Object.keys(st.lack0);
  const pip = (i, ko) => { const q = C.parse(i); return q.fam === 't' ? `<span class="${ko ? 'ko' : ''}" style="height:${Math.round(q.len / 750 * 105)}px">${q.v ? slots(q.len, 1) : ''}</span>` : q.fam === 'p' ? `<span class="${ko ? 'ko' : ''}" style="width:${Math.round(q.b * .55)}px;height:${Math.round(q.a * .55)}px;background:${C.tint(q.col)?.[0]};box-shadow:${ko ? 'none' : 'inset 0 0 0 1px rgba(23,24,26,.2)'}"></span>` : i === 's|connecteur' && !ko ? '<span class="cn"></span>' : /^s.pied/.test(i) && !ko ? `<span class="pd${i === 's|pied' ? '' : ' angle'}"></span>` : /^s.(roulette|pot|fixation|mecanisme)/.test(i) && !ko ? ICON[i.slice(2)] : `<span class="bl ${ko ? 'ko' : ''}"></span>`; };
  const cand = S.meubles.map(m => ({ m, g: miss0.map(i => [i, Math.min(m.parts[i] || 0, st.lack0[i])]).filter(x => x[1]) })).filter(x => x.g.length || (p.demonte || []).includes(x.m.id)).filter(x => (p.demonte || []).includes(x.m.id) || !st.pris.has(x.m.id)).sort((a, b) => b.g.reduce((s, x) => s + x[1], 0) - a.g.reduce((s, x) => s + x[1], 0)).slice(0, 8);
  const ok = C.clean(C.sorted(Object.keys(st.need)).reduce((o, i) => (o[i] = st.need[i] - (st.lack[i] || 0), o), {})), k = S.projets.indexOf(p);
  return `<div class="duo projet"><div class="g"><button class="link" data-a="p" data-v="" style="margin-top:-12px">‹ Projets</button><h1>${esc(p.nom)}</h1>${p.plan ? `<div class="soft" style="margin-top:4px">${dimTxt(p.plan)}</div>${avecPortes(p.id, p.plan, 350, 240, { lack: tubeLack(st.lack), feet: feet(st.need) })}` : ''}
  <div class="row wrap" style="margin-top:12px;gap:8px;justify-content:flex-start"><button class="btn" data-a="shape-p" data-v="${p.id}">${p.plan ? 'Modifier le dessin' : 'Dessiner'}</button><button class="btn" data-a="pedit" data-v="${p.id}">Modifier les pièces</button></div></div><div class="d">
  <div class="sec"><h2 class="${n ? 'bad' : ''}" style="font-size:26px;font-weight:800">${!C.sum(st.need) ? 'Aucune pièce' : n ? `Il manque ${pl(n, 'pièce')}` : 'Tu peux le monter'}</h2>${st.before.length && n ? `<small>En réservant d'abord les pièces de ${esc(st.before.join(' et de '))}.</small>` : ''}</div>
  ${ids.map(i => { const need = st.need[i], ko = st.lack[i], big = need > 24; return `<div class="need"><div class="pips">${big ? pip(i, 1) : Array.from({ length: need }, (_, j) => pip(i, j >= need - ko)).join('')}</div><div>${esc(C.name(i))}<small class="bad">il en manque ${ko} sur ${need}</small></div></div>`; }).join('')}
  ${n ? `<button class="btn" style="margin-top:14px" data-a="buy" data-v="${p.id}">Copier la liste d'achats</button>` : ''}
  ${cand.length ? `<div class="sec"><h2>Et si je démonte…</h2><div class="cards">${cand.map(({ m, g }) => { const on = (p.demonte || []).includes(m.id); return `<button class="card${on ? ' on' : ''}" data-a="dem" data-v="${m.id}" aria-pressed="${on}"><b>${esc(m.nom)}</b>${g.map(([i, q]) => `${q} × ${esc(C.name(i).toLowerCase())}`).join('<br>')}</button>`; }).join('')}</div></div>` : ''}
  <button class="btn big dark" style="margin-top:22px" data-a="monter" data-v="${p.id}" ${n || !C.sum(st.need) || C.sum(st.attend) ? 'disabled' : ''}>C'est monté</button>${!n && C.sum(st.attend) ? '<small style="display:block;margin-top:8px">Monte d’abord le projet qui démonte un meuble : ce projet-ci utilise des pièces qui en viennent.</small>' : ''}
  ${C.sum(ok) ? `<div class="sec"><h2>Déjà disponibles</h2><div style="margin-top:12px">${composition(ok)}</div></div>` : ''}
  <div class="row" style="margin-top:22px">${k ? `<button class="link" data-a="up" data-v="${p.id}">Passer en priorité</button>` : '<span></span>'}<button class="link bad" data-a="pdel" data-v="${p.id}">Supprimer le projet</button></div></div></div>`;
}

/* ---------- Dessiner par cases ---------- */
const LENS = [...C.TUBES].reverse().map(x => x / 10);
const sel = (k, i, v, lab) => `<select data-b="${k}" data-i="${i}" aria-label="${lab}">${[...new Set([...LENS, v])].sort((a, b) => a - b).map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${fr(x)}</option>`).join('')}</select>`;
function vBuild() {
  const B = U.build, P = B.plan, [c, r] = B.cell, off = P.off[`${c}:${r}`], f = C.facesOf(c, r), need = C.calc(P), dp = B.kind === 'm' ? null : C.dispo(S, B.id), have = dp && dp.have, avantLui = dp && dp.before.length, la = have ? C.sum(C.lacking(need, S.libre)) : 0, lack = have ? C.lacking(need, have) : {}, n = C.sum(lack);
  const lab = { bas: 'Dessous', haut: 'Dessus', fond: 'Fond', gauche: 'Gauche', droite: 'Droite', facade: 'Façade' };
  const rows = P.rows.map((_, i) => P.rows.length - 1 - i);
  return `<div class="duo dessin"><div class="g"><div class="row"><button class="link" data-a="bcancel" style="margin-top:-12px">Annuler</button></div><h1>${B.kind === 'm' ? 'Forme du meuble' : 'Dessine ton meuble'}</h1>
  <label class="f">Nom<input type="text" id="bname" maxlength="60" value="${esc(B.nom)}" placeholder="Ex. : Bibliothèque salon"></label>
  <div data-tubes style="cursor:pointer">${drawing(P, 350, 230, { lack: tubeLack(lack), feet: feet(need), pick: true })}</div>
  <small style="display:block;margin-top:8px">Touche un tube ou une boule du dessin pour l’enlever. Touche le pointillé pour le remettre.${B.kind === 'm' ? (suit(S.meubles.find(x => x.id === B.id)) ? ' La liste de pièces suivra le dessin.' : ' Ce dessin ne change pas la liste de pièces du meuble.') : ''}</small>
  <div class="soft" style="margin-top:6px">${dimTxt(P)} : ${pl(need['s|boule'] || 0, 'boule')}, ${pl(C.sum(Object.fromEntries(Object.entries(need).filter(([k]) => k[0] === 't'))), 'tube')}, ${pl(C.sum(Object.fromEntries(Object.entries(need).filter(([k]) => k[0] === 'p'))), 'panneau').replace('panneaus', 'panneaux')}</div>
  ${have ? `<b class="${n ? 'bad' : ''}">${!n ? 'Tout est en stock libre' : !la ? `Tout est en stock, mais ${pl(n, 'pièce')} ${n > 1 ? 'sont réservées' : 'est réservée'} par tes autres projets` : 'Il manque ' + pl(n, 'pièce') + (avantLui ? ', une fois tes autres projets servis' : '')}</b>` : ''}
  </div><div class="d"><div class="sec"><h2>Cases, vues de face (cm)</h2><small>Touche une case pour la choisir, encore une fois pour l’enlever, et + pour la remettre.</small><div class="grid" style="grid-template-columns:70px repeat(${P.cols.length},minmax(62px,1fr))">
  ${rows.map(i => sel('rows', i, P.rows[i], 'Hauteur de l’étage ' + (i + 1)) + P.cols.map((_, j) => { const o = P.off[`${j}:${i}`], on = j === c && i === r; return `<button class="cell${o ? ' off' : ''}${on ? ' on' : ''}" data-a="cell" data-v="${j}:${i}" aria-pressed="${on}" aria-label="Colonne ${j + 1}, étage ${i + 1}${o ? ', vide : ajouter' : on ? ' : enlever' : ''}">${o ? '+' : on ? '×<small>Enlever</small>' : ''}</button>`; }).join('')).join('')}
  <span></span>${P.cols.map((w, j) => sel('cols', j, w, 'Largeur de la colonne ' + (j + 1))).join('')}</div>
  <div class="chips"><button class="chip" data-a="grow" data-v="rows" ${P.rows.length > 7 ? 'disabled' : ''}>+ Étage</button><button class="chip" data-a="grow" data-v="cols" ${P.cols.length > 5 ? 'disabled' : ''}>+ Colonne</button>${P.rows.length > 1 ? '<button class="chip" data-a="shrink" data-v="rows">− Étage</button>' : ''}${P.cols.length > 1 ? '<button class="chip" data-a="shrink" data-v="cols">− Colonne</button>' : ''}</div>
  <label class="f">Profondeur${sel('D', 0, P.D, 'Profondeur')}</label>
  <h3 style="margin:18px 0 0">Au sol</h3><div class="chips" style="margin-top:10px">${[['', 'Pieds'], ['libre', 'Roulettes sans frein'], ['avant', 'Frein devant'], ['frein', 'Roulettes avec frein']].map(([v, n]) => `<button class="chip${(P.roues || '') === v ? ' on' : ''}" data-a="roues" data-v="${v}" aria-pressed="${(P.roues || '') === v}">${n}</button>`).join('')}</div>${P.roues ? `<p class="soft" style="margin:8px 0 0">${P.roues === 'avant' ? 'Avec frein devant, sans frein derrière. ' : ''}50 kg au plus par roulette.</p>` : ''}</div>
  <div class="sec"><div class="row"><h2>Case sélectionnée</h2><button class="btn" data-a="celloff">${off ? 'Ajouter' : 'Enlever'}</button></div>
  ${off ? '' : `<div class="sw">${Object.keys(C.COLORS).map(x => dot(x, B.col === x, 'bcol')).join('')}</div><div class="chips">${glassChip(B.col, 'bcol')}${softChip(B.col, 'bcol', C.SOFT[B.col] ? B.col : 'Soft gris foncé')}</div>${C.SOFT[B.col] ? `<div class="sw">${Object.keys(C.SOFT).map(x => dot(x, B.col === x, 'bcol')).join('')}</div>` : ''}<p class="soft" style="margin:12px 0 0">${C.SOFT[B.col] ? 'Touche un côté pour poser le Soft Panel, puis encore pour changer de motif : diagonal, rond, vertical, dos lisse, puis rien. Il va dans une case de 35 de haut, devant, au fond ou sur les côtés.' : B.col === C.VERRE ? 'Touche un côté pour poser une paroi en verre, puis encore pour l’enlever. ' + (C.faceOk(P, f.facade, 'porte', C.VERRE) ? 'Sur la façade, le deuxième appui met la porte en verre.' : 'Pas de porte en verre à cette taille.') : `Touche un côté pour poser un panneau ${esc(B.col.toLowerCase())}, puis encore pour changer de type : troué, intérieur, plante (grands trous pour les pots), puis rien. ${C.faceOk(P, f.facade, 'porte') ? 'Pour une porte, vois plus bas.' : 'Pas de porte à cette taille.'}`}</p>
  <div class="three" style="margin-top:10px">${Object.entries(f).map(([k, key]) => { const v = P.faces[key], [bg, ink] = v ? C.tint(...v.split('|')) : ['none', 'inherit']; const non = !C.faceOk(P, key, C.SOFT[B.col] ? 'diagonal' : '', B.col); return `<button class="chip${non && !v ? ' non' : ''}" data-a="face" data-v="${key}" aria-pressed="${!!v}" style="background:${bg};color:${ink};min-height:52px">${lab[k]}${non && !v ? '<br><small>n’existe pas</small>' : ''}${v && v.includes('|') ? '<br>' + esc(v.split('|')[1].replace(/^bas$/, '35 cm, en bas').replace('porte e', 'e')) : ''}</button>`; }).join('')}</div>${porteUI(B, c, r)}${potsUI(P, c, r)}${trays(B, c, r)}`}</div>
  <button class="btn big dark" style="margin-top:24px" data-a="bsave">Enregistrer</button></div></div>`;
}

/* ---------- Choix d'une pièce et réception ---------- */
const VAR = ['', 'porte', 'porte escamotable', 'plateau', 'tablette', 'troué', 'intérieur', 'plante', 'abîmé'];
const pickId = () => { const p = U.pick; return p.fam === 't' ? `t|${p.len}|${p.trou ? 'trou' : ''}` : p.fam === 'p' ? C.panelId(p.col, ...p.size.split('|'), p.v) : 's|' + p.s; };
// Support de penderie seul, d'après photo : embout noir qui entre dans le tube, patte plate, platine ronde à visser sous la plaque
const SUPPORT = `<svg class="sup" viewBox="0 0 62 44" fill="none" aria-hidden="true"><defs><linearGradient id="su-m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4f6f6"/><stop offset=".45" stop-color="#b3b8bb"/><stop offset="1" stop-color="#7d8386"/></linearGradient><linearGradient id="su-n" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#17181a"/><stop offset=".3" stop-color="#5a5e61"/><stop offset=".5" stop-color="#2b2d2f"/><stop offset="1" stop-color="#0f1011"/></linearGradient></defs>
<path d="M12 25 43 10.5 47 23.5 14 37Z" fill="url(#su-m)" stroke="#4a4f52" stroke-width=".8" stroke-linejoin="round"/>
<ellipse cx="48.6" cy="17.6" rx="9.6" ry="11.4" transform="rotate(-14 48.6 17.6)" fill="#6d7376"/><ellipse cx="47.4" cy="17" rx="9.6" ry="11.4" transform="rotate(-14 47.4 17)" fill="url(#su-m)" stroke="#4a4f52" stroke-width=".8"/>
<g fill="#33373a"><ellipse cx="45.4" cy="10.6" rx="1.7" ry="2.1"/><ellipse cx="49.6" cy="23.6" rx="1.7" ry="2.1"/><path d="m41.6 17.9 11-2.9.5 1.9-11 2.9Z"/></g>
<path d="M4.6 15.5h16.8v22c0 2.4-3.8 4.2-8.4 4.2s-8.4-1.8-8.4-4.2Z" fill="url(#su-n)"/><path d="M3.8 36.2c0 3 4.1 5 9.2 5s9.2-2 9.2-5v1.9c0 3-4.1 5-9.2 5s-9.2-2-9.2-5Z" fill="#26282a"/>
<ellipse cx="13" cy="15.5" rx="8.4" ry="3.9" fill="#3a3d40"/><path d="M7.6 8.4c0-1.6 2.4-2.8 5.4-2.8s5.4 1.2 5.4 2.8v6.2c0 1.6-2.4 2.8-5.4 2.8s-5.4-1.2-5.4-2.8Z" fill="url(#su-m)" stroke="#4a4f52" stroke-width=".7"/><ellipse cx="13" cy="8.4" rx="5.4" ry="2.8" fill="#eef0f0" stroke="#4a4f52" stroke-width=".7"/><ellipse cx="13" cy="8.5" rx="2.7" ry="1.4" fill="#2b2d2f"/><path d="M10.4 11.4v5M15.6 11.4v5" stroke="#4a4f52" stroke-width="1"/></svg>`;
// Connecteur de meubles (« Regalverbinder »), d'après photo : une tige à deux têtes entre les boules de deux meubles, et ses deux vis pointeau
const LIAISON = `<svg class="sup" viewBox="0 0 62 44" fill="none" aria-hidden="true"><defs><linearGradient id="li-h" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7f8588"/><stop offset=".2" stop-color="#f3f5f5"/><stop offset=".42" stop-color="#c3c8ca"/><stop offset=".62" stop-color="#6e7477"/><stop offset=".82" stop-color="#b6bbbd"/><stop offset="1" stop-color="#5b6063"/></linearGradient><linearGradient id="li-v" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#6e7477"/><stop offset=".3" stop-color="#f3f5f5"/><stop offset=".6" stop-color="#a9afb2"/><stop offset="1" stop-color="#5b6063"/></linearGradient></defs>
<g fill="url(#li-h)" stroke="#3f4447" stroke-width=".7" stroke-linejoin="round"><path d="M5 7.6h7v5H5zM50 7.6h7v5h-7z"/><path d="M1 5.4Q1 3.2 2.8 3.2L5.6 7v6.2l-2.8 3.8Q1 17 1 14.8ZM61 5.4q0-2.2-1.8-2.2L56.4 7v6.2l2.8 3.8Q61 17 61 14.8Z"/><path d="M11.4 5 13 3.4h36L50.6 5v10.2L49 16.8H13l-1.6-1.6Z"/></g>
<path d="M4 30.5 9.6 23.4q1.7-1.2 3.4 0l5.6 7.1v10q-7.3 4.4-14.6 0Z" fill="url(#li-v)" stroke="#3f4447" stroke-width=".7" stroke-linejoin="round"/><path d="M4 31.2q7.3 4 14.6 0M4 33.8q7.3 4 14.6 0M4 36.4q7.3 4 14.6 0M4 39q7.3 4 14.6 0" stroke="#3f4447" stroke-opacity=".7" stroke-width=".7"/><ellipse cx="11.3" cy="23.8" rx="1.7" ry="1" fill="#fff"/>
<path d="M36.6 30q0-6 7.6-6t7.6 6v5H36.6Z" fill="url(#li-v)" stroke="#3f4447" stroke-width=".7"/><path d="M37.2 27.4q7-3.6 14 0M36.7 29.6q7.5-3.8 15 0" stroke="#3f4447" stroke-opacity=".6" stroke-width=".7"/><circle cx="44.2" cy="34.8" r="7.6" fill="#d5d9da" stroke="#3f4447" stroke-width=".7"/><circle cx="44.2" cy="34.8" r="5.9" fill="#8d9396" stroke="#3f4447" stroke-width=".7"/><path d="M44.2 30.2l4 2.3v4.6l-4 2.3-4-2.3v-4.6Z" fill="#33373a"/><path d="M44.2 39.4l4-2.3-4-1.8-4 1.8Z" fill="#b6bbbd"/></svg>`;
const ROUE = f => `<svg class="roue" viewBox="0 0 78 78" fill="none" aria-hidden="true">${C.roulette(f)}</svg>`;
// pot seul, vu légèrement d'en haut
const POT = c => { const rond = (r, h) => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * 2 * Math.PI; return [39 + r * 2.95 * Math.cos(a), 21.5 - h * 2.75 + r * .8 * Math.sin(a)]; }); return `<svg class="roue" viewBox="0 0 78 78" fill="none" aria-hidden="true"><defs>${C.potDefs}</defs>${C.dessinPot(rond, c, 'bas', 2.95)}${C.dessinPot(rond, c, 'seul', 2.95)}</svg>`; };
// jeu de 2 équerres en T, d'après photo (usm-markt)
const EQUERRE = '<path d="M640 765 720 748 880 850 1070 980 1072 1030 1030 1057 820 935 210 1038 118 1030 111 962 170 940 700 862 636 815Z" fill="#e8eaeb" stroke="#4a4e51" stroke-width="7" stroke-linejoin="round"/><path d="M111 962 170 940 775 848 640 765 720 748 880 850 1070 980 1035 995 820 870 205 972Z" fill="#8f9497"/><path d="M820 870 1035 995 1030 1057 820 935Z" fill="#c3c8ca"/><path d="M634 768 656 777 657 818 636 806Z" fill="#202123"/><path d="M820 872V934M112 968 205 978 818 878" stroke="#fff" stroke-width="7"/><ellipse cx="260" cy="996" rx="30" ry="27" fill="#5b6063"/><ellipse cx="252" cy="992" rx="15" ry="16" fill="#202123"/><ellipse cx="702" cy="922" rx="27" ry="26" fill="#5b6063"/><ellipse cx="695" cy="918" rx="14" ry="15" fill="#202123"/><ellipse cx="935" cy="976" rx="13" ry="25" fill="#5b6063"/>', FIXATION = `<svg class="sup" viewBox="80 725 1400 690" fill="none" aria-hidden="true">${EQUERRE}<g transform="translate(390 330)">${EQUERRE}</g></svg>`;
// mécanisme de porte escamotable, schéma : deux profilés de guidage, et les deux leviers qui soulèvent la porte
const GUIDE = '<path d="M4 20 62 4l6 3v5L10 28l-6-3Z" fill="#b9bec0" stroke="#4a4e51" stroke-linejoin="round"/><path d="M4 20 62 4l6 3-58 16Z" fill="#eef0f1"/><path d="M10 23v5l58-16V7Z" fill="#8f9497"/><path d="M13 25 65 10.600" stroke="#33373a" stroke-width="1.400"/><path d="M50 13.500 34 34" stroke="#33373a" stroke-width="4.600" stroke-linecap="round"/><path d="M50 13.500 34 34" stroke="#d3d6d7" stroke-width="2.800" stroke-linecap="round"/><circle cx="50" cy="13.500" r="3" fill="#202123"/><circle cx="34" cy="34" r="3" fill="#202123"/>', MECA = `<svg class="sup" viewBox="0 0 96 62" fill="none" aria-hidden="true">${GUIDE}<g transform="translate(24 22)">${GUIDE}</g></svg>`;
// mécanisme de porte abattante, d'après photo (Hufnagel) : deux bras à ressort, bague au bout
const BRAS = '<path d="M31 21 13 36 2 42l2 2.500L21 40 36 28Z" fill="#c3c8ca" stroke="#4a4e51" stroke-width="1.200" stroke-linejoin="round"/><path fill-rule="evenodd" d="M88 2.500 52 8 29 14l2 14 58-6.500Q98 18 97 10.500 95.500 2.500 88 2.500ZM87 7.500a5.200 5.200 0 1 1 0 10.400 5.200 5.200 0 0 1 0-10.400ZM60 13l15-2.200v6L58 18.800Z" fill="#a4acab" stroke="#3f4447" stroke-width="1.200" stroke-linejoin="round"/><path d="M52 9.500 84 4" stroke="#eef0f0" stroke-width="1.600" stroke-linecap="round"/><path d="M33 7 57 3l4 3v8l-7 4-17 2.500L32 16Z" fill="#202123" stroke="#101112" stroke-width=".8"/><path d="M35 8.500 56 5" stroke="#5b6063" stroke-width="1.200"/>', MECAB = `<svg class="sup" viewBox="0 -2 116 84" fill="none" aria-hidden="true">${BRAS}<g transform="translate(16 35)">${BRAS}</g></svg>`;
const ICON = { 'mecanisme-abattante': MECAB, 'mecanisme-escamotable': MECA, 'fixation-coulissante': FIXATION, 'pot-terracotta': POT('terracotta'), 'pot-basalte': POT('basalte'), roulette: ROUE(false), 'roulette-frein': ROUE(true), boule: '<span class="ball" style="width:44px;height:44px"></span>', connecteur: '<span class="con"></span>', pied: '<span class="pied"></span>', 'pied-angle': '<span class="pied angle"></span>', 'connecteur-boule': LIAISON, 'support-penderie': SUPPORT };
function picker() {
  const p = U.pick, sizes = C.sizes(p.v, p.col), glass = p.col === C.VERRE, soft = C.SOFT[p.col];
  return `<div class="three">${[['t', 'Tubes'], ['p', 'Panneaux'], ['s', 'Boules']].map(([k, t]) => `<button class="chip${p.fam === k ? ' on' : ''}" data-a="pk" data-k="fam" data-v="${k}" aria-pressed="${p.fam === k}">${t}</button>`).join('')}</div>` + (
    p.fam === 't' ? `<label class="ck"><input type="checkbox" data-c="trou" ${p.trou ? 'checked' : ''}><span>Tube fendu</span></label><div style="margin-top:10px">${(p.trou ? C.FENDUS : C.TUBES).map(l => `<button class="pt${p.len === l ? ' on' : ''}" data-a="pk" data-k="len" data-v="${l}" aria-pressed="${p.len === l}"><b>${l}</b>${bar(l, Math.min(240, innerWidth - 134), 1, p.trou)}</button>`).join('')}</div>`
    : p.fam === 'p' ? `<div class="sw">${Object.keys(C.COLORS).map(c => dot(c, p.col === c, 'pkcol')).join('')}</div><div class="chips">${glassChip(p.col, 'pkcol')}${softChip(p.col, 'pkcol', soft ? p.col : 'Soft gris foncé')}</div>${soft ? `<div class="sw">${Object.keys(C.SOFT).map(c => dot(c, p.col === c, 'pkcol')).join('')}</div>` : ''}<b style="display:block;margin-top:12px">${soft ? 'Soft Panel ' + esc(p.col.slice(5)) + (p.v === 'vertical' ? ', dos ' + soft[2] : '') : glass ? ({ porte: 'Portes', tablette: 'Tablettes' }[p.v] || 'Panneaux') + ' en verre' : esc(p.col)}</b>${`<div class="chips">${(soft ? C.MOTIFS : glass ? ['', 'porte', 'tablette'] : VAR).map(v => `<button class="chip${p.v === v ? ' on' : ''}" data-a="pk" data-k="v" data-v="${v}" aria-pressed="${p.v === v}">${v === 'vertical' ? 'Vertical (duo)' : v ? v[0].toUpperCase() + v.slice(1) : glass ? 'Paroi' : 'Normal'}</button>`).join('')}</div>`}${bySide(sizes, s => s.split('|')[0]).map(r => `<div class="pans tailles">${r.map(s => { const [a, b] = s.split('|'); return `<button class="pan" data-a="pk" data-k="size" data-v="${s}" aria-pressed="${p.size === s}">${pane(C.panelId(p.col, a, b, p.v), LARGE.matches ? 1.2 : 1, '', p.size === s)}<em style="margin-top:9px">${fr(a)} × ${fr(b)}</em></button>`; }).join('')}</div>`).join('')}`
    : `<div class="sm">${Object.entries(C.SMALL).map(([k, n]) => `<button class="${p.s === k ? 'on' : ''}" data-a="pk" data-k="s" data-v="${k}" aria-pressed="${p.s === k}">${ICON[k]}${n}</button>`).join('')}</div>`);
}
const useful = id => S.projets.filter(p => C.projectState(S, p.id).lack[id]).map(p => p.nom);
function vRecu() {
  const n = U.tray.reduce((a, r) => a + r.n, 0);
  return `<h1>J'ai reçu</h1><div class="duo recu"><div class="g"><div style="margin-top:16px">${picker()}</div><div class="row" style="margin-top:18px">${stepper('qty', U.qty)}<button class="btn" style="flex:1;min-height:52px;border-radius:26px;font-weight:700" data-a="tadd">Ajouter</button></div><small style="display:block;margin-top:8px">${esc(C.name(pickId()))}</small></div><div class="d">
  <div class="tray"><h2>À ranger</h2>${U.tray.map((r, i) => { const u = useful(r.id); return `<div class="tr"><b>${r.n}</b>${thumb(r.id, 70)}<span><b style="font-weight:600">${esc(C.name(r.id))}</b>${u.length ? `<br><small>manque pour ${esc(u.join(', '))}</small>` : S.cherche?.[r.id] ? '<br><small>dans ta liste à chercher</small>' : ''}</span><button class="icon" style="width:44px;height:44px" data-a="tdel" data-v="${i}" aria-label="Retirer ${esc(C.name(r.id))}">×</button></div>`; }).join('') || '<p class="soft">Choisis une pièce, sa quantité, puis « Ajouter ».</p>'}
  <button class="btn big dark" style="margin-top:14px" data-a="ranger" ${n ? '' : 'disabled'}>${n ? `Ranger ${pl(n, 'pièce')} dans le stock` : 'Rien à ranger'}</button></div></div></div>`;
}

/* ---------- Réglages ---------- */
function sSettings() {
  sheet(`<h2>Réglages</h2><small>Version ${esc(VERSION)}</small>${window.PREVIEW ? '<p>Version d’essai : les changements restent dans ce navigateur. La sauvegarde en ligne arrivera avec la version installée.</p>' : `<div class="sec"><h2>Sauvegarde en ligne</h2><p id="sync" class="soft">${srv ? esc(status || 'Connecté') : 'Non connectée : tes données sont seulement sur cet appareil.'}</p>
  ${srv && weak ? '<p class="bad">Ton mot de passe est court. Choisis-en un de 4 ou 5 mots dans Cloudflare, puis reconnecte tes appareils.</p>' : ''}${srv ? '<div class="chips"><button class="btn" data-a="syncnow">Synchroniser</button><button class="btn" data-a="versions">Revenir en arrière</button></div><button class="link" data-a="logout">Déconnecter cet appareil</button>' : `<label class="f">Adresse du serveur<input type="url" id="surl" autocapitalize="off" value="${esc(API_URL)}" placeholder="https://usmplus-api….workers.dev"></label><label class="f">Mot de passe<input type="password" id="spass" autocomplete="current-password"></label><button class="btn big dark" style="margin-top:14px" data-a="login">Connecter</button>`}</div>`}
  <div class="sec"><h2>Mes données</h2><div class="chips"><button class="btn" data-a="import">Importer un fichier</button><button class="btn" data-a="export">${window.PREVIEW ? 'Copier mes données' : 'Exporter une sauvegarde'}</button>${S.meubles.length ? '<button class="btn" data-a="ecarts">Comparer listes et dessins</button>' : ''}</div></div>
  <div class="sec"><h2>Derniers changements</h2>${S.journal.slice(0, 15).map(j => `<div class="edit"><span>${esc(j.t)}</span><small>${esc(new Date(j.d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))}</small></div>`).join('') || '<p class="soft">Rien pour l’instant.</p>'}</div>`);
}

/* ---------- Affichage ---------- */
const VIEWS = { pieces: vPieces, meubles: vMeubles, projets: vProjets, recu: vRecu };
function render(top) {
  const y = scrollY, v = $('#view'), html = VIEWS[U.tab](); if (!RES.isConnected) document.body.append(RES);
  // d'un meuble à l'autre, l'écran est mis à jour sur place : rien ne clignote
  if (U.tab === 'meubles' && v.dataset.vue === 'meubles') morph(v, Object.assign(neuf(html), { className: v.className, id: 'view' })); else pose(v, html); v.dataset.vue = U.tab;
  $('#nav').innerHTML = '<span class="nom" aria-label="USM+">USM<i></i></span>' + [['pieces', 'Inventaire'], ['meubles', 'Meubles'], ['projets', 'Projets'], ['recu', '+ Reçu']].map(([k, t]) => `<button data-a="tab" data-v="${k}" class="${U.tab === k ? 'on' : ''}"${U.tab === k ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  scrollTo(0, top ? 0 : y); warn();
}
const sheetOpen = () => !$('#sheet').hidden;
function sheet(h) { $('#toast').hidden = true; const s = $('#sheet'), y = s.hidden ? 0 : s.firstChild.scrollTop; pose(s, `<div class="box" role="dialog" aria-modal="true"><div style="float:right;margin:-8px -10px 0 8px"><button class="icon" data-a="close" aria-label="Fermer">×</button></div>${h}</div>`); s.hidden = false; document.body.style.overflow = 'hidden'; s.firstChild.scrollTop = y; }
function close() { U.picking = null; $('#sheet').hidden = true; pose($('#sheet'), ''); document.body.style.overflow = ''; if (U.stale && !U.build) { U.stale = false; render(); } }
let tt; function toast(m, act, ms) { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${act ? '<button data-a="undo">Annuler</button>' : ''}`; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, ms || (act ? 7000 : 4000)); }
const clip = async (txt, msg) => { try { await navigator.clipboard.writeText(txt); toast(msg); } catch { sheet(`<h2>À copier</h2><textarea style="width:100%;height:240px;font-size:16px" readonly>${esc(txt)}</textarea>`); } };
const steps = { qty: () => ({ get: () => U.qty, set: n => U.qty = Math.max(1, n) }), sheetQty: () => ({ get: () => U.sheetQty, set: n => U.sheetQty = n }), ed: id => ({ get: () => U.ed.parts[id], set: n => U.ed.parts[id] = n }), cher: id => ({ get: () => S.cherche?.[id] || 0, set: n => { const o = { ...S.cherche }; n ? o[id] = n : delete o[id]; S.cherche = o; undo = null; save(); render(); } }) };
const bump = (el, d) => { const s = steps[el.dataset.k](el.dataset.v); s.set(Math.max(0, s.get() + d)); el.parentNode.querySelector('input').value = s.get(); };
const holdName = () => { const n = $('#edname'); if (n && U.ed) { U.ed.nom = n.value; const c = $('#edstock'); if (c) U.ed.stock = c.checked; } const b = $('#bname'); if (b && U.build) U.build.nom = b.value; };
// Les meubles de l'inventaire de départ (m1 à m15) gardent leur liste ; ceux montés depuis l'app suivent leur dessin
const suit = m => m && m.plan && !/^m\d{1,2}$/.test(m.id);
const sol = P => (P.hide || []).filter(k => /^s:\d+:0:/.test(k)).sort().join();   // boules du bas enlevées : leurs pieds partent aussi
// l'intérieur de la case sélectionnée : plateaux coulissants et tablettes intermédiaires, à trois hauteurs
function trays(B, c, r) { const P = B.plan, pos = C.places(P.rows[r] || 0), type = B.int || 'plateau', glass = B.col === C.VERRE, avant = type === 'plateau' && /\|plateau avant"/.test(B.was) && P.D > 35;
  if (!P.rows.length) return '';
  const ok = pos.length && C.faceOk(P, `p:${c}:${r}:0`, avant ? 'plateau avant' : type, B.col), pris = pos.some(n => P.faces[`p:${c}:${r}:${n}`]);
  const nom = type === 'plateau' ? 'Le plateau coulissant' : `La tablette ${glass ? 'en verre' : 'en métal'}`;
  return `<h3 style="margin:22px 0 0">À l’intérieur de la case</h3><div class="chips" style="margin-top:10px">${[['plateau', 'Plateau coulissant'], ['tablette', 'Tablette intermédiaire'], ['tringle', 'Tringle']].map(([v, n]) => `<button class="chip${type === v ? ' on' : ''}" data-a="bint" data-v="${v}" aria-pressed="${type === v}">${n}</button>`).join('')}</div>
  ${type === 'tringle' ? tringle(P, c, r) : `<p class="soft" style="margin:8px 0 0">${!pos.length ? 'Cette case est trop basse.' : !ok ? (C.SOFT[B.col] ? 'Le Soft Panel se pose debout. Pour l’intérieur, choisis une couleur, ou le verre pour une tablette.' : type === 'plateau' && glass ? 'Le plateau coulissant n’existe pas en verre. Choisis une couleur.' : `${nom} n’existe pas en ${fr(P.cols[c])} de large × ${fr(P.D)} de profondeur.`) : avant ? 'Ici, un plateau de 35 de profondeur, posé devant.' : type === 'tablette' && glass ? 'La tablette en verre se fixe sur des parois en métal.' : 'Entre la paroi de gauche et celle de droite.'}</p>${ok || pris ? `<div class="three" style="margin-top:10px">${pos.map(n => { const key = `p:${c}:${r}:${n}`, v = P.faces[key], [bg, ink] = v ? C.tint(v.split('|')[0]) : ['none', 'inherit']; return `<button class="chip" data-a="tray" data-v="${key}" aria-pressed="${!!v}" style="background:${bg};color:${ink};min-height:52px">${pos.length > 1 ? ['En haut', 'Au milieu', 'En bas'][n] : v ? '' : 'Ajouter'}${v ? (pos.length > 1 ? '<br>' : '') + v.split('|')[1].split(' ')[0] : ''}</button>`; }).join('')}</div>` : ''}`}`; }
function tringle(P, c, r) { const h = P.faces[`h:${c}:${r + 1}`], on = C.tringles(P).some(q => q[0] === c && q[1] === r), ok = C.tringleOk(P, c, r);
  return `<p class="soft" style="margin:8px 0 0">${ok ? `Un tube de ${Math.round(P.cols[c] * 10)} et un support de penderie, sous la plaque du dessus.` : P.rows[r] < 25 ? 'Cette case est trop basse.' : h ? 'La tringle se visse sous une plaque en métal, pas sous celle-ci.' : 'La tringle se fixe sous une plaque : pose d’abord un panneau sur le dessus de cette case.'}</p>${ok ? `<div class="three" style="margin-top:10px"><button class="chip${on ? ' on' : ''}" data-a="tring" data-v="${c}:${r}" aria-pressed="${on}" style="min-height:52px">${on ? 'Enlever' : 'Ajouter'}</button></div>` : ''}`; }
// Porte de la case : abattante (ou à charnières en verre) et coulissante, avec le choix de la couleur du plateau
function porteUI(B, c, r) { const P = B.plan, k = `f:${c}:${r}`, v = P.faces[k] || '', t = v.split('|')[1] || '', metal = !!C.COLORS[B.col], ok = x => C.faceOk(P, k, x, B.col), ab = ok('porte'), co = ok('coulissante'), es = ok('porte escamotable'); if (!P.rows.length || !(ab || co || es || /porte|coulissante/.test(t))) return '';
  const l = [['', 'Aucune'], ...(ab || t === 'porte' ? [['porte', metal ? 'Abattante' : 'En verre']] : []), ...(co || t === 'coulissante' ? [['coulissante', 'Coulissante']] : []), ...(es || t === 'porte escamotable' ? [['porte escamotable', 'Escamotable']] : [])], now = /porte|coulissante/.test(t) ? t : '', coul = v.split('|')[0], pk = C.plateauBas(P, c, r), pc = (/\|plateau/.test(P.faces[pk] || '') ? P.faces[pk] : v).split('|')[0];
  return `<h3 style="margin:22px 0 0">Porte</h3><div class="chips" style="margin-top:10px">${l.map(([x, n]) => `<button class="chip${now === x ? ' on' : ''}" data-a="typeporte" data-v="${x}" aria-pressed="${now === x}">${n}</button>`).join('')}</div>`
    + (t === 'porte escamotable' ? `<p class="soft" style="margin:8px 0 0">Elle se lève par le haut et rentre sous le panneau du dessus. Elle compte deux pièces : la porte (${esc(coul.toLowerCase())}) et son mécanisme. Il faut aussi un panneau à fentes, que l’app compte comme un panneau normal.</p>` : t === 'coulissante' ? `<p class="soft" style="margin:8px 0 0">Elle compte trois pièces : la porte (${esc(coul.toLowerCase())}), un plateau coulissant (${esc(pc.toLowerCase())}) et un jeu de fixations.</p>${metal && B.col !== pc ? `<button class="btn" style="margin-top:10px" data-a="platporte">Mettre le plateau en ${esc(B.col.toLowerCase())}</button>` : ''}` : metal && ab && !co ? `<p class="soft" style="margin:8px 0 0">${[35, 50].includes(P.D) ? 'Pas de porte coulissante à cette taille.' : 'La porte coulissante demande 35 ou 50 de profondeur.'}</p>` : ''); }
// Pots de fleur : proposés seulement si la case a un panneau plante dessus ou dessous
function potsUI(P, c, r) { return [[r + 1, 'dessus'], [r, 'dessous']].filter(([y]) => /\|plante$/.test(P.faces[`h:${c}:${y}`] || '')).map(([y, nom]) => { const n = C.pots(P.cols[c], P.D).length, ok = C.potOk(P, c, y), h = P.rows[y];
  return `<h3 style="margin:22px 0 0">Pots de fleur, panneau du ${nom}</h3><p class="soft" style="margin:8px 0 0">${!ok ? y === 0 ? 'Pas de pot ici : il descend de 15 cm sous le panneau et toucherait le sol.' : P.rows[y - 1] < 17.5 ? 'Pas de pot ici : il faut 17,5 cm de haut sous le panneau.' : 'Pas de pot ici : dans la case du dessous, un plateau, une tablette ou une porte escamotable gêne.' : 'Touche pour choisir : terracotta, basalte, puis rien.' + (y < P.rows.length && h < 25 && !P.off[`${c}:${y}`] ? ' USM conseille au moins 25 cm de haut au-dessus du panneau.' : '')}</p>${ok ? `<div class="three" style="margin-top:10px">${Array.from({ length: n }, (_, i) => { const k = `${c}:${y}:${i}`, v = (P.pots || {})[k], t = C.POTS[v]; return `<button class="chip" data-a="pot" data-v="${k}" aria-pressed="${!!t}" style="min-height:52px${t ? `;background:${t[0]};color:#17181a` : ''}">Pot${n > 1 ? ' ' + (i + 1) : ''}${t ? '<br>' + v : ''}</button>`; }).join('')}</div>` : ''}`; }).join(''); }
const noSize = (P, k, glass) => { if (C.SOFT[U.build?.col]) return /^[hp]/.test(k) ? 'Le Soft Panel se pose debout : devant, au fond ou sur un côté.' : 'Le Soft Panel va dans une case de 35 de haut et de 35, 50 ou 75 de large.'; const [a, b] = C.faceDim(P, k).sort((x, y) => x - y); return `Le panneau ${glass ? 'en verre ' : ''}${fr(a)} × ${fr(b)} n’existe pas.`; };
// après un changement de dimension : les panneaux qui n'existent pas partent, les portes et les troués impossibles deviennent des panneaux normaux
function trim(P) { let n = 0, d = 0, e = 0; for (const k of C.usedFaces(P)) { const [c, v] = P.faces[k].split('|'); if (C.faceOk(P, k, v, c)) continue; if (/coulissante|escamotable/.test(v || '') && C.faceOk(P, k, 'porte', c)) { P.faces[k] = c + '|porte'; e++; } else if (v && C.faceOk(P, k, '', c)) { P.faces[k] = c; d++; } else { delete P.faces[k]; n++; } }
  if (n || d || e) toast([e && `${pl(e, 'porte')} remplacée${e > 1 ? 's' : ''} par une porte abattante`, n && `${pl(n, 'panneau').replace('panneaus', 'panneaux')} retiré${n > 1 ? 's' : ''}`, d && `${pl(d, 'côté')} remplacé${d > 1 ? 's' : ''} par un panneau normal`].filter(Boolean).join(', ') + ' : cette taille n’existe pas.'); }
const fitCell = B => { B.cell = [Math.min(B.cell[0], B.plan.cols.length - 1), Math.min(B.cell[1], B.plan.rows.length - 1)]; };
const startBuild = o => { const p = o.plan ? copy(o.plan) : C.newPlan(); p.off ||= {}; p.hide ||= []; if (!p.rows.length) p.rows = [35]; U.build = { ...o, plan: p, was: JSON.stringify(p), cell: [0, 0], col: 'Blanc' }; U.tab = 'projets'; close(); render(1); };

const A = {
  tab: v => { U.tab = v; if (v === 'projets') { U.p = null; U.cher = false; } render(1); },
  free: v => { U.free = !!v; render(); }, sub: v => { U.sub = v; render(1); }, col: v => { U.col = v; render(); },
  piece: sPiece, close, settings: sSettings,
  setfree: id => { const n = U.sheetQty, o = S.libre[id] || 0; close(); if (n !== o) change(`${C.name(id)} : ${o} → ${n} en stock`, () => S.libre[id] = n); },
  inc: (_, e) => bump(e, 1), dec: (_, e) => bump(e, -1),
  undo: () => { if (!undo) return; S = JSON.parse(undo); undo = null; save(); render(); toast('Annulé'); },
  m: v => { U.m = v; render(1); },
  demonter: v => { const m = S.meubles.find(x => x.id === v); sheet(`<h2>Démonter « ${esc(m.nom)} » ?</h2><p>Ses ${C.sum(m.parts)} pièces retournent dans le stock libre et le meuble quitte le catalogue.</p><button class="btn big dark" data-a="demok" data-v="${v}">Démonter</button>`); },
  demok: v => { const m = S.meubles.find(x => x.id === v); close(); change(`${m.nom} démonté`, () => { S.libre = C.add(S.libre, m.parts); S.meubles = S.meubles.filter(x => x !== m); S.projets.forEach(p => p.demonte = (p.demonte || []).filter(x => x !== v)); }); scrollTo(0, 0); },
  medit: v => { const m = S.meubles.find(x => x.id === v); U.ed = { ...copy(m), stock: true }; sParts('Modifier le meuble', 'm'); },
  pedit: v => { const p = S.projets.find(x => x.id === v); U.ed = { id: v, nom: p.nom, parts: copy(C.partsOf(p)) }; sParts('Pièces du projet', 'p'); },
  edadd: v => { holdName(); sheet(`<h2>Ajouter une pièce</h2><div style="margin-top:14px">${picker()}</div><button class="btn big dark" style="margin-top:16px" data-a="edpick" data-v="${v}">Ajouter ${esc(C.name(pickId()).toLowerCase())}</button>${v === 'c' ? `<div class="sec"><label class="f">Ou autre chose<input type="text" id="chnom" maxlength="60" placeholder="Accessoire, meuble…"></label><button class="btn" style="margin-top:10px" data-a="chautre">Ajouter à la liste</button></div>` : ''}`); U.picking = v; },
  edpick: v => { const i = pickId(); if (v === 'c') { S.cherche = { ...S.cherche, [i]: (S.cherche?.[i] || 0) + 1 }; undo = null; save(); close(); render(); return toast(`${C.name(i)} ajouté à la liste`, '', 1600); } U.ed.parts[i] = (U.ed.parts[i] || 0) + 1; U.picking = null; sParts(v === 'm' ? 'Modifier le meuble' : 'Pièces du projet', v); },
  edsave: v => { holdName(); const e = U.ed, nom = e.nom.trim() || 'Sans nom', parts = C.clean(e.parts);
    if (v === 'p') { close(); return change(`${nom} modifié`, () => { const p = S.projets.find(x => x.id === e.id); p.nom = nom; if (JSON.stringify(parts) !== JSON.stringify(C.partsOf(p))) p.fixe = parts; }); }
    const m = S.meubles.find(x => x.id === e.id), diff = C.add(parts, m.parts, -1);
    if (e.stock) { const lack = Object.keys(diff).filter(i => diff[i] > (S.libre[i] || 0)); if (lack.length) return toast('Pas assez en stock : ' + lack.map(C.name).join(', ')); }
    close(); change(`${nom} modifié`, () => { if (e.stock) S.libre = C.add(S.libre, diff, -1); m.nom = nom; m.parts = parts; }); },
  p: v => { U.p = v || null; render(1); }, cher: v => { U.cher = !!v; render(1); },
  chcopie: () => { const m = C.manques(S), t = C.add(Object.fromEntries(Object.entries(m).map(([i, x]) => [i, x.n])), S.cherche || {}); clip('Pièces USM Haller à chercher :\n' + C.sorted(Object.keys(t)).map(i => `- ${t[i]} × ${C.name(i)}`).join('\n'), 'Liste copiée'); },
  chautre: () => { const n = $('#chnom').value.trim(); if (!n) return toast('Écris d’abord le nom de la pièce.'); const i = 'a|' + n; S.cherche = { ...S.cherche, [i]: (S.cherche?.[i] || 0) + 1 }; undo = null; save(); close(); render(); toast(`${n} ajouté à la liste`, '', 1600); },
  new: () => startBuild({ kind: 'new', nom: '' }), idea: v => { U.idea = U.ideas[v]; sIdee(); }, ibuy: () => { U.idea = U.buy; sIdee(); }, irest: v => { U.idea = U.rest[v]; $('#sheet').firstChild.scrollTop = 0; sIdee(); }, iver: v => { U.idea = U.vers[v]; sIdee(); },
  itype: v => { U.type = v; U.more = false; render(); }, iopt: () => { U.opt = !U.opt; render(); }, imore: () => { U.more = true; render(); },
  iedit: () => { const i = U.idea; startBuild({ kind: 'new', nom: freeName(C.TYPES[i.type]), plan: i.plan }); },
  iproj: () => { const p = newProject(U.idea); close(); U.p = p.id; change(`Projet ${p.nom} créé`, () => enter([p])); scrollTo(0, 0); },
  iall: () => { U.names = []; const l = U.ideas.map(i => { const p = newProject(i); U.names.push(p); return p; }); U.names = null; change(`${l.length} projets créés`, () => enter(l)); scrollTo(0, 0); },
  shape: v => { const m = S.meubles.find(x => x.id === v); startBuild({ kind: 'm', id: v, nom: m.nom, plan: m.plan }); }, 'shape-p': v => { const p = S.projets.find(x => x.id === v); startBuild({ kind: 'p', id: v, nom: p.nom, plan: p.plan }); },
  dem: v => { const p = S.projets.find(x => x.id === U.p), d = new Set(p.demonte || []); d.has(v) ? d.delete(v) : d.add(v); p.demonte = [...d]; undo = null; save(); render(); },
  buy: v => { const st = C.projectState(S, v), p = S.projets.find(x => x.id === v); clip(`${p.nom}, pièces à acheter :\n` + C.sorted(Object.keys(st.lack)).map(i => `- ${st.lack[i]} × ${C.name(i)}`).join('\n'), 'Liste copiée'); },
  monter: v => { const p = S.projets.find(x => x.id === v), d = S.meubles.filter(m => (p.demonte || []).includes(m.id)); sheet(`<h2>« ${esc(p.nom)} » est monté ?</h2><p>Ses pièces sortent du stock et il rejoint tes meubles.${d.length ? ` ${esc(d.map(m => m.nom).join(' et '))} ${d.length > 1 ? 'seront démontés' : 'sera démonté'}, le reste des pièces retourne au stock.` : ''}</p><button class="btn big dark" data-a="monok" data-v="${v}">Oui, c'est monté</button>`); },
  monok: v => { const p = S.projets.find(x => x.id === v), st = C.projectState(S, v); close(); if (C.sum(st.lack) || C.sum(st.attend)) return toast('Il manque maintenant des pièces pour ce projet.'); const id = uid('m');
    change(`${p.nom} monté`, () => { for (const m of S.meubles.filter(m => (p.demonte || []).includes(m.id))) S.libre = C.add(S.libre, m.parts); const gone = p.demonte || []; S.meubles = S.meubles.filter(m => !gone.includes(m.id)); const nm = Math.min(C.abattantes(st.need) - (st.need[C.MECA] || 0), (S.libre[C.MECA] || 0) - (st.need[C.MECA] || 0)); if (nm > 0) st.need = C.add(st.need, { [C.MECA]: nm }); S.libre = C.add(S.libre, st.need, -1);
      S.meubles.unshift({ id, nom: p.nom, plan: p.plan, parts: C.clean(st.need) }); S.projets = S.projets.filter(x => x !== p); S.projets.forEach(x => x.demonte = (x.demonte || []).filter(y => !gone.includes(y))); U.m = id; U.p = null; U.tab = 'meubles'; }); scrollTo(0, 0); },
  up: v => change('Ordre des projets changé', () => { const i = S.projets.findIndex(x => x.id === v); S.projets.unshift(...S.projets.splice(i, 1)); }),
  pdel: v => { const p = S.projets.find(x => x.id === v); U.p = null; change(`Projet ${p.nom} supprimé`, () => S.projets = S.projets.filter(x => x !== p)); scrollTo(0, 0); },
  bcancel: () => { const k = U.build.kind; U.build = null; if (k === 'm') U.tab = 'meubles'; render(1); }, leave: () => { U.build = null; close(); U.tab = U.next; render(1); },
  bsave: v => { holdName(); const B = U.build, nom = B.nom.trim() || 'Sans nom', plan = B.plan, all = C.edges({ ...plan, hide: [] }), nds = C.noeuds(plan); plan.hide = plan.hide.filter(k => k[0] === 's' ? nds.has(k.slice(2)) : all.has(k)); plan.faces = Object.fromEntries(C.usedFaces(plan).map(k => [k, plan.faces[k]])); if (plan.pots) { plan.pots = Object.fromEntries(C.potsDe(plan).map(([c, y, n, col]) => [`${c}:${y}:${n}`, col])); if (!Object.keys(plan.pots).length) delete plan.pots; } if (plan.tringles) { plan.tringles = C.tringles(plan).map(q => q.join(':')); if (!plan.tringles.length) delete plan.tringles; }
    const m0 = B.kind === 'm' && S.meubles.find(x => x.id === B.id), was0 = JSON.parse(B.was), diff = suit(m0) ? C.suivre(m0.parts, was0, plan, JSON.stringify({ ...was0, hide: 0 }) !== JSON.stringify({ ...plan, hide: 0 }) || sol(was0) !== sol(plan), true) : {}, ids = C.sorted(Object.keys(diff));
    if (ids.length && v !== 'ok') return sheet(`<h2>La liste de pièces suit le dessin</h2><div class="sec">${ids.map(i => `<div class="edit"><span class="row" style="justify-content:flex-start"><span style="width:62px;flex:none">${thumb(i, 56)}</span><span>${esc(C.name(i))}</span></span><b style="font-size:20px;white-space:nowrap">${diff[i] > 0 ? '+' : '−'} ${Math.abs(diff[i])}</b></div>`).join('')}</div>
      <label class="ck" style="margin-top:8px"><input type="checkbox" id="sustock" checked><span>Prendre ces pièces dans le stock, ou les y remettre</span></label><button class="btn big dark" style="margin-top:12px" data-a="bsave" data-v="ok">Enregistrer</button>`);
    const stock = ids.length && $('#sustock')?.checked;
    if (stock) { const lack = ids.filter(i => diff[i] > (S.libre[i] || 0)); if (lack.length) return toast('Pas assez en stock : ' + lack.map(C.name).join(', ')); }
    if (ids.length) close(); U.build = null;
    // supprimé entre-temps sur un autre appareil : le dessin n'est pas perdu, il devient un projet
    if (B.kind !== 'new' && !(B.kind === 'm' ? S.meubles : S.projets).some(x => x.id === B.id)) B.kind = 'new';
    if (B.kind === 'm') { U.tab = 'meubles'; U.m = B.id; change(`${nom} dessiné`, () => { const m = S.meubles.find(x => x.id === B.id); m.nom = nom; m.plan = plan; if (ids.length) { m.parts = C.clean(C.add(m.parts, diff)); if (stock) S.libre = C.add(S.libre, diff, -1); } }); }
    else if (B.kind === 'p') change(`${nom} redessiné`, () => { const p = S.projets.find(x => x.id === B.id), touched = JSON.stringify(plan) !== B.was, dessine = !!p.plan; p.nom = nom; p.plan = plan;
      // la liste suit le dessin par différence, comme pour un meuble : les ajustements faits à la main restent.
      // Un projet qui avait une liste sans dessin la garde telle quelle (listes de l'Excel)
      const was = JSON.parse(B.was); if (touched && p.fixe && dessine) p.fixe = C.clean(C.add(p.fixe, C.suivre(p.fixe, was, plan, JSON.stringify({ ...was, hide: 0 }) !== JSON.stringify({ ...plan, hide: 0 }) || sol(was) !== sol(plan)))); });
    else { const id = uid('p'); U.p = id; change(`Projet ${nom} créé`, () => S.projets.push({ id, nom, plan, demonte: [] })); } scrollTo(0, 0); },
  // un appui sélectionne la case, un second l'enlève ; un appui sur une case vide la remet
  cell: v => { const B = U.build, same = B.cell.join(':') === v; B.cell = v.split(':').map(Number); if (same || B.plan.off[v]) return A.celloff(); render(); }, celloff: () => { const B = U.build, k = B.cell.join(':'); if (B.plan.off[k]) delete B.plan.off[k]; else if (C.cells(B.plan).length > 1) B.plan.off[k] = 1; else return toast('Il faut garder au moins une case.'); render(); },
  bcol: v => { U.build.col = v; render(); },
  face: k => { const B = U.build, F = B.plan.faces, c = (F[k] || '').split('|')[0], soft = C.SOFT[B.col], glass = B.col === C.VERRE || !!soft, un = soft ? 'diagonal' : '', non = !C.faceOk(B.plan, k, un, B.col); if (non && (!F[k] || (glass && c !== B.col))) return toast(noSize(B.plan, k, glass)); const now = (F[k] || '').split('|')[1] || '';
    // le fond posé en bas d'une case plus haute n'est proposé que sur un meuble qui en a déjà
    const l = (soft ? [...C.MOTIFS, 'lisse'] : ['', ...(/\|bas"/.test(B.was) ? ['bas'] : []), 'troué', 'intérieur', 'plante', 'porte', 'coulissante', 'porte escamotable']).filter(v => C.faceOk(B.plan, k, v, B.col)), n = l.indexOf(now);
    if (!F[k] || (c !== B.col && !non)) F[k] = B.col + (soft ? '|diagonal' : now === 'bas' && C.COLORS[B.col] ? '|bas' : ''); else if (n < 0 || n === l.length - 1) delete F[k]; else F[k] = B.col + '|' + l[n + 1]; render(); },
  // compare chaque liste de pièces à son dessin ; copie : la même chose en texte
  ecarts: v => { const l = [...S.meubles.map(m => [m, m.parts, true]), ...S.projets.filter(p => p.fixe).map(p => [p, p.fixe])], ok = [], sans = [], non = [];
    for (const [m, parts, meuble] of l) { if (!m.plan) { sans.push(m.nom); continue; } const e = C.ecarts(parts, m.plan, meuble); e.nombre.length || e.type.length ? non.push([m.nom, e]) : ok.push(m.nom); }
    const bout = [ok.length && `Aucun écart : ${ok.join(', ')}.`, sans.length && `Pas de dessin : ${sans.join(', ')}.`].filter(Boolean);
    if (v === 'copie') return clip(['Écarts entre listes et dessins', ...non.map(([n, e]) => `\n${n}\n` + [...e.nombre, ...e.type.map(x => [...x, 1])].map(([i, a, b, t]) => `- ${C.name(i)}${t ? ' (type)' : ''} : liste ${a}, dessin ${b}`).join('\n')), '\n' + bout.join('\n')].join('\n'), 'Écarts copiés');
    const rows = (t, x) => x.length ? `<table class="ec"><thead><tr><th>${t}</th><th>Liste</th><th>Dessin</th><th>Écart</th></tr></thead><tbody>${x.map(([i, a, b]) => `<tr><td>${esc(C.name(i))}</td><td>${a}</td><td>${b}</td><td><b>${a > b ? '+' : '−'}${Math.abs(a - b)}</b></td></tr>`).join('')}</tbody></table>` : '';
    sheet(`<h2>Listes et dessins</h2>${non.map(([n, e]) => `<div class="sec"><h3 style="margin:0">${esc(n)}</h3>${rows('Nombre', e.nombre)}${rows('Type de panneau', e.type)}</div>`).join('') || '<p>Tout correspond.</p>'}<div class="sec">${bout.map(t => `<p>${esc(t)}</p>`).join('')}<small style="display:block">Les pieds, roulettes et connecteurs de meubles ne sont pas comparés. Un tube fendu compte comme un tube, un panneau abîmé comme un panneau normal.</small></div>${non.length ? '<button class="btn big dark" style="margin-top:14px" data-a="ecarts" data-v="copie">Copier les écarts</button>' : ''}`); },
  tring: k => { const P = U.build.plan, l = P.tringles || []; P.tringles = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; if (!P.tringles.length) delete P.tringles; render(); },
  roues: v => { const P = U.build.plan; if (C.ROUES.includes(v)) P.roues = v; else delete P.roues; render(); },
  pot: k => { const P = U.build.plan, l = ['', ...Object.keys(C.POTS)], p = { ...P.pots }, v = l[(l.indexOf(p[k] || '') + 1) % l.length]; if (v) p[k] = v; else delete p[k]; if (Object.keys(p).length) P.pots = p; else delete P.pots; render(); },
  porte: k => { OUV.vise[k] = !OUV.vise[k]; if (k[0] === 'f' && !OUV.vise[k]) for (const q of OUV.liste) if (q[0] === 'p' && porteDe(q) === k) OUV.vise[q] = false; if (k[0] === 'p' && OUV.vise[k] && OUV.liste.includes(porteDe(k))) OUV.vise[porteDe(k)] = true; bouge(); }, portes: () => { const o = !OUV.liste.every(k => OUV.vise[k]); for (const k of OUV.liste) OUV.vise[k] = o; bouge(); },
  typeporte: v => { const B = U.build, P = B.plan, [c, r] = B.cell, k = `f:${c}:${r}`, pk = C.plateauBas(P, c, r), F = P.faces, av = (F[k] || '').split('|')[0], col = v && C.faceOk(P, k, v, B.col) ? B.col : av; if (!v) delete F[k]; else F[k] = col + '|' + v;
    if (v === 'coulissante' && /\|tablette/.test(F[pk] || '')) { delete F[pk]; toast('La tablette du bas est remplacée par le plateau de la porte.'); }
    if (v === 'porte escamotable' && F[`p:${c}:${r}:0`]) { delete F[`p:${c}:${r}:0`]; toast('Le plateau du haut est enlevé : la porte rentre à cet endroit.'); } render(); if (v === 'coulissante') { const f = C.facesOf(c, r); if (!F[f.gauche] || !F[f.droite]) toast('Pense aux parois de gauche et de droite : les glissières s’y fixent.'); } },
  platporte: () => { const B = U.build, F = B.plan.faces, [c, r] = B.cell, pk = C.plateauBas(B.plan, c, r); if (F[`f:${c}:${r}`].split('|')[0] === B.col) delete F[pk]; else F[pk] = B.col + '|plateau'; render(); },
  bint: v => { U.build.int = v; render(); },
  tray: k => { const B = U.build, P = B.plan, F = P.faces, [, c, r] = k.split(':'), type = B.int || 'plateau', glass = B.col === C.VERRE;
    const v = type === 'plateau' && /\|plateau avant"/.test(B.was) && C.faceOk(P, k, 'plateau avant', B.col) ? 'plateau avant' : type, neuf = B.col + '|' + v;
    if (k.endsWith(':0') && C.estEscamote(P, c, r)) return toast('Cette place est prise par la porte escamotable quand elle est ouverte.');
    if (type === 'tablette' && C.estCoulisse(P, c, r) && k === C.plateauBas(P, c, r)) return toast('Cette place est prise par le plateau de la porte coulissante.');
    if (C.SOFT[B.col] && !F[k]) return toast('Choisis une couleur ou le verre : le Soft Panel se pose debout.');
    if (F[k] && (F[k] === neuf || !C.faceOk(P, k, v, B.col))) { delete F[k]; return render(); }
    F[k] = neuf; const f = C.facesOf(+c, +r), murs = [F[f.gauche], F[f.droite]]; render();
    if (murs.some(m => !m)) toast(`Pense aux parois de gauche et de droite : ${type === 'plateau' ? 'les glissières s’y fixent' : 'la tablette s’y fixe'}.`); else if (type === 'tablette' && glass && murs.some(m => !C.COLORS[m.split('|')[0]])) toast('La tablette en verre ne se monte qu’avec des parois en métal à gauche et à droite.'); },
  grow: v => { const P = U.build.plan, i = P[v].length; P[v].push(P[v][i - 1]);
    // la nouvelle rangée reprend les panneaux de la précédente
    for (const [k, f] of Object.entries(P.faces)) { const [t, a, b, n] = k.split(':').map((x, j) => j ? +x : x), z = n === undefined ? '' : ':' + n; if (v === 'rows') { if (t === 'h' ? b === i : b === i - 1) P.faces[`${t}:${a}:${b + 1}${z}`] = f; } else if (t === 'v' ? a === i : a === i - 1) P.faces[`${t}:${a + 1}:${b}${z}`] = f; } render(); },
  shrink: v => { const B = U.build, P = B.plan, i = P[v].length - 1; P[v].pop(); for (const k in P.off) if (+k.split(':')[v === 'cols' ? 0 : 1] === i) delete P.off[k]; if (!C.cells(P).length) P.off = {}; P.faces = Object.fromEntries(C.usedFaces(P).map(k => [k, P.faces[k]])); fitCell(B); render(); },
  pk: (v, e) => { const p = U.pick; p[e.dataset.k] = e.dataset.k === 'len' ? +v : v; if (!C.sizes(p.v, p.col).includes(p.size)) p.size = '35|75'; repick(); }, pkcol: v => { const p = U.pick; p.col = v; if (v === C.VERRE && !/^(porte|tablette)$/.test(p.v)) p.v = ''; if (C.SOFT[v]) { if (!C.MOTIFS.includes(p.v)) p.v = 'diagonal'; } else if (C.MOTIFS.includes(p.v)) p.v = ''; if (!C.sizes(p.v, v).includes(p.size)) p.size = '35|75'; repick(); },
  tadd: () => { const id = pickId(), t = U.tray.find(r => r.id === id); t ? t.n += U.qty : U.tray.unshift({ id, n: U.qty }); U.qty = 1; holdTray(); render(); toast(`${C.name(id)} ajouté à la liste`, '', 1600); },
  tdel: v => { U.tray.splice(+v, 1); holdTray(); render(); },
  ranger: () => { const t = U.tray, n = t.reduce((a, r) => a + r.n, 0); U.tray = []; holdTray(); change(`${pl(n, 'pièce')} rangée${n > 1 ? 's' : ''} dans le stock`, () => { const x = C.recu(S, t); S.libre = x.libre; if (S.cherche) S.cherche = x.cherche; }); },
  import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!C.valid(d)) throw 0; U.imp = C.tidy(d); sheet(`<h2>Importer cet inventaire ?</h2><p>${pl(C.sum(d.libre), 'pièce')} en stock, ${pl(d.meubles.length, 'meuble')} et ${pl(d.projets.length, 'projet')}.${hasData() ? ' Ils remplaceront ce qu’il y a dans l’app.' : ''}</p><button class="btn big dark" data-a="impok">Importer</button>`); } catch { toast('Ce fichier n’est pas un inventaire de l’app.'); } }; i.click(); },
  impok: () => { close(); U.p = null; change('Inventaire importé', () => { S = U.imp; U.m = firstM(); }); if (!srv) migrate(); },
  export: () => { const t = JSON.stringify(S, null, 1); if (window.PREVIEW) return clip(t, 'Données copiées'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); const d = new Date(); a.download = `usmplus-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; a.click(); },
  login: async (_, e) => { const url = $('#surl').value.trim().replace(/\/+$/, ''), mdp = $('#spass').value; if (!/^https:\/\//.test(url) && !/^http:\/\/localhost/.test(url)) return toast('L’adresse doit commencer par https://'); e.disabled = true; srv = { url, mdp };
    try { await sync(true); keep(CFG, srv); if (!U.conf) { close(); toast('Connecté'); } } catch (x) { srv = null; e.disabled = false; toast(x.message); } },
  versions: async (_, e) => { e.disabled = true; try { const l = (await api('GET', null, '/api/versions')).versions.map(v => ({ ...v, d: new Date(v.date.replace(' ', 'T') + 'Z') })), days = new Set(), far = l.filter((v, i) => { const k = v.d.toDateString(), first = !days.has(k); days.add(k); return i && (first || i < 16); });
    sheet(`<h2>Revenir en arrière</h2><p class="soft">Choisis une version de ton inventaire. Rien n’est changé avant que tu confirmes.</p>${far.map(v => `<button class="edit" style="border:0;border-bottom:1px solid var(--line);background:none;text-align:left;width:100%;min-height:50px" data-a="vsee" data-v="${+v.rev}"><b>${v.d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</b><span>${v.d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></button>`).join('') || '<p>Pas encore d’ancienne version.</p>'}`); } catch (x) { e.disabled = false; toast(x.message === 'Introuvable' ? 'Le serveur n’est pas encore à jour, réessaie dans quelques minutes.' : 'Impossible de lire les versions pour le moment.'); } },
  vsee: async (v, e) => { e.disabled = true; try { const r = await api('GET', null, '/api/etat?rev=' + +v); if (!C.valid(r.data)) throw 0; const d = C.tidy(r.data); U.imp = d; const all = x => C.sum(x.libre) + x.meubles.reduce((a, m) => a + C.sum(m.parts), 0);
    sheet(`<h2>Reprendre cette version ?</h2><p>Elle contient ${pl(all(d), 'pièce')}, ${pl(d.meubles.length, 'meuble')} et ${pl(d.projets.length, 'projet')}. Aujourd’hui : ${pl(all(S), 'pièce')}, ${pl(S.meubles.length, 'meuble')} et ${pl(S.projets.length, 'projet')}.</p><button class="btn big dark" data-a="vback">Reprendre cette version</button><small style="display:block;margin-top:10px">La version actuelle reste dans la liste, tu pourras y revenir.</small>`); } catch { e.disabled = false; toast('Impossible de lire cette version.'); } },
  vback: () => { close(); U.p = null; const maj = S.maj; change('Ancienne version reprise', () => { S = U.imp; S.maj = maj; U.m = firstM(); }); },
  logout: () => { srv = null; try { localStorage.removeItem(CFG); } catch {} sSettings(); }, syncnow: () => { delete srv.bad; return sync(); },
  'keep-here': () => { L.rev = U.conf.rev; U.conf = null; keep(CFG, srv); L.dirty = true; close(); save(); }, 'keep-there': () => { const r = U.conf; U.conf = null; keep(CFG, srv); close(); take(r); render(); },
};
function tapBoule(k) { const P = U.build.plan, off = P.hide.includes(k); holdName(); P.hide = off ? P.hide.filter(h => h !== k) : [...P.hide, k]; render(); toast(`Boule ${off ? 'remise' : 'enlevée'}`, 0, 1800); }
// Tube ou boule visible le plus proche du doigt, dans un rayon de 16 px ; une boule est petite, elle passe d'abord si on la touche presque
function tapTube(x, y) {
  let best = null, bd = 1e9; for (const b of document.querySelectorAll('[data-tubes] [data-e^="s:"]')) { const r = b.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, d = Math.hypot(cx - x, cy - y); if (d < bd && d <= Math.min(10, r.width) && document.elementFromPoint(cx, cy)?.closest('[data-e]')?.dataset.e === b.dataset.e) { best = b.dataset.e; bd = d; } }
  if (best) return tapBoule(best);
  for (let r = 0; r <= 16; r += 2) for (let i = 0, n = r ? 16 : 1; i < n; i++) { const t = document.elementFromPoint(x + r * Math.cos(i / n * 6.2832), y + r * Math.sin(i / n * 6.2832))?.closest('[data-e]'); if (!t) continue; if (t.dataset.e[0] === 's') return tapBoule(t.dataset.e);
    const P = U.build.plan, k = t.dataset.e, off = P.hide.includes(k), len = C.edges({ ...P, hide: [] }).get(k);
    if (!off && C.edges(P).size < 2) return; holdName(); P.hide = off ? P.hide.filter(h => h !== k) : [...P.hide, k]; render(); return toast(`Tube ${len} mm ${off ? 'remis' : 'enlevé'}`, 0, 1800); } }
const repick = () => U.picking && sheetOpen() ? A.edadd(U.picking) : render();
document.addEventListener('click', e => {
  if (e.target.id === 'sheet' && !U.conf) return close();
  if (U.build && e.target.closest('[data-tubes]')) return tapTube(e.clientX, e.clientY);
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
  if (a === 'undo') $('#toast').hidden = true;
  if (a === 'tab' && U.build) { U.next = b.dataset.v; holdName(); return sheet(`<h2>Quitter le dessin ?</h2><p>Ce que tu as dessiné ne sera pas gardé.</p><button class="btn big dark" data-a="leave">Quitter sans enregistrer</button>`); }
  holdName(); if (a === 'close') { U.picking = null; U.conf = null; } 
  // la fiche ouverte peut parler d'un meuble supprimé ou d'un projet modifié sur un autre appareil
  try { const p = A[a](b.dataset.v, b); p?.catch?.(gone); } catch (x) { gone(x); }
});
function gone(x) { console.warn(x); close(); U.build = null; render(); toast('Ça vient de changer sur un autre appareil. Réessaie.'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen() && !U.conf) close(); });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.q) { const s = steps[d.q](d.v); s.set(Math.max(0, Math.round(+t.value) || 0)); t.value = s.get(); }
  else if (d.b) { holdName(); const P = U.build.plan; d.b === 'D' ? P.D = +t.value : P[d.b][+d.i] = +t.value; trim(P); render(); }
  else if (d.c === 'keep') { U.keep = t.checked; render(); } else if (d.c === 'prio') U.prio = t.checked; else if (d.c === 'maxi') { U.maxi[d.i] = +t.value || 0; render(); } else if (d.c === 'idem') { U.dem = t.value; render(); } else if (d.c === 'trou') { const p = U.pick; p.trou = t.checked; if (p.trou && !C.FENDUS.includes(p.len)) p.len = 750; repick(); }
});
// Comme une app : ni pincement ni double-tap pour zoomer (Safari ignore le réglage de la page)
for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (srv && (!document.hidden || L.dirty)) sync(); });
addEventListener('online', () => sync());
render(); if (srv) sync(); else migrate();
if ('serviceWorker' in navigator && !window.PREVIEW && location.protocol === 'https:') {
  // Nouvelle version : l'app se recharge toute seule, sauf si tu es en train de saisir quelque chose
  const had = !!navigator.serviceWorker.controller; let fresh = false;
  const go = () => { if (fresh && !U.build && !sheetOpen() && !U.tray.length) { fresh = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; go(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) { r.update().catch(() => {}); go(); } })).catch(() => {});
}
}
