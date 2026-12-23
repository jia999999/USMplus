// Calculs de l'app : pièces, plans de meubles, manques, idées. Aucun affichage ici.
// Une pièce est désignée par un texte : « t|750|trou », « p|Blanc|35|75|porte », « s|boule », « a|Nuancier ».
const Core = (() => {
  // ordre d'affichage : arc-en-ciel, puis teintes naturelles, puis du blanc au noir
  const COLORS = {
    Rouge: ['#a3171c', '#ffffff'], Orange: ['#e2540c', '#ffffff'], Jaune: ['#f0b323', '#17181a'], Olive: ['#6f6a3a', '#ffffff'],
    Vert: ['#2c6b47', '#ffffff'], Tiffany: ['#7fd3cb', '#17181a'], Bleu: ['#1d5dad', '#ffffff'], 'Bleu acier': ['#22344a', '#ffffff'],
    Rose: ['#eba6b9', '#17181a'], Marron: ['#54331f', '#ffffff'], Beige: ['#d9c39a', '#17181a'], Blanc: ['#fbfbf8', '#17181a'],
    'Gris clair': ['#b9bcbb', '#17181a'], 'Gris foncé': ['#6c7073', '#ffffff'], Anthracite: ['#383d41', '#ffffff'], Noir: ['#1b1c1e', '#ffffff'],
  };
  const TUBES = [750, 660, 500, 395, 350, 275, 250, 200, 175, 150, 125, 100];
  const SMALL = { boule: 'Boule', connecteur: 'Connecteur', pied: 'Pied', 'pied-angle': "Pied d'angle", 'connecteur-boule': 'Connecteur de boules', 'support-penderie': 'Support de penderie' };
  const C2 = c => (COLORS[c] || [])[1] === '#ffffff';   // couleur foncée ?
  const fr = n => String(n).replace('.', ',');
  const panelId = (col, a, b, v = '') => { const [x, y] = [+a, +b].sort((m, n) => m - n); return `p|${col}|${x}|${y}|${v}`; };
  const parse = id => {
    const p = id.split('|');
    if (p[0] === 't') return { fam: 't', len: +p[1], v: p[2] || '' };
    if (p[0] === 'p') return { fam: 'p', col: p[1], a: +p[2], b: +p[3], v: p[4] || '' };
    return { fam: p[0], name: p.slice(1).join('|') };
  };
  const name = id => {
    const p = parse(id);
    if (p.fam === 't') return `Tube ${p.len} mm${p.v ? ' fendu' : ''}`;   // « trou » dans l'identifiant = tube fendu
    if (p.fam === 'p') { const w = /^(porte|plateau)/.exec(p.v), rest = w ? p.v.slice(w[1].length) : p.v ? ' ' + p.v : '';
      return `${w ? w[1][0].toUpperCase() + w[1].slice(1) : 'Panneau'} ${fr(p.a)} × ${fr(p.b)}${rest}, ${p.col.toLowerCase()}`; }
    return p.fam === 's' ? SMALL[p.name] || p.name : p.name;
  };
  const add = (a, b, k = 1) => { const o = { ...a }; for (const i in b) { o[i] = (o[i] || 0) + k * b[i]; } return o; };
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, n]) => n));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  // ordre d'affichage : petites pièces, tubes du plus long au plus court, panneaux par couleur (panneaux, plateaux, portes ; par petit côté puis grand côté)
  const kind = v => /^porte/.test(v) ? 2 : /^plateau/.test(v) ? 1 : 0;
  const order = id => { const p = parse(id);
    return p.fam === 's' ? Object.keys(SMALL).indexOf(p.name) : p.fam === 't' ? 1000 - p.len + (p.v ? .5 : 0)
      : p.fam === 'p' ? 2000 + Object.keys(COLORS).indexOf(p.col) * 1e5 + kind(p.v) * 3e4 + p.a * 200 + p.b + (p.v ? .5 : 0) : 9e6; };
  const sorted = ids => [...ids].sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'fr'));

  /* Plan : { cols:[largeurs], rows:[hauteurs, du bas vers le haut], D: profondeur, off:{'c:r':1}, faces:{clé:'Couleur|variante'}, hide:[tubes absents] }
     Faces : h:c:niveau (horizontale), v:x:r (côté), b:c:r (fond), f:c:r (façade). Dimensions en cm. */
  const cells = pl => { const o = []; pl.cols.forEach((_, c) => (pl.rows.length ? pl.rows : [0]).forEach((_, r) => { if (!(pl.off || {})[`${c}:${r}`]) o.push([c, r]); })); return o; };
  const facesOf = (c, r) => ({ bas: `h:${c}:${r}`, haut: `h:${c}:${r + 1}`, gauche: `v:${c}:${r}`, droite: `v:${c + 1}:${r}`, fond: `b:${c}:${r}`, facade: `f:${c}:${r}` });
  function edgesOf(pl, c, r) {
    const e = [], flat = !pl.rows.length, W = pl.cols[c], H = pl.rows[r] || 0;
    for (const l of flat ? [0] : [r, r + 1]) { e.push([`w:${c}:${l}:0`, W], [`w:${c}:${l}:1`, W], [`d:${c}:${l}`, pl.D], [`d:${c + 1}:${l}`, pl.D]); }
    if (!flat) for (const x of [c, c + 1]) for (const z of [0, 1]) e.push([`v:${x}:${r}:${z}`, H]);
    return e.filter(([k]) => !(pl.hide || []).includes(k));
  }
  function edges(pl) { const m = new Map(); for (const [c, r] of cells(pl)) for (const [k, l] of edgesOf(pl, c, r)) m.set(k, Math.round(l * 10)); return m; }
  function faceId(pl, key) {
    const [t, x, y] = key.split(':'), [col, v] = pl.faces[key].split('|');
    const [a, b] = t === 'h' ? [pl.D, pl.cols[x]] : t === 'v' ? [pl.D, pl.rows[y]] : [pl.rows[y], pl.cols[x]];
    return panelId(col, a, b, v);
  }
  const usedFaces = pl => { const ok = new Set(); for (const [c, r] of cells(pl)) { const f = facesOf(c, r); (pl.rows.length ? Object.values(f) : [f.bas]).forEach(k => ok.add(k)); }
    return Object.keys(pl.faces).filter(k => pl.faces[k] && ok.has(k)); };
  function calc(pl) {
    const o = {}, inc = (k, n = 1) => { if (n) o[k] = (o[k] || 0) + n; };
    const nodes = new Set(), low = {}, flat = !pl.rows.length;
    for (const [c, r] of cells(pl)) for (const x of [c, c + 1]) for (const z of [0, 1]) for (const l of flat ? [0] : [r, r + 1]) {
      nodes.add(`${x}:${l}:${z}`); if (l === 0) low[`${x}:${z}`] = 1; }
    const e = edges(pl);
    inc('s|boule', nodes.size); inc('s|connecteur', e.size * 2); inc('s|pied', Object.keys(low).length);
    for (const l of e.values()) inc(`t|${l}|`);
    for (const k of usedFaces(pl)) inc(faceId(pl, k));
    return o;
  }
  const dims = pl => ({ W: pl.cols.reduce((a, b) => a + b, 0), D: pl.D, H: pl.rows.reduce((a, b) => a + b, 0) });

  /* Dessin en perspective : du fond vers l'avant, de gauche à droite et de bas en haut.
     lack = { longueur: nombre manquant } colore ces tubes en orange. */
  // tubes manquants : lesquels colorer en orange
  function badEdges(pl, lack) { const left = { ...lack }, bad = new Set(); for (const [key, len] of [...edges(pl)].reverse()) if (left[len] > 0) { left[len]--; bad.add(key); } return bad; }
  const FOOT = 0.936;   // largeur / hauteur de l'image du pied
  function draw(pl, { w, h, max = 4, lack, edge = 1, pad = 7, feet: [nf, na] = [0, 0] }) {
    const feet = nf + na;   // [pieds, pieds d'angle]
    const { W, H } = dims(pl), ox1 = pl.D * .42, oy1 = pl.D * .3;
    const k = Math.min((w - 2 * pad) / (W + ox1), (h - 2 * pad) / (H + oy1 + (feet ? 3.9 : 0) || 1), max), foot = feet ? 3.9 * k : 0;
    const ox = ox1 * k, oy = oy1 * k, X = [0], Y = [0], R = n => Math.round(n * 10) / 10;
    pl.cols.forEach(c => X.push(X.at(-1) + c * k)); pl.rows.forEach(r => Y.push(Y.at(-1) - r * k));
    const P = (x, l, z) => [X[x] + (z ? ox : 0), Y[l] - (z ? oy : 0)];
    const bad = badEdges(pl, lack);
    const ends = key => { const [t, a, b, z] = key.split(':'); return t === 'w' ? [P(+a, b, +z), P(+a + 1, b, +z)] : t === 'd' ? [P(a, b, 0), P(a, b, 1)] : [P(a, b, +z), P(a, +b + 1, +z)]; };
    const line = key => { const [p, q] = ends(key), d = `M${R(p[0])} ${R(p[1])}L${R(q[0])} ${R(q[1])}`, s = edge * Math.min(1.5, Math.max(.42, k / 2.3));
      return bad.has(key) ? `<path d="${d}" stroke="#d63a0a" stroke-width="${R(6 * s)}"/>`
        // chrome : bord sombre, corps gris, ombre puis reflet blanc décalé vers la lumière (en haut à gauche)
        : `<path d="${d}" stroke="#222426" stroke-width="${R(6.2 * s)}"/><path d="${d}" stroke="#9a9ea1" stroke-width="${R(4.5 * s)}"/>${s > .7 ? `<path d="${d}" stroke="#3a3d40" stroke-width="${R(1.5 * s)}" transform="translate(${R(.7 * s)} ${R(.7 * s)})"/>` : ''}<path d="${d}" stroke="#fff" stroke-width="${R(1.6 * s)}" transform="translate(${R(-.7 * s)} ${R(-.7 * s)})"/>`; };
    const quad = (pts, col, dark) => { const d = 'M' + pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L') + 'Z', hex = (COLORS[col] || ['#ccc'])[0];
      return `<path d="${d}" fill="${hex}" stroke="none"/>` + (dark ? `<path d="${d}" fill="#17181a" fill-opacity="${dark}" stroke="none"/>` : ''); };
    // tôle perforée : points en quinconce, espacés en centimètres
    const holes = (q, a, b, col, dot) => { const [o, u, , v] = q, st = k > 1.6 ? 3.2 : 6, m = 2.2, dark = C2(col); let d = '';
      for (let i = 0, y = m; y <= b - m; y += st / 2, i++) for (let x = m + (i % 2) * st / 2; x <= a - m; x += st) { const s = x / a, t = y / b;
        d += `M${R(o[0] + (u[0] - o[0]) * s + (v[0] - o[0]) * t)} ${R(o[1] + (u[1] - o[1]) * s + (v[1] - o[1]) * t)}h.01`; }
      return `<path d="${d}" stroke="${dark ? '#dedcd6' : '#8f8c84'}" stroke-width="${R(Math.max(.7, st * dot * k))}"/>`; };
    // panneau intérieur : une ligne de trous le long des quatre bords
    const rim = (q, a, b, col, dot) => { const [o, u, , v] = q, st = k > 1.6 ? 1.9 : 3.6, m = 1.9; let d = '';
      const pt = (x, y) => { const s = x / a, t = y / b; d += `M${R(o[0] + (u[0] - o[0]) * s + (v[0] - o[0]) * t)} ${R(o[1] + (u[1] - o[1]) * s + (v[1] - o[1]) * t)}h.01`; };
      const nx = Math.round((a - 2 * m) / st), ny = Math.round((b - 2 * m) / st);
      for (let i = 0; i <= nx; i++) for (const y of [m, b - m]) pt(m + i * (a - 2 * m) / nx, y);
      for (let i = 1; i < ny; i++) for (const x of [m, a - m]) pt(x, m + i * (b - 2 * m) / ny);
      return `<path d="${d}" stroke="${C2(col) ? '#dedcd6' : '#6f6c65'}" stroke-width="${R(Math.max(.6, st * dot * k))}"/>`; };
    const face = key => { if (!pl.faces[key]) return ''; const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), [col, v] = pl.faces[key].split('|');
      const z = t === 'b' ? 1 : 0, pts = t === 'h' ? [P(x, y, 0), P(x + 1, y, 0), P(x + 1, y, 1), P(x, y, 1)] : t === 'v' ? [P(x, y, 0), P(x, y, 1), P(x, y + 1, 1), P(x, y + 1, 0)]
        : [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)];
      const q = quad(pts, col, t === 'h' ? .04 : t === 'v' ? .16 : z ? .1 : 0)
        + (/trou/.test(v || '') ? holes(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, t === 'h' || t === 'v' ? .27 : .42)
          : /^int/.test(v || '') ? rim(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, t === 'h' || t === 'v' ? .34 : .46) : '');
      if (t === 'h' || t === 'v') return q;
      if (z || !/porte/.test(v || '')) return q;
      const m = P(x, y + 1, 0), n = P(x + 1, y + 1, 0); const S = Math.max(5.4 * k, 4.5), cx = (m[0] + n[0]) / 2, cy = m[1] + Math.min(6.2 * k, 20) ;
      return q + `<ellipse cx="${R(cx + S * .05)}" cy="${R(cy + S * .12)}" rx="${R(S * .5)}" ry="${R(S * .5)}" fill="#17181a" fill-opacity=".28" stroke="none"/><image href="chrome-poignee.webp" x="${R(cx - S / 2)}" y="${R(cy - S / 2)}" width="${R(S)}" height="${R(S)}"/>`; };
    let s = '';
    const flat = !pl.rows.length, has = pl.faces;
    for (const [c, r] of cells(pl)) {
      const f = facesOf(c, r), e = edgesOf(pl, c, r).map(x => x[0]);
      if (flat) { s += face(f.bas) + e.map(line).join(''); continue; }
      const back = e.filter(x => /^[wv]:.*:1$/.test(x)), front = e.filter(x => /^[wv]:.*:0$/.test(x)), depth = e.filter(x => x[0] === 'd');
      s += back.map(line).join('') + face(f.fond) + face(f.gauche) + face(f.bas) + depth.filter(x => x !== `d:${c + 1}:${r + 1}` && x !== `d:${c}:${r + 1}`).map(line).join('')
        + face(f.droite) + (has[f.droite] ? line(`v:${c + 1}:${r}:1`) : '') + face(f.haut) + depth.filter(x => x.endsWith(':' + (r + 1))).map(line).join('') + face(f.facade) + front.map(line).join('')
        + (e.includes(`w:${c}:${r + 1}:1`) ? line(`w:${c}:${r + 1}:1`) : '');
      // les tubes de la case (boules dessinées à la fin de la case pour cacher les extrémités)
    }
    // pieds : aux angles du bas, ceux de devant d'abord (la vis disparaît dans la boule)
    if (feet) { const b = []; for (const [c, r] of cells(pl)) if (r === 0) for (const x of [c, c + 1]) for (const z of [0, 1]) if (!b.some(q => q[0] === x && q[1] === z)) b.push([x, z]);
      // devant : les deux bouts puis le milieu ; derrière : de droite à gauche (les plus visibles d'abord)
      const N = pl.cols.length, rank = ([x, z]) => z ? 100 - x : x === 0 ? 0 : x === N ? 1 : 2 + x;
      const fw = Math.max(4.4 * k, 4), fh = fw / FOOT;
      s = b.sort((p, q) => rank(p) - rank(q)).slice(0, feet).map((q, i) => [...q, i >= nf]).sort((p, q) => q[1] - p[1]).map(([x, z, angle]) => { const [X0, Y0] = P(x, 0, z), w = angle ? fw * .644 : fw;
        return `<image href="chrome-pied${angle ? '-angle' : ''}.webp" x="${R(X0 - w / 2)}" y="${R(Y0 + foot + fw * .06 - fh)}" width="${R(w)}" height="${R(angle ? fh * .957 : fh)}"/>`; }).join('') + s; }
    const dots = new Set(); for (const [c, r] of cells(pl)) for (const x of [c, c + 1]) for (const l of flat ? [0] : [r, r + 1]) {
      dots.add(P(x, l, 0).map(R).join(' '));
      const right = x === pl.cols.length || !cells(pl).some(q => q[0] === x && (q[1] === l || q[1] === l - 1));
      const top = !cells(pl).some(q => q[1] === l && (q[0] === x || q[0] === x - 1));
      if (flat || right || top) dots.add(P(x, l, 1).map(R).join(' '));
    }
    const bd = [...dots].map(p => `M${p}h.01`).join(''), bs = edge * Math.min(1.5, Math.max(.45, k / 2.3));
    const dot = (c, w, m) => `<path d="${bd}" stroke="${c}" stroke-width="${R(w * bs)}"${m ? ` transform="translate(${R(m * bs)} ${R(m * bs)})"` : ''}/>`;
    s += dot('#1c1e20', 9.8) + dot('#b4b8ba', 7.9) + dot('#55595c', 6, .4) + (bs > .7 ? dot('#2a2c2e', 3.1, .9) : '') + dot('#fff', 2.8, -1.4);
    const gw = (W * k + ox), gh = -Y.at(-1) + oy + foot;
    return { k, gw: gw + 2 * pad, gh: gh + 2 * pad, svg: s, pos: (vw, vh) => `translate(${R((vw - gw) / 2)} ${R(vh - pad - foot)})` };
  }

  // Manque pour une liste de pièces, avec un stock donné
  const lacking = (need, have) => { const o = {}; for (const i in need) { const m = need[i] - Math.max(0, have[i] || 0); if (m > 0) o[i] = m; } return o; };
  const partsOf = p => p.fixe || (p.plan ? calc(p.plan) : {});
  // Les projets se servent dans l'ordre : le stock vu par un projet est ce que laissent les précédents
  function projectState(S, id) {
    let have = { ...S.libre }; const before = [];
    for (const p of S.projets) {
      const need = partsOf(p);
      if (p.id === id) {
        const own = add(have, {}); let dem = {};
        for (const m of S.meubles) if ((p.demonte || []).includes(m.id)) dem = add(dem, m.parts);
        return { need, lack: lacking(need, add(own, dem)), lack0: lacking(need, own), before };
      }
      for (const i in need) have[i] = Math.max(0, (have[i] || 0) - need[i]);
      before.push(p.nom);
    }
    return null;
  }
  const where = (S, id) => S.meubles.filter(m => m.parts[id]).map(m => [m.nom, m.parts[id]]);
  const total = (S, id) => (S.libre[id] || 0) + where(S, id).reduce((a, w) => a + w[1], 0);

  // Idées : formes simples, ouvertes devant, essayées avec le stock disponible
  function ideas(have, { reserve = {} } = {}) {
    const stock = { ...have }; for (const i in reserve) stock[i] = Math.max(0, (stock[i] || 0) - reserve[i]);
    const out = [], Ds = [35, 50, 25], Ws = [75, 50, 35], Hs = [35, 25, 17.5, 50];
    for (const D of Ds) for (const W of Ws) for (const H of Hs) for (const n of [4, 3, 2, 1]) for (const cols of [2, 1]) {
      if (cols > 1 && n > 2) continue;
      const pl = { cols: Array(cols).fill(W), rows: Array(n).fill(H), D, off: {}, faces: {}, hide: [] };
      const groups = {}; const want = [];
      for (const [c, r] of cells(pl)) { const f = facesOf(c, r); want.push(f.bas, f.haut, f.gauche, f.droite, f.fond); }
      for (const k of new Set(want)) { pl.faces[k] = 'Blanc'; const p = parse(faceId(pl, k)); (groups[`${p.a}|${p.b}`] ||= []).push(k); }
      // une seule couleur par dimension quand c'est possible, sinon on mélange
      let short = 0;
      for (const g in groups) {
        const [a, b] = g.split('|'), av = Object.keys(COLORS).map(c => [c, stock[panelId(c, a, b)] || 0]).filter(x => x[1]).sort((x, y) => (y[0] === 'Blanc') - (x[0] === 'Blanc') || y[1] - x[1]);
        const one = av.find(x => x[1] >= groups[g].length); let list = one ? groups[g].map(() => one[0]) : av.flatMap(x => Array(x[1]).fill(x[0]));
        short += Math.max(0, groups[g].length - list.length);
        groups[g].forEach((k, i) => { pl.faces[k] = list[i] || 'Blanc'; });
      }
      const need = calc(pl), lack = lacking(need, stock), miss = sum(lack), d = dims(pl);
      if (miss <= 3) out.push({ plan: pl, lack, miss, vol: d.W * d.D * d.H / 1000, key: `${W}x${D}x${H}` });
    }
    out.sort((a, b) => (a.miss > 0) - (b.miss > 0) || a.miss - b.miss || b.vol - a.vol);
    const seen = {}, res = [];
    for (const i of out) { if (seen[i.key]) continue; seen[i.key] = 1; res.push(i); if (res.length === 8) break; }
    return res;
  }
  const newPlan = () => ({ cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'h:0:0': 'Blanc', 'h:0:1': 'Blanc', 'v:0:0': 'Blanc', 'v:1:0': 'Blanc', 'b:0:0': 'Blanc' } });
  const valid = d => d && d.v === 1 && d.libre && typeof d.libre === 'object' && Array.isArray(d.meubles) && Array.isArray(d.projets)
    && [d.libre, ...d.meubles.map(m => m.parts)].every(o => o && Object.values(o).every(n => Number.isInteger(n) && n >= 0));
  return { kind, badEdges, COLORS, TUBES, SMALL, fr, panelId, parse, name, add, clean, sum, sorted, cells, facesOf, edges, usedFaces, faceId, calc, dims, draw, lacking, partsOf, projectState, where, total, ideas, newPlan, valid };
})();
if (typeof module !== 'undefined') module.exports = Core;
