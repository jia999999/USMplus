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
  // boules tenues par au moins un tube : une boule sans tube disparaît avec lui
  const joints = pl => { const n = new Set(); for (const k of edges(pl).keys()) { const [t, a, b, z] = k.split(':'); if (t === 'w') n.add(`${a}:${b}:${z}`).add(`${+a + 1}:${b}:${z}`); else if (t === 'd') n.add(`${a}:${b}:0`).add(`${a}:${b}:1`); else n.add(`${a}:${b}:${z}`).add(`${a}:${+b + 1}:${z}`); } return n; };
  function calc(pl) {
    const o = {}, inc = (k, n = 1) => { if (n) o[k] = (o[k] || 0) + n; };
    const nodes = joints(pl), low = [...nodes].filter(n => n.split(':')[1] === '0');
    const e = edges(pl);
    inc('s|boule', nodes.size); inc('s|connecteur', e.size * 2); inc('s|pied', low.length);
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
    // chrome : bande de lumière franche, puis horizon sombre, puis reflet du sol
    + grad('u-tube', 0, 1, ...[[0, '#54585b'], [.08, '#8e9295'], [.17, '#d3d5d6'], [.25, '#fff'], [.44, '#fff'], [.5, '#a9acae'], [.58, '#45484b'], [.7, '#4f5254'], [.8, '#8f8e8a'], [.9, '#c0bdb6'], [.96, '#8f8d89'], [1, '#4b4e50']].map(q => [...q, 1]))
    + grad('u-manque', 0, 1, ...[[0, '#8f2a05'], [.1, '#cf4310'], [.25, '#ffb594'], [.4, '#ff9c72'], [.52, '#e04f16'], [.62, '#a93207'], [.75, '#b93a0a'], [.9, '#e2622e'], [1, '#8a2804']].map(q => [...q, 1])) + '</defs>';
  function draw(pl, { w, h, max = 4, lack, edge = 1, pad = 7, feet: [nf, na] = [0, 0], pick }) {
    const feet = nf + na;   // [pieds, pieds d'angle]
    const { W, H } = dims(pl), ox1 = pl.D * .37, oy1 = pl.D * .27, q0 = pl.D / (pl.D + 2.2 * Math.max(W, H) + 120);   // q0 : la profondeur rapetisse, comme à l'œil
    const k = Math.min((w - 2 * pad) / (W + ox1), (h - 2 * pad) / (H + oy1 + (feet ? 3.9 : 0) || 1), max), foot = feet ? 3.9 * k : 0;
    const ox = ox1 * k, oy = oy1 * k, X = [0], Y = [0], R = n => Math.round(n * 10) / 10;
    pl.cols.forEach(c => X.push(X.at(-1) + c * k)); pl.rows.forEach(r => Y.push(Y.at(-1) - r * k));
    const P = (x, l, z) => { x = X[x]; l = Y[l]; return +z ? [x + ox + (W * k - x) * q0, l - oy - (H * k + l) * q0] : [x, l]; };
    const held = joints(pl), bad = badEdges(pl, lack), cs = cells(pl), flat = !pl.rows.length, has = pl.faces;
    const ends = key => { const [t, a, b, z] = key.split(':'); return t === 'w' ? [P(+a, b, +z), P(+a + 1, b, +z)] : t === 'd' ? [P(a, b, 0), P(a, b, 1)] : [P(a, b, +z), P(a, +b + 1, +z)]; };
    // tube de 19 mm et boule de 25 mm
    const TW = Math.max(1.9 * k, 1.5 * edge), BW = Math.max(1.38 * k, .98 * edge), sh = n => Math.round(n * 100) / 100;
    const line = key => { const [p, q] = ends(key), x = q[0] - p[0], y = q[1] - p[1], d = key[0] === 'd', t = TW * (d ? 1 - q0 / 2 : key.endsWith(':1') ? 1 - q0 : 1);
      // un tube de profondeur arrive devant la boule du fond, et s'arrête sur elle
      const l = Math.hypot(x, y) - (d ? BW * .42 : 0);
      return `<rect${pick ? ` data-e="${key}"` : ''} y="${sh(-t / 2)}" width="${R(l)}" height="${sh(t)}"${d ? ` rx="${sh(t * .16)}"` : ''} fill="url(#u-${bad.has(key) ? 'manque' : 'tube'})" transform="translate(${R(p[0])} ${R(p[1])})rotate(${sh(Math.atan2(y, x) * 180 / Math.PI)})"/>`; };
    const ball = (x, l, z) => { if (!held.has(`${x}:${l}:${z}`)) return ''; const p = P(x, l, z), r = BW * (z ? 1 - q0 : 1); return `<image href="chrome-schema${z ? '' : '-face'}.webp" x="${sh(p[0] - r)}" y="${sh(p[1] - r)}" width="${sh(2 * r)}" height="${sh(2 * r)}"/>`; };
    const path = pts => 'M' + pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L') + 'Z';
    const inset = (p, d) => p.map((a, i) => { const go = b => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, u = go(p[(i + 1) % 4]), v = go(p[(i + 3) % 4]), n = d / Math.max(.2, Math.abs(u[0] * v[1] - u[1] * v[0])); return [a[0] + (u[0] + v[0]) * n, a[1] + (u[1] + v[1]) * n]; });
    const hexOf = key => (COLORS[has[key].split('|')[0]] || ['#ccc'])[0], tone = (d, shades, op) => shades.map(s => `<path d="${d}" fill="url(#u-${s})"${op < 1 ? ` opacity="${op}"` : ''}/>`).join('');
    // tôle vue du côté creux (parois intérieures) : elle est derrière les tubes, et on voit le pli
    const back = (pts, hex, shades, op) => { const ln = (i, c, a, wd) => `<path d="${path(inset(pts, i * TW))}" stroke="${c}" stroke-opacity="${a}" stroke-width="${sh(Math.max(.35, wd * TW))}" stroke-linejoin="miter"/>`, d = path(pts);
      return `<path d="${d}" fill="${hex}"/>` + tone(d, shades, op) + (k > .9 ? ln(1.02, INK, .2, .1) + ln(1.14, '#fff', .3, .08) : ''); };
    // tôle vue du côté lisse : posée devant les tubes, encoche autour des boules de devant ; ses coins cachent une partie des boules du fond
    const front = (pts, hex, shades, op, hid, [m, sx, sy]) => { const q = inset(pts, TW * m).map(p => [p[0] + sx * k, p[1] + sy * k]), N = BW * .96, cw = (q[1][0] - q[0][0]) * (q[2][1] - q[1][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[1][0]) > 0;
      const go = (a, b, o) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, ex = a[0] - o[0], ey = a[1] - o[1], h = ex * x + ey * y, s = Math.min(l * .45, -h + Math.sqrt(Math.max(0, h * h - ex * ex - ey * ey + N * N))); return [a[0] + x * s, a[1] + y * s]; }, turn = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = Math.min(l * .3, TW * .45); return [a[0] + (b[0] - a[0]) / l * s, a[1] + (b[1] - a[1]) / l * s]; };
      const e = q.map((a, i) => [hid.includes(i) ? turn(a, q[(i + 1) % 4]) : go(a, q[(i + 1) % 4], pts[i]), hid.includes((i + 1) % 4) ? turn(q[(i + 1) % 4], a) : go(q[(i + 1) % 4], a, pts[(i + 1) % 4])]), f = p => `${sh(p[0])} ${sh(p[1])}`, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const cut = q.map((a, i) => { const u = dir(a, q[(i + 1) % 4]), v = dir(a, q[(i + 3) % 4]); return u[0] * v[0] + u[1] * v[1] > .3 ? BW * .12 : 0; });
      const g = e.map(([a, b], i) => { const u = dir(a, b), m = cut[i], n = cut[(i + 1) % 4]; return [[a[0] + u[0] * m, a[1] + u[1] * m], [b[0] - u[0] * n, b[1] - u[1] * n]]; });
      const d = e.map(([a, b], i) => `${i ? '' : 'M' + f(a)}L${f(b)}${hid.includes((i + 1) % 4) ? `Q${f(q[(i + 1) % 4])}` : `A${sh(N)} ${sh(N)} 0 0 ${cw ? 0 : 1}`} ${f(e[(i + 1) % 4][0])}`).join('') + 'Z';
      let o = k > .9 ? [[.3, .3], [.13, .5]].map(([wd, a]) => `<path d="${g.map(([p, q]) => `M${f(p)}L${f(q)}`).join('')}" stroke="${INK}" stroke-opacity="${a}" stroke-width="${sh(TW * wd)}" stroke-linecap="butt"/>`).join('') : '';   // ombre de la tôle sur le tube
      o += `<path d="${d}" fill="${hex}"/>` + tone(d, shades, op);
      // le bord roulé : un filet clair vers la lumière (haut, gauche)
      if (k > .9) { const m = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; o += g.map(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let x = -(b[1] - a[1]) / l, y = (b[0] - a[0]) / l; if ((m[0] - a[0]) * x + (m[1] - a[1]) * y < 0) { x = -x; y = -y; }
        const w = TW * .17, lit = x + y > 0; return !lit ? '' : `<path d="M${f([a[0] + x * w / 2, a[1] + y * w / 2])}L${f([b[0] + x * w / 2, b[1] + y * w / 2])}" stroke="#fff" stroke-opacity=".6" stroke-width="${sh(w)}" stroke-linecap="butt"/>`; }).join(''); }
      return o; };
    const base = (key, shades, op = 1) => { if (!has[key]) return ''; const d = path(corners(key)); return `<path d="${d}" fill="${hexOf(key)}"/>` + tone(d, shades, op); };
    const corners = key => { const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), z = t === 'b' ? 1 : 0;
      return t === 'h' ? [P(x, y, 0), P(x + 1, y, 0), P(x + 1, y, 1), P(x, y, 1)] : t === 'v' ? [P(x, y, 0), P(x, y, 1), P(x, y + 1, 1), P(x, y + 1, 0)] : [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)]; };
    // tôle perforée : petits trous serrés en quinconce, bord plein tout autour. Dessinés en centimètres puis
    // projetés avec la tôle : ils s'aplatissent sur les côtés et le dessus, comme de vrais trous
    const holes = (q, a, b, col) => { const st = Math.ceil(Math.max(1.95, 2.7 / k) * 50) / 50, h = st / 2, nx = Math.max(1, Math.floor((a - 5.6) / st)), ny = Math.max(1, Math.floor((b - 5.6) / h / 2) * 2), x0 = (a - nx * st) / 2, y0 = (b - ny * h) / 2; let d = '';
      for (let i = 0; i <= ny; i++) { const o = i % 2 ? h : 0; d += `M${sh(x0 + o)} ${sh(y0 + i * h)}h${sh((nx - (i % 2)) * st + st * .1)}`; }
      const m = [0, 1].map(c => (q[0][c] + q[1][c] + q[2][c] + q[3][c]) / 4), u = [0, 1].map(c => (q[1][c] - q[0][c] + q[2][c] - q[3][c]) / 2 / a), v = [0, 1].map(c => (q[3][c] - q[0][c] + q[2][c] - q[1][c]) / 2 / b), n = x => Math.round(x * 1e4) / 1e4;
      return `<path d="${d}" stroke="${C2(col) ? '#dedcd6' : '#8d8a82'}" stroke-width="${sh(st * .46)}" stroke-linecap="round" stroke-dasharray="0 ${sh(st)}" transform="matrix(${[u[0], u[1], v[0], v[1], m[0] - u[0] * a / 2 - v[0] * b / 2, m[1] - u[1] * a / 2 - v[1] * b / 2].map(n).join(' ')})"/>`; };
    // panneau intérieur : une ligne de trous le long des quatre bords
    const rim = (q, a, b, col, dot) => { const [o, u, , v] = q, st = k > 1.6 ? 1.9 : 3.6, m = 1.9; let d = '';
      const pt = (x, y) => { const s = x / a, t = y / b; d += `M${R(o[0] + (u[0] - o[0]) * s + (v[0] - o[0]) * t)} ${R(o[1] + (u[1] - o[1]) * s + (v[1] - o[1]) * t)}h.01`; };
      const nx = Math.round((a - 2 * m) / st), ny = Math.round((b - 2 * m) / st);
      for (let i = 0; i <= nx; i++) for (const y of [m, b - m]) pt(m + i * (a - 2 * m) / nx, y);
      for (let i = 1; i < ny; i++) for (const x of [m, a - m]) pt(x, m + i * (b - 2 * m) / ny);
      return `<path d="${d}" stroke="${C2(col) ? '#dedcd6' : '#6f6c65'}" stroke-width="${R(Math.max(.6, st * dot * k))}"/>`; };
    const face = (key, shades, op = 1, fold) => { if (!has[key]) return ''; const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), [col, v] = has[key].split('|');
      const pts = corners(key);
      const q = (fold ? back : front)(pts, hexOf(key), shades, op, t === 'h' ? [2, 3] : t === 'v' ? [1, 2] : [], t === 'h' ? [.19, 0, -.32] : t === 'v' ? [.27, .14, 0] : [.25, 0, 0])   // surélevée de 3 mm vers l'extérieur
        + (/trou/.test(v || '') ? holes(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col)
          : /^int/.test(v || '') ? rim(pts, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, t === 'h' || t === 'v' ? .34 : .46) : '');
      if (t !== 'f' || !/porte/.test(v || '')) return q;
      const m = P(x, y + 1, 0), n = P(x + 1, y + 1, 0), S = Math.max(4.8 * k, 4.2), cx = (m[0] + n[0]) / 2, cy = m[1] + Math.min(6.2 * k, 22);
      return q + `<ellipse cx="${R(cx + S * .06)}" cy="${R(cy + S * .16)}" rx="${R(S * .5)}" ry="${R(S * .5)}" fill="${INK}" fill-opacity=".25"/><image href="chrome-poignee.webp" x="${R(cx - S / 2)}" y="${R(cy - S / 2)}" width="${R(S)}" height="${R(S)}"/>`; };
    let s = '';
    const at = new Set(cs.map(q => q.join(':'))), is = (c, r) => at.has(`${c}:${r}`);
    for (const [c, r] of cs) {
      const f = facesOf(c, r), e = new Set(edgesOf(pl, c, r).map(x => x[0])), L = (...a) => a.filter(x => e.has(x)).map(line).join('');
      if (flat) { s += base(f.bas, ['haut']) + [...e].filter(x => x[0] === 'w').map(line).join('') + ball(c, 0, 1) + ball(c + 1, 0, 1) + [...e].filter(x => x[0] === 'd').map(line).join('') + face(f.bas, ['haut']) + ball(c, 0, 0) + ball(c + 1, 0, 0); continue; }
      const op = has[f.haut] ? 1 : .55, d = c + 1, u = r + 1;   // sans dessus, l'intérieur est plus clair
      const B = (...a) => a.map(q => ball(...q)).join('');
      const out = is(c - 1, r), H1 = ['haut'], C1 = ['cote'], F1 = ['face'];
      // l'intérieur : parois, tubes et boules du fond, tubes qui viennent vers nous, puis la tablette
      s += face(f.fond, ['fond'], op, 1) + (out ? base(f.gauche, ['gauche'], op) : face(f.gauche, ['gauche'], op, 1)) + base(f.bas, ['bas'], op)
        + L(`w:${c}:${u}:1`, `v:${c}:${r}:1`, `v:${d}:${r}:1`, `w:${c}:${r}:1`) + B([c, u, 1], [d, u, 1], [c, r, 1], [d, r, 1]) + L(`d:${c}:${r}`, `d:${d}:${r}`) + (out ? L(`d:${c}:${u}`) + face(f.gauche, ['gauche'], op) : '') + (out && is(c - 1, r - 1) && is(c, r - 1) && !has[f.bas] ? face(`v:${c}:${r - 1}`, ['gauche'], op) : '') + face(f.bas, ['bas'], op)
        // le côté droit et le dessus, qui cachent l'intérieur
        + base(f.droite, C1) + base(f.haut, H1) + (has[f.droite] ? L(`v:${d}:${r}:1`) : '') + L(`w:${c}:${u}:1`)
        + (has[f.droite] ? B([d, r, 1]) + L(`d:${d}:${r}`) : '') + B([c, u, 1], [d, u, 1]) + L(`d:${c}:${u}`, `d:${d}:${u}`)
        // la façade, puis les faces lisses par-dessus le bord des tubes (celles des voisines aussi : elles partagent un tube)
        + base(f.facade, F1) + L(`v:${c}:${r}:0`, `v:${d}:${r}:0`, `w:${c}:${r}:0`, `w:${c}:${u}:0`)
        + face(f.droite, C1) + (is(c, r - 1) && !is(d, r - 1) ? face(`v:${d}:${r - 1}`, C1) : '')
        + face(f.haut, H1) + (is(c - 1, r) && !is(c - 1, u) ? face(`h:${c - 1}:${u}`, H1) : '')
        + face(f.facade, F1) + (out ? face(`f:${c - 1}:${r}`, F1) : '') + (is(c, r - 1) ? face(`f:${c}:${r - 1}`, F1) : '')
        + B([c, r, 0], [d, r, 0], [c, u, 0], [d, u, 0]);
    }
    // pieds : aux angles du bas, ceux de devant d'abord (la vis disparaît dans la boule)
    const low = []; for (const [c, r] of cs) if (r === 0) for (const x of [c, c + 1]) for (const z of [0, 1]) if (held.has(`${x}:0:${z}`) && !low.some(q => q[0] === x && q[1] === z)) low.push([x, z]);
    if (feet) {
      // devant : les deux bouts puis le milieu ; derrière : de droite à gauche (les plus visibles d'abord)
      const N = pl.cols.length, rank = ([x, z]) => z ? 100 - x : x === 0 ? 0 : x === N ? 1 : 2 + x;
      const fw = Math.max(4.4 * k, 4), fh = fw / FOOT;
      s = [...low].sort((p, q) => rank(p) - rank(q)).slice(0, feet).map((q, i) => [...q, i >= nf]).sort((p, q) => q[1] - p[1]).map(([x, z, angle]) => { const [X0, Y0] = P(x, 0, z), w = angle ? fw * .644 : fw;
        return `<image href="chrome-pied${angle ? '-angle' : ''}.webp" x="${R(X0 - w / 2)}" y="${R(Y0 + foot + fw * .06 - fh)}" width="${R(w)}" height="${R(angle ? fh * .957 : fh)}"/>`; }).join('') + s; }
    // ombre douce au sol, sous l'emprise du meuble
    if (low.length) { const xs = low.map(q => q[0]), a = Math.min(...xs), b = Math.max(...xs), d = path([P(a, 0, 0), P(b, 0, 0), P(b, 0, 1), P(a, 0, 1)].map(p => [p[0], p[1] + foot + .6 * k]));
      s = `<path d="${d}" fill="${INK}" fill-opacity=".15"/>` + Array.from({ length: 11 }, (_, i) => `<path d="${d}" stroke="${INK}" stroke-opacity="${(.034 - i * .0022).toFixed(3)}" stroke-width="${R((1 + i) * .95 * k)}"/>`).join('') + s; }
    // en mode dessin, l'emplacement des tubes enlevés reste visible pour pouvoir les remettre
    if (pick && (pl.hide || []).length) for (const key of edges({ ...pl, hide: [] }).keys()) if (pl.hide.includes(key)) { const [p, q] = ends(key), d = `M${R(p[0])} ${R(p[1])}L${R(q[0])} ${R(q[1])}`;
      s += `<path d="${d}" stroke="#fff" stroke-opacity=".7" stroke-width="${sh(TW * .55 + 1.4)}"/><path data-e="${key}" d="${d}" stroke="#1f4e86" stroke-width="${sh(Math.max(1.6, TW * .4))}" stroke-dasharray="${sh(TW * .9 + 1)} ${sh(TW * .8 + 1.5)}"/>`; }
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
  return { kind, badEdges, joints, COLORS, TUBES, SMALL, fr, panelId, parse, name, add, clean, sum, sorted, cells, facesOf, edges, usedFaces, faceId, calc, dims, draw, lacking, partsOf, projectState, where, total, ideas, newPlan, valid };
})();
if (typeof module !== 'undefined') module.exports = Core;
