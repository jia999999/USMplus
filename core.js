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
  // Ombres et reflets communs à tous les dessins
  const grad = (id, x2, y2, ...st) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`, INK = '#17181a';
  const DEFS = '<defs>' + grad('u-haut', 1, .5, [0, '#fff', .28], [.6, '#fff', 0], [1, INK, .03]) + grad('u-face', .3, 1, [0, '#fff', .12], [.5, '#fff', 0], [1, INK, .035]) + grad('u-cote', 0, 1, [0, INK, .13], [1, INK, .19])
    + grad('u-fond', 0, 1, [0, INK, .26], [.4, INK, .15], [1, INK, .1]) + grad('u-gauche', 1, 0, [0, INK, .09], [1, INK, .22]) + grad('u-bas', 0, 1, [0, INK, .15], [1, INK, .02])
    // chrome poli : ciel clair en haut, horizon sombre, reflet du sol en bas
    + grad('u-tube', 0, 1, ...[[0, '#7e8488'], [.1, '#b9bec2'], [.24, '#f1f3f4'], [.36, '#fff'], [.48, '#eceeef'], [.6, '#b4babe'], [.71, '#6d7378'], [.79, '#7f858a'], [.9, '#ccd0d3'], [1, '#83898d']].map(q => [...q, 1]))
    + grad('u-manque', 0, 1, ...[[0, '#a83208'], [.14, '#e04c14'], [.34, '#ff9a6c'], [.5, '#ee5a1e'], [.76, '#b83808'], [.9, '#dd5722'], [1, '#962c06']].map(q => [...q, 1]))
    + '<radialGradient id="u-boule" cx=".5" cy=".5" r=".5" fx=".36" fy=".28">' + [[0, '#fff'], [.22, '#fafbfb'], [.46, '#d3d7da'], [.68, '#9aa0a5'], [.84, '#676d72'], [.94, '#8b9196'], [1, '#6a7074']].map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + '</radialGradient></defs>';
  function draw(pl, { w, h, max = 4, lack, edge = 1, pad = 7, feet: [nf, na] = [0, 0] }) {
    const feet = nf + na;   // [pieds, pieds d'angle]
    const { W, H } = dims(pl), ox1 = pl.D * .37, oy1 = pl.D * .27, q0 = pl.D / (pl.D + 2.2 * Math.max(W, H) + 120);   // q0 : la profondeur rapetisse, comme à l'œil
    const k = Math.min((w - 2 * pad) / (W + ox1), (h - 2 * pad) / (H + oy1 + (feet ? 3.9 : 0) || 1), max), foot = feet ? 3.9 * k : 0;
    const ox = ox1 * k, oy = oy1 * k, X = [0], Y = [0], R = n => Math.round(n * 10) / 10;
    pl.cols.forEach(c => X.push(X.at(-1) + c * k)); pl.rows.forEach(r => Y.push(Y.at(-1) - r * k));
    const P = (x, l, z) => { x = X[x]; l = Y[l]; return +z ? [x + ox + (W * k - x) * q0, l - oy - (H * k + l) * q0] : [x, l]; };
    const bad = badEdges(pl, lack), cs = cells(pl), flat = !pl.rows.length, has = pl.faces;
    const ends = key => { const [t, a, b, z] = key.split(':'); return t === 'w' ? [P(+a, b, +z), P(+a + 1, b, +z)] : t === 'd' ? [P(a, b, 0), P(a, b, 1)] : [P(a, b, +z), P(a, +b + 1, +z)]; };
    // tube de 19 mm et boule de 25 mm
    const TW = Math.max(1.9 * k, 1.5 * edge), BW = Math.max(1.3 * k, .98 * edge), sh = n => Math.round(n * 100) / 100;
    const line = key => { const [p, q] = ends(key), x = q[0] - p[0], y = q[1] - p[1], t = TW * (key.endsWith(':1') && key[0] !== 'd' ? 1 - q0 : 1);
      return `<rect y="${sh(-t / 2)}" width="${R(Math.hypot(x, y))}" height="${sh(t)}" fill="url(#u-${bad.has(key) ? 'manque' : 'tube'})" transform="translate(${R(p[0])} ${R(p[1])})rotate(${sh(Math.atan2(y, x) * 180 / Math.PI)})"/>`; };
    const ball = (x, l, z) => { const p = P(x, l, z).map(R), r = BW * (z ? 1 - q0 : 1), c = (dx, dy, m, f) => `<circle cx="${sh(p[0] + dx * r)}" cy="${sh(p[1] + dy * r)}" r="${sh(r * m)}" ${f}/>`;
      // reflet du sol en bas, et l'ouverture de la boule vue de face
      return c(0, 0, 1, 'fill="url(#u-boule)"') + (r > 2.4 ? `<path d="M${sh(p[0] - r * .55)} ${sh(p[1] + r * .6)}Q${p[0]} ${sh(p[1] + r * 1.05)} ${sh(p[0] + r * .62)} ${sh(p[1] + r * .52)}" stroke="#fff" stroke-opacity=".55" stroke-width="${sh(r * .13)}"/>` : '')
        + (!z && r > 2.8 ? c(.03, .05, .3, 'fill="#fff" fill-opacity=".5"') + c(0, 0, .26, 'fill="#3a3f43"') + c(.03, .04, .17, 'fill="#15171a"') : ''); };
    const path = pts => 'M' + pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L') + 'Z';
    const inset = (p, d) => p.map((a, i) => { const go = b => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l * d, (b[1] - a[1]) / l * d]; }, u = go(p[(i + 1) % 4]), v = go(p[(i + 3) % 4]); return [a[0] + u[0] + v[0], a[1] + u[1] + v[1]]; });
    // tôle : sa face lisse arrive presque à fleur du tube (dessus, côtés, portes, fonds de case) ;
    // le creux du pli ne se voit que de l'intérieur, sur les parois
    const quad = (pts, col, shades, op, fold) => { const d = path(inset(pts, TW * .37)), hex = (COLORS[col] || ['#ccc'])[0], ln = (i, c, a, wd) => `<path d="${path(inset(pts, i * TW))}" stroke="${c}" stroke-opacity="${a}" stroke-width="${sh(Math.max(.35, wd * TW))}" stroke-linejoin="miter"/>`;
      return `<path d="${d}" fill="${hex}"/>` + shades.map(s => `<path d="${d}" fill="url(#u-${s})"${op < 1 ? ` opacity="${op}"` : ''}/>`).join('')
        + (k > .9 ? ln(.38, INK, .5, .09) + (fold ? ln(1.02, INK, .2, .1) + ln(1.14, '#fff', .3, .08) : '') : ''); };
    const plain = key => { if (!has[key]) return ''; return `<path d="${path(corners(key))}" fill="${(COLORS[has[key].split('|')[0]] || ['#ccc'])[0]}"/>`; };
    const corners = key => { const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), z = t === 'b' ? 1 : 0;
      return t === 'h' ? [P(x, y, 0), P(x + 1, y, 0), P(x + 1, y, 1), P(x, y, 1)] : t === 'v' ? [P(x, y, 0), P(x, y, 1), P(x, y + 1, 1), P(x, y + 1, 0)] : [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)]; };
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
    const face = (key, shades, op = 1, fold) => { if (!has[key]) return ''; const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), [col, v] = has[key].split('|');
      const pts = corners(key);
      const q = quad(pts, col, shades, op, fold)
        + (/trou/.test(v || '') ? holes(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, t === 'h' || t === 'v' ? .27 : .42)
          : /^int/.test(v || '') ? rim(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, t === 'h' || t === 'v' ? .34 : .46) : '');
      if (t !== 'f' || !/porte/.test(v || '')) return q;
      const m = P(x, y + 1, 0), n = P(x + 1, y + 1, 0), S = Math.max(4.8 * k, 4.2), cx = (m[0] + n[0]) / 2, cy = m[1] + Math.min(6.2 * k, 22);
      return q + `<ellipse cx="${R(cx + S * .06)}" cy="${R(cy + S * .16)}" rx="${R(S * .5)}" ry="${R(S * .5)}" fill="${INK}" fill-opacity=".25"/><image href="chrome-poignee.webp" x="${R(cx - S / 2)}" y="${R(cy - S / 2)}" width="${R(S)}" height="${R(S)}"/>`; };
    let s = '';
    const at = new Set(cs.map(q => q.join(':'))), is = (c, r) => at.has(`${c}:${r}`);
    for (const [c, r] of cs) {
      const f = facesOf(c, r), e = new Set(edgesOf(pl, c, r).map(x => x[0])), L = (...a) => a.filter(x => e.has(x)).map(line).join('');
      if (flat) { s += plain(f.bas) + [...e].map(line).join('') + face(f.bas, ['haut']) + [[c, 1], [c + 1, 1], [c, 0], [c + 1, 0]].map(([x, z]) => ball(x, 0, z)).join(''); continue; }
      const op = has[f.haut] ? 1 : .55, d = c + 1, u = r + 1;   // sans dessus, l'intérieur est plus clair
      // l'intérieur : les tubes du fond, presque cachés par les tôles
      s += L(`w:${c}:${u}:1`, `v:${c}:${r}:1`, `v:${d}:${r}:1`, `w:${c}:${r}:1`, `d:${c}:${r}`, `d:${d}:${r}`)
        + face(f.fond, ['fond'], op, 1) + face(f.gauche, ['gauche'], op, !is(c - 1, r)) + face(f.bas, ['bas'], op) + [[c, u], [d, u], [c, r], [d, r]].map(([x, l]) => ball(x, l, 1)).join('')
        // puis le côté droit et le dessus, qui le cachent
        + plain(f.droite) + plain(f.haut) + (has[f.droite] ? L(`v:${d}:${r}:1`, `d:${d}:${r}`) : '') + L(`w:${c}:${u}:1`, `d:${c}:${u}`, `d:${d}:${u}`)
        + plain(f.facade) + L(`v:${c}:${r}:0`, `v:${d}:${r}:0`, `w:${c}:${r}:0`, `w:${c}:${u}:0`)
        // enfin leurs faces lisses, par-dessus le bord des tubes ; celles des cases voisines aussi, car elles partagent un tube
        + face(f.droite, ['cote']) + (is(c, r - 1) && !is(d, r - 1) ? face(`v:${d}:${r - 1}`, ['cote']) : '')
        + face(f.haut, ['haut']) + (is(c - 1, r) && !is(c - 1, u) ? face(`h:${c - 1}:${u}`, ['haut']) : '')
        + (has[f.droite] ? ball(d, r, 1) : '') + ball(c, u, 1) + ball(d, u, 1)
        + face(f.facade, ['face']) + (is(c - 1, r) ? face(`f:${c - 1}:${r}`, ['face']) : '') + (is(c, r - 1) ? face(`f:${c}:${r - 1}`, ['face']) : '')
        + ball(c, r, 0) + ball(d, r, 0) + ball(c, u, 0) + ball(d, u, 0);
    }
    // pieds : aux angles du bas, ceux de devant d'abord (la vis disparaît dans la boule)
    const base = []; for (const [c, r] of cs) if (r === 0) for (const x of [c, c + 1]) for (const z of [0, 1]) if (!base.some(q => q[0] === x && q[1] === z)) base.push([x, z]);
    if (feet) {
      // devant : les deux bouts puis le milieu ; derrière : de droite à gauche (les plus visibles d'abord)
      const N = pl.cols.length, rank = ([x, z]) => z ? 100 - x : x === 0 ? 0 : x === N ? 1 : 2 + x;
      const fw = Math.max(4.4 * k, 4), fh = fw / FOOT;
      s = [...base].sort((p, q) => rank(p) - rank(q)).slice(0, feet).map((q, i) => [...q, i >= nf]).sort((p, q) => q[1] - p[1]).map(([x, z, angle]) => { const [X0, Y0] = P(x, 0, z), w = angle ? fw * .644 : fw;
        return `<image href="chrome-pied${angle ? '-angle' : ''}.webp" x="${R(X0 - w / 2)}" y="${R(Y0 + foot + fw * .06 - fh)}" width="${R(w)}" height="${R(angle ? fh * .957 : fh)}"/>`; }).join('') + s; }
    // ombre douce au sol, sous l'emprise du meuble
    if (base.length) { const xs = base.map(q => q[0]), a = Math.min(...xs), b = Math.max(...xs), d = path([P(a, 0, 0), P(b, 0, 0), P(b, 0, 1), P(a, 0, 1)].map(p => [p[0], p[1] + foot + .6 * k]));
      s = `<path d="${d}" fill="${INK}" fill-opacity=".15"/>` + Array.from({ length: 11 }, (_, i) => `<path d="${d}" stroke="${INK}" stroke-opacity="${(.034 - i * .0022).toFixed(3)}" stroke-width="${R((1 + i) * .95 * k)}"/>`).join('') + s; }
    const gw = W * k + ox, gh = -Y.at(-1) + oy + foot;
    return { k, gw: gw + 2 * pad, gh: gh + 2 * pad, svg: DEFS + s, pos: (vw, vh) => `translate(${R((vw - gw) / 2)} ${R(vh - pad - foot)})` };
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
