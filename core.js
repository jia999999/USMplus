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
  const FENDUS = [750, 500, 395, 350, 250];   // longueurs où le tube fendu (Rohr mit Montageschlitz) existe
  const SMALL = { boule: 'Boule', connecteur: 'Connecteur', pied: 'Pied', 'pied-angle': "Pied d'angle", roulette: 'Roulette sans frein', 'roulette-frein': 'Roulette avec frein', 'connecteur-boule': 'Connecteur de meubles', 'support-penderie': 'Support de penderie', 'pot-terracotta': 'Pot terracotta', 'pot-basalte': 'Pot basalte', 'fixation-coulissante': 'Fixation de porte coulissante', 'mecanisme-abattante': 'Mécanisme de porte abattante', 'mecanisme-escamotable': 'Mécanisme de porte escamotable' };
  // Le verre n'est pas une couleur : c'est une matière à part, sans variantes, jamais prise pour un panneau en métal
  // Soft Panel (feutre, 2025) : une matière à part aussi. Trois tailles, six couleurs, motifs diagonal ou rond (mono), ou vertical (duo).
  // Le duo est lisse au dos, dans une autre couleur : c'est la même pièce, qu'on retourne (« lisse » n'existe que sur les dessins)
  const SOFT = { 'Soft gris foncé': ['#2f2e2b', '#ffffff', 'gris', '#b1afac', '#17181a'], 'Soft gris': ['#b1afac', '#17181a', 'gris foncé', '#2f2e2b', '#ffffff'], 'Soft taupe': ['#9b8c7b', '#17181a', 'bleu foncé', '#2b2f66', '#ffffff'],
    'Soft vert': ['#697016', '#ffffff', 'vert clair', '#8b9036', '#17181a'], 'Soft bleu': ['#496688', '#ffffff', 'bleu clair', '#93aeb4', '#17181a'], 'Soft rouge': ['#93211f', '#ffffff', 'orange', '#de6c22', '#17181a'] };
  const MOTIFS = ['diagonal', 'rond', 'vertical'], SOFTS = ['35|35', '35|50', '35|75'];
  const VERRE = 'Verre', tint = (c, v) => c === VERRE ? ['rgba(172,203,198,.38)', '#17181a'] : SOFT[c] ? v === 'lisse' ? SOFT[c].slice(3) : SOFT[c] : COLORS[c];
  const C2 = c => (COLORS[c] || [])[1] === '#ffffff';   // couleur foncée ?
  const fr = n => String(n).replace('.', ',');
  const panelId = (col, a, b, v = '') => { const [x, y] = [+a, +b].sort((m, n) => m - n); return `p|${col}|${x}|${y}|${v}`; };
  /* Tailles qui existent (cm). Panneaux : pas de petits formats entre 10, 15 et 17,5, ni de 75 × 75 ; 20 et 27,5 sont rares, à partir de 25 en face.
     Portes : largeur × hauteur, jamais plus hautes que larges. */
  const COTES = [10, 15, 17.5, 20, 25, 27.5, 35, 39.5, 50, 75], PORTES = { 35: [35], 39.5: [35], 50: [17.5, 25, 35, 39.5], 75: [17.5, 25, 35, 39.5] };
  const panelOk = (x, y) => { const [a, b] = [+x, +y].sort((m, n) => m - n); return COTES.includes(a) && COTES.includes(b) && b >= 25 && a < 75 && !(b === 27.5 && a !== 25); };
  const doorOk = (w, h) => (PORTES[w] || []).includes(+h);
  // plateaux : les coulissants du catalogue USM et les tablettes intermédiaires, d'après le catalogue USM des revendeurs
// largeur : profondeurs possibles. Plateau coulissant, tablette intermédiaire en métal, tablette intermédiaire en verre
  const DEDANS = { plateau: { 75: [50, 35], 50: [50, 35], 39.5: [50, 35] }, tablette: { 75: [50, 35, 25], 50: [50, 35] }, verre: { 75: [50, 35, 25], 50: [50, 35, 25], 39.5: [50, 35], 35: [35] } };
  const dedans = (t, l, p) => (DEDANS[t][l] || []).includes(p), formats = t => [...new Set(Object.entries(DEDANS[t]).flatMap(([l, d]) => d.map(p => [+l, p].sort((a, b) => a - b).join('|'))))].sort((x, y) => { const [a, b] = x.split('|'), [c, d] = y.split('|'); return a - c || b - d; });
  const PLATEAUX = formats('plateau');
  const TROUES = ['25|35', '25|50', '25|75', '35|35', '35|39.5', '35|50', '35|75', '50|50', '50|75'];
  const troueOk = (x, y) => TROUES.includes([+x, +y].sort((m, n) => m - n).join('|'));
  // Panneaux « plante » : trous ronds de 20 cm pour les pots, décentrés et décalés ; relevés sur photos (deux sources, à 5 mm près).
  // Centres [depuis la gauche, depuis le haut] d'un panneau posé en largeur, vu du côté lisse
  const PLANTES = { '35|35': [[13, 14]], '35|50': [[13.4, 13.8], [36.7, 21.6]], '35|75': [[13, 17.7], [37.8, 21.8], [61.5, 13.7]], '50|50': [[13.1, 13.1], [36.8, 19.5], [19.5, 37]], '50|75': [[13, 15.5], [40.3, 12.8], [62.2, 27.2], [28.8, 36.6]] };
  // posé en hauteur : le même panneau tourné d'un quart de tour
  const pots = (a, b) => { const l = PLANTES[[+a, +b].sort((m, n) => m - n).join('|')] || []; return +a < +b ? l.map(([x, y]) => [a - y, x]) : l; };
  // Parois en verre du catalogue USM (vitrines)
  const VERRES = ['25|25', '25|35', '25|39.5', '25|50', '25|75', '35|35', '35|39.5', '35|50', '35|75', '39.5|50', '50|50', '50|75'];
  // Portes en verre : mêmes 12 formats, mais dans un seul sens (largeur, hauteur) : 39,5 × 50 est la seule plus haute que large
  const vitreOk = (w, h) => w === 39.5 && h === 50 || (w >= h && !(w === 50 && h === 39.5) && VERRES.includes(h + '|' + w));
  // Ferrures d'une porte en verre, d'après photo : deux charnières chromées en quart de rond à gauche, et à droite,
  // à mi-hauteur, un bouton rond chromé sur une patte noire. w × h en pixels, k = pixels par centimètre
  const ferrure = (w, h, k) => { const n = x => Math.round(x * 100) / 100, r = n(Math.min(Math.max(4.4 * k, 4), h * .3)), b = n(Math.min(Math.max(1.55 * k, 1.9), h * .16)), x = n(w - Math.max(4.4 * k, b * 2.4)), y = n(h / 2), t = n(Math.max(.4, b * .16)), quart = (d, x1, y1, x2, y2) => `<path d="${d}" fill="#c6cacc" stroke="#4a4e51" stroke-width="${t}" stroke-linejoin="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-opacity=".85" stroke-width="${n(r * .16)}" stroke-linecap="round"/>`;
    return quart(`M0 0H${r}A${r} ${r} 0 0 1 0 ${r}Z`, n(r * .2), n(r * .24), n(r * .62), n(r * .24)) + quart(`M0 ${n(h)}H${r}A${r} ${r} 0 0 0 0 ${n(h - r)}Z`, n(r * .2), n(h - r * .62), n(r * .2), n(h - r * .24))
      + `<path d="M${x} ${n(y - b * .86)}H${n(w)}V${n(y + b * .86)}H${x}Z" fill="#202123"/><circle cx="${x}" cy="${y}" r="${b}" fill="#8b9093" stroke="#3c4043" stroke-width="${t}"/><circle cx="${n(x - b * .06)}" cy="${n(y - b * .08)}" r="${n(b * .7)}" fill="#dfe2e3"/><circle cx="${n(x - b * .24)}" cy="${n(y - b * .28)}" r="${n(b * .28)}" fill="#fff"/>`; };
  // Feutre rainuré et ses deux languettes noires, sur un panneau de w × h cm ; at(u, t) donne le point à l'écran, u depuis la gauche et t depuis le haut
  const rainures = (w, h, v, at, k) => { const pas = k < .9 ? 7 : 5, m = 1.6, L = [], dans = (u, t) => u >= m && u <= w - m && t >= m && t <= h - m;
    if (v === 'vertical') { const n = Math.round(w / pas), e = w / n; for (let i = 1; i < n; i++) L.push([[i * e, m + 1], [i * e, h - m - 1]]); }
    else if (v === 'diagonal') for (let c = pas * 1.2; c < w + h; c += pas * 1.42) { const a = [Math.max(m, c - h + m), 0], b = [Math.min(w - m, c - m), 0]; a[1] = c - a[0]; b[1] = c - b[0]; if (b[0] - a[0] > 1.5) L.push([a, b]); }
    else if (v === 'rond') for (let r = pas; r < Math.hypot(w, h); r += pas) { let q = []; const n = Math.max(8, Math.round(r / 1.6)); for (let i = 0; i <= n; i++) { const x = Math.PI / 2 * i / n, p = [w - r * Math.sin(x), h - r * Math.cos(x)]; if (dans(...p)) q.push(p); else if (q.length) { if (q.length > 1) L.push(q); q = []; } } if (q.length > 1) L.push(q); }
    const n2 = x => Math.round(x * 100) / 100, d = (dx, dy) => L.map(q => 'M' + q.map(p => { const s = at(...p); return n2(s[0] + dx) + ' ' + n2(s[1] + dy); }).join('L')).join(''), pat = (t0, t1) => `<path d="M${[[w / 2 - 2, t0], [w / 2 + 2, t0], [w / 2 + 2, t1], [w / 2 - 2, t1]].map(p => at(...p).map(n2).join(' ')).join('L')}Z" fill="#17181a" stroke="#000" stroke-opacity=".35" stroke-width=".4"/>`;
    return (L.length ? `<path d="${d(0, 0)}" stroke="#000" stroke-opacity=".3" stroke-width="${n2(Math.max(.6, .75 * k))}" stroke-linejoin="round"/><path d="${d(.5 * k, .35 * k)}" stroke="#fff" stroke-opacity=".17" stroke-width="${n2(Math.max(.4, .4 * k))}" stroke-linejoin="round"/>` : '') + pat(0, 3) + pat(h - 2, h); };
  // Porte escamotable : une tôle à elle (pas celle des abattantes), en deux tailles seulement
  const ESCAMOTE = ['35|50', '35|75'];
  // Tiroirs (catalogue USM) : une seule largeur, 39,5, une seule profondeur, 50, et quatre hauteurs de case. Une case de 39,5 en prend un,
  // une case de 75 en prend deux, côte à côte, sans tube ni paroi entre eux
  const TIROIRS = { 10: '', 17.5: 'A6', 25: 'A5', 35: 'A4' };
  // Façade d'un tiroir, d'après photos : plus basse que la case, et une réglette chromée sur toute la largeur, qui sert de poignée.
  // at(u, t) : point à l'écran, u depuis la gauche et t depuis le haut, en cm ; l × h : taille de la façade ; k : pixels par cm
  const reglette = (at, l, h, k) => { const n = x => Math.round(x * 100) / 100, b = (t0, t1, f, o = 1) => `<path d="M${[at(0, t0), at(l, t0), at(l, t1), at(0, t1)].map(p => n(p[0]) + ' ' + n(p[1])).join('L')}Z" fill="${f}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`, e = Math.max(.95, 1.7 / k), y = 2.05;
    return b(0, .5, '#17181a', .1) + b(0, 1, '#17181a', .06) + b(y + e, y + e + 1.5, '#17181a', .06) + b(y + e, y + e + .95, '#17181a', .09) + b(y + e, y + e + .45, '#17181a', .14)
      + b(y, y + e, '#a6abae') + b(y, y + e * .26, '#ffffff', .9) + b(y + e * .7, y + e, '#4a4f52', .8); };
  // Serre-livres aimanté USM : une tôle pliée en équerre, 11,5 × 16 × 14,2 cm (smow) ; noir et gris clair, blanc plus récent
  const SERRE = 'serre-livres', SERRES = ['Blanc', 'Gris clair', 'Noir'];
  // Dessin d'après photos, aux vraies mesures : même largeur pour les deux ailes (16), 14,2 de haut, 11,5 pour la semelle ; coins libres arrondis, tôle mince. 100 × 100
  const serre = col => { const [c, ink] = tint(col), noir = ink === '#ffffff', id = 'sl-' + col.replace(/\W/g, ''), R = v => Math.round(v * 100) / 100, A = .42, B = .64, k = 4.3, e = .19, r = 1.15;
    // x : largeur, y : hauteur, z : vers les livres
    const P = (x, y, z) => { const d = x * Math.sin(A) + z * Math.cos(A); return `${R(27.5 + (x * Math.cos(A) - z * Math.sin(A)) * k)} ${R(54 + (-y * Math.cos(B) + d * Math.sin(B)) * k)}`; };
    const aile = (f, L) => `M${f(0, 0)}L${f(0, L - r)}Q${f(0, L)} ${f(r, L)}L${f(16 - r, L)}Q${f(16, L)} ${f(16, L - r)}L${f(16, 0)}Z`, droite = d => aile((x, u) => P(x, u, -d), 14.2), semelle = d => aile((x, u) => P(x, -d, u), 11.5);
    const g = (n, a, b, l) => { const [x1, y1] = a.split(' '), [x2, y2] = b.split(' '); return `<linearGradient id="${id}${n}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${l.map(([o, q, w]) => `<stop offset="${o}" stop-color="${q}" stop-opacity="${w}"/>`).join('')}</linearGradient>`; }, plein = (d, f) => `<path d="${d}" fill="${c}"/><path d="${d}" fill="${f}"/>`;
    const n3 = q => q.split(' ').map(Number), [ax, ay] = n3(P(0, 0, 0)), [bx, by] = n3(P(16, 0, 0)), [mx, my] = n3(P(8, 0, 0)), [zx, zy] = n3(P(8, 0, 11.5)), nl = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / nl, ny = (bx - ax) / nl, h = (zx - mx) * nx + (zy - my) * ny, normal = `${R(mx + nx * h)} ${R(my + ny * h)}`;
    return `<defs>${g('a', P(1, 14, 0), P(15, 0, 0), noir ? [[0, '#fff', .2], [.5, '#fff', .07], [1, '#000', .2]] : [[0, '#000', .03], [.5, '#000', .09], [1, '#000', .17]])}${g('b', P(8, 0, 0), normal, noir ? [[0, '#000', .5], [.3, '#000', .1], [.7, '#fff', .1], [1, '#fff', .17]] : [[0, '#000', .2], [.22, '#000', .07], [.6, '#fff', .15], [1, '#fff', .4]])}${g('c', P(0, 0, 6), P(16, 0, 6), [[0, '#fff', noir ? .08 : .25], [.5, '#fff', 0], [1, '#000', .08]])}</defs>`
      + [0, 1, 2, 3, 4].map(n => `<path d="${semelle(.25)}" stroke="#17181a" stroke-opacity=".05" stroke-width="${1 + n * 1.5}" stroke-linejoin="round" fill="#17181a" fill-opacity=".05"/>`).join('')
      + plein(semelle(e), noir ? 'rgba(0,0,0,.55)' : 'rgba(40,44,46,.5)') + plein(semelle(0), `url(#${id}b)`) + `<path d="${semelle(0)}" fill="url(#${id}c)"/>`
      + plein(droite(e), noir ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.75)') + plein(droite(0), `url(#${id}a)`)
      // le pli, puis les arêtes : la lumière accroche le bord de la tôle
      + `<path d="M${P(.1, .32, 0)}L${P(15.9, .32, 0)}" stroke="#000" stroke-opacity="${noir ? .22 : .07}" stroke-width="1.1"/><path d="M${P(.1, 0, .12)}L${P(15.9, 0, .12)}" stroke="#fff" stroke-opacity="${noir ? .2 : .4}" stroke-width=".5"/><path d="M${P(0, 0, 11.5 - r)}Q${P(0, 0, 11.5)} ${P(r, 0, 11.5)}L${P(16 - r, 0, 11.5)}Q${P(16, 0, 11.5)} ${P(16, 0, 11.5 - r)}" stroke="#fff" stroke-opacity="${noir ? .3 : .85}" stroke-width=".6"/><path d="${semelle(e)}${semelle(0)}${droite(e)}" stroke="#17181a" stroke-opacity="${noir ? .28 : .2}" stroke-width=".45" stroke-linejoin="round"/>`; };
  const sizes = (v, col) => { if (v === SERRE) return ['14.2|16']; if (SOFT[col]) return [...SOFTS]; if (v === 'tiroir') return Object.keys(TIROIRS).map(Number).sort((a, b) => a - b).map(h => h + '|39.5'); if (v === 'porte escamotable') return [...ESCAMOTE]; if (/^tablette/.test(v || '')) return formats(col === VERRE ? 'verre' : 'tablette'); if (col === VERRE) return [...VERRES]; if (/^plante/.test(v || '')) return Object.keys(PLANTES); if (/^plateau/.test(v || '')) return [...PLATEAUX]; if (/^trou/.test(v || '')) return [...TROUES]; const o = []; for (const a of COTES) for (const b of COTES) if (a <= b && (/^porte/.test(v || '') ? doorOk(b, a) : panelOk(a, b))) o.push(a + '|' + b); return o; };
  const parse = id => {
    const p = id.split('|');
    if (p[0] === 't') return { fam: 't', len: +p[1], v: p[2] || '' };
    if (p[0] === 'p') return { fam: 'p', col: p[1], a: +p[2], b: +p[3], v: p[4] || '' };
    return { fam: p[0], name: p.slice(1).join('|') };
  };
  const name = id => {
    const p = parse(id);
    if (p.fam === 't') return `Tube ${p.len} mm${p.v ? ' fendu' : ''}`;   // « trou » dans l'identifiant = tube fendu
    if (p.fam === 'p') { if (SOFT[p.col]) { const c = p.col.slice(5), t = `${fr(p.a)} × ${fr(p.b)}`; return p.v === 'vertical' ? `Soft Panel duo ${t}, ${c} / ${SOFT[p.col][2]}` : `Soft Panel ${t}, ${c}, ${p.v}`; } if (p.col === VERRE) return `${{ porte: 'Porte', tablette: 'Tablette' }[p.v] || 'Panneau'} en verre ${fr(p.a)} × ${fr(p.b)}`; if (p.v === SERRE) return `Serre-livres, ${p.col.toLowerCase()}`; if (p.v === 'tiroir') return `${TIROIRS[p.a] ? 'Tiroir ' + TIROIRS[p.a] : 'Petit tiroir'} ${fr(p.a)} × ${fr(p.b)}, ${p.col.toLowerCase()}`; if (p.v === 'plante') return `Panneau plante ${fr(p.a)} × ${fr(p.b)}, ${p.col.toLowerCase()}`; const w = /^(porte|plateau|tablette)/.exec(p.v), rest = w ? p.v.slice(w[1].length) : p.v ? ' ' + p.v : '';
      return `${w ? w[1][0].toUpperCase() + w[1].slice(1) : 'Panneau'} ${fr(p.a)} × ${fr(p.b)}${rest}, ${p.col.toLowerCase()}`; }
    return p.fam === 's' ? SMALL[p.name] || p.name : p.name.replace(/^(inos c4) (?!\()/i, '$1 (5) ');   // sans nombre, c'est le 5 tiroirs
  };
  const add = (a, b, k = 1) => { const o = { ...a }; for (const i in b) { o[i] = (o[i] || 0) + k * b[i]; } return o; };
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, n]) => n));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  // ordre d'affichage : petites pièces, tubes du plus long au plus court, panneaux par couleur (panneaux de toutes formes, portes, puis plateaux, tablettes, tiroirs et serre-livres ; par petit côté puis grand côté)
  const kind = v => v === SERRE ? 5 : v === 'tiroir' ? 4 : /^tablette/.test(v) ? 3 : /^plateau/.test(v) ? 2 : /^porte/.test(v) ? 1 : 0;
  const FORMES = ['', 'troué', 'intérieur', 'plante', 'abîmé'];
  const order = id => { const p = parse(id);
    return p.fam === 's' ? Object.keys(SMALL).indexOf(p.name) : p.fam === 't' ? 1000 - p.len + (p.v ? .5 : 0)
      : p.fam === 'p' ? 2000 + (p.col === VERRE ? 40 : SOFT[p.col] ? 41 + Object.keys(SOFT).indexOf(p.col) : Object.keys(COLORS).indexOf(p.col)) * 1e5 + kind(p.v) * 1.6e4 + p.a * 200 + p.b + (SOFT[p.col] ? MOTIFS.indexOf(p.v) * .2 : !p.v ? 0 : FORMES.includes(p.v) ? FORMES.indexOf(p.v) * .1 : .5) : 9e6; };
  const sorted = ids => [...ids].sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'fr'));

  /* Plan : { cols:[largeurs], rows:[hauteurs, du bas vers le haut], D: profondeur, off:{'c:r':1}, faces:{clé:'Couleur|variante'}, hide:[tubes absents, et boules absentes « s:x:niveau:z »] }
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
  // Plateaux coulissants : à l'intérieur d'une case, « p:colonne:rangée:place » (0 en haut, 1 au milieu, 2 en bas) ; une case basse n'en a qu'un
  const places = h => h >= 25 ? [0, 1, 2] : h >= 15 ? [0] : [], hauteurPlateau = (h, n) => n === 0 ? h - 4.2 : n === 1 ? h / 2 + 1.7 : 5.4;
  const faceDim = (pl, key) => { const [t, x, y] = key.split(':'); return t === 'h' || t === 'p' ? [pl.D, pl.cols[x]] : t === 'v' ? [pl.D, pl.rows[y]] : [pl.rows[y], pl.cols[x]]; };   // façade : hauteur, largeur
  // variante « bas » : fond de 35 de haut posé en bas d'une case plus haute (le Meuble Salon)
  // « plateau avant » : plateau de 35 de profondeur posé devant dans une case plus profonde (le Bureau)
  // Soft Panel : dans un cadre de 35 de haut, devant, derrière ou sur un côté, jamais à plat
  const softOk = (pl, key, v) => { const [a, b] = faceDim(pl, key), [h, l] = key[0] === 'v' ? [b, a] : [a, b]; return /^[fbv]/.test(key) && h === 35 && [35, 50, 75].includes(l) && [...MOTIFS, 'lisse'].includes(v); };
  // Porte coulissante (façade « coulissante ») : une porte ordinaire vissée devant un plateau coulissant, tout en bas de la case, par un jeu de
  // 2 équerres en T. Le plateau prend la couleur de la porte, sauf si un autre est posé à la place basse (« plateauBas »)
  const plateauBas = (pl, c, r) => `p:${c}:${r}:${places(pl.rows[r] || 0).at(-1) ?? 0}`;
  const coulisseOk = (pl, key) => { const [t, , r] = key.split(':'), [h, l] = faceDim(pl, key); return t === 'f' && places(pl.rows[r] || 0).length > 0 && doorOk(l, h) && dedans('plateau', l, pl.D); };
  // Porte escamotable : elle se lève par le haut puis rentre sous la plaque du dessus. Case de 35 de haut, 50 ou 75 de large, 35 ou 50 de fond
  const escamoteOk = (pl, key) => { const [h, l] = faceDim(pl, key); return key[0] === 'f' && ESCAMOTE.includes(h + '|' + l) && [35, 50].includes(pl.D); };
  const estEscamote = (pl, c, r) => /\|porte escamotable$/.test((pl.faces || {})[`f:${c}:${r}`] || '');
  const estCoulisse = (pl, c, r) => /\|coulissante$/.test((pl.faces || {})[`f:${c}:${r}`] || '');
  // Tiroir : une case de 39,5 ou 75 de large et 50 de profondeur, de 10, 17,5, 25 ou 35 de haut ; il la remplit, il n'y a donc rien d'autre dedans
  // place de chaque façade dans la case, selon sa largeur : [début, largeur]
  const RANGS = { 39.5: [[1, 37.5]], 75: [[1, 36.4], [37.6, 36.4]] };
  // « tiroir » remplit la hauteur de la case ; « tiroir moyen » (17,5) : plus bas que la case, il pend sous le haut et laisse le reste libre.
  // En lettres : tidy refuse les chiffres, et une version plus ancienne de l'app effacerait le tiroir
  const TAILLES = { petit: 10, moyen: 17.5, grand: 25, haut: 35 }, tailleDe = v => TAILLES[String(v || '').slice(7)] || 0, tiroirDe = n => 'tiroir ' + Object.keys(TAILLES).find(k => TAILLES[k] === n);
  const hautTiroir = (pl, c, r) => { const v = ((pl.faces || {})[`f:${c}:${r}`] || '').split('|')[1] || ''; return tailleDe(v) || pl.rows[r]; };
  const tiroirsDe = (pl, key) => { const [h, l] = faceDim(pl, key); return key[0] === 'f' && l in RANGS && pl.D === 50 ? Object.keys(TIROIRS).map(Number).filter(n => n <= h).sort((a, b) => a - b).map(n => n === h ? 'tiroir' : tiroirDe(n)) : []; };
  const tiroirOk = (pl, key, v) => tiroirsDe(pl, key).includes(v) || tailleDe(v) === faceDim(pl, key)[0] && tiroirsDe(pl, key).includes('tiroir');
  const estTiroir = (pl, c, r) => /\|tiroir/.test((pl.faces || {})[`f:${c}:${r}`] || '');
  const faceOk = (pl, key, v, col) => { if (SOFT[col]) return softOk(pl, key, v); if (/^tiroir/.test(v || '')) return !!COLORS[col] && tiroirOk(pl, key, v); if (key[0] === 'p' && estTiroir(pl, ...key.split(':').slice(1))) return false; if (v === 'coulissante') return !!COLORS[col] && coulisseOk(pl, key); if (v === 'porte escamotable') return !!COLORS[col] && escamoteOk(pl, key); const [a, b] = faceDim(pl, key); if (key[0] === 'p') { const [, , r, n] = key.split(':'); const p = v === 'plateau avant' ? a > 35 ? 35 : 0 : v === 'plateau' ? a : 0; return places(pl.rows[r] || 0).includes(+n) && (v === 'tablette' ? dedans(col === VERRE ? 'verre' : 'tablette', b, a) : p > 0 && col !== VERRE && dedans('plateau', b, p)); } return col === VERRE ? v === 'porte' ? key[0] === 'f' && vitreOk(b, a) : !v && VERRES.includes([a, b].sort((m, n) => m - n).join('|')) : v === 'bas' ? key[0] === 'b' && a > 35 && panelOk(35, b) : /^porte/.test(v || '') ? key[0] === 'f' && doorOk(b, a) : /^trou/.test(v || '') ? troueOk(a, b) : /^plante/.test(v || '') ? pots(a, b).length > 0 : /^(int.*|abîmé)?$/.test(v || '') && panelOk(a, b); };
  function faceId(pl, key) {
    const [col, v] = pl.faces[key].split('|'), [a, b] = faceDim(pl, key);
    return /^tiroir/.test(v || '') ? panelId(col, tailleDe(v) || a, 39.5, 'tiroir') : v === 'plateau avant' ? panelId(col, 35, b, 'plateau') : v === 'bas' ? panelId(col, 35, b) : panelId(col, a, b, v === 'lisse' ? 'vertical' : v === 'coulissante' ? 'porte' : v);
  }
  /* Paroi entre deux cases voisines : la règle USM y met un panneau intérieur, percé tout autour, pour fixer portes, plateaux ou tablettes des deux
     côtés. Seulement debout : dessus et dessous restent des panneaux normaux */
  const entreDeux = (pl, k) => { const [t, c, r] = k.split(':'), ok = x => x >= 0 && x < pl.cols.length && +r < pl.rows.length && !pl.off?.[`${x}:${r}`]; return t === 'v' && ok(c - 1) && ok(+c); };
  const cloisons = pl => pl.rows.flatMap((_, r) => pl.cols.map((_, c) => `v:${c}:${r}`)).filter(k => entreDeux(pl, k));
  // une paroi du bord se retrouve entre deux cases, ou l'inverse : son panneau suit. Celles qui n'ont pas changé de place ne bougent pas
  const accorde = (pl, avant) => { const now = cloisons(pl), F = pl.faces; for (const k of now) if (!avant.includes(k) && COLORS[F[k]] && faceOk(pl, k, 'intérieur', F[k])) F[k] += '|intérieur'; for (const k of avant) if (!now.includes(k) && /\|intérieur$/.test(F[k] || '')) F[k] = F[k].split('|')[0]; return now; };
  const usedFaces = pl => { const ok = new Set(); for (const [c, r] of cells(pl)) { const f = facesOf(c, r); (pl.rows.length ? Object.values(f) : [f.bas]).forEach(k => ok.add(k)); places(pl.rows[r] || 0).forEach(n => ok.add(`p:${c}:${r}:${n}`)); }
    return Object.keys(pl.faces).filter(k => pl.faces[k] && ok.has(k)); };
  // boules tenues par au moins un tube : une boule sans tube disparaît avec lui
  const noeuds = pl => { const n = new Set(); for (const k of edges(pl).keys()) { const [t, a, b, z] = k.split(':'); if (t === 'w') n.add(`${a}:${b}:${z}`).add(`${+a + 1}:${b}:${z}`); else if (t === 'd') n.add(`${a}:${b}:0`).add(`${a}:${b}:1`); else n.add(`${a}:${b}:${z}`).add(`${a}:${+b + 1}:${z}`); } return n; };
  const joints = pl => { const n = noeuds(pl); for (const k of pl.hide || []) if (k[0] === 's') n.delete(k.slice(2)); return n; };
  // Tringle de penderie : un tube de la largeur de la case, sans connecteurs, tenu par un support, toujours sous une plaque en métal.
  // plan.tringles = ['colonne:rangée'] ; sans plaque au-dessus, elle ne compte plus
  const tringleOk = (pl, c, r) => { const h = (pl.faces || {})[`h:${c}:${r + 1}`]; return (pl.rows[r] || 0) >= 25 && !pl.off?.[`${c}:${r}`] && c < pl.cols.length && !!h && !!COLORS[h.split('|')[0]] && !/\|plante/.test(h) && !estEscamote(pl, c, r) && !estTiroir(pl, c, r); };
  const tringles = pl => [...new Set(pl.tringles || [])].map(k => k.split(':').map(Number)).filter(([c, r]) => tringleOk(pl, c, r));
  // Pots de fleur : plan.pots = { 'colonne:niveau:trou': couleur }, dans les trous d'un panneau plante posé à plat. Sans ce panneau, ils ne
  // comptent plus. Le pot descend de 15,5 cm sous le panneau : 17,5 de haut en dessous (donc jamais sur le panneau du sol), et pas de plateau dans le passage
  const POTS = { terracotta: ['#bb7a51', '#d9a57e', '#744326'], basalte: ['#989591', '#bfbcb7', '#5d5b58'] };
  const potOk = (pl, c, y) => { const h = pl.rows[y - 1] || 0; return y > 0 && h >= 17.5 && c < pl.cols.length && (!cells(pl).some(q => q[0] === c && q[1] === y - 1) || ![0, 1, 2].some(n => (pl.faces || {})[`p:${c}:${y - 1}:${n}`] && h - hauteurPlateau(h, n) < 16)) && !(h < 20 && estCoulisse(pl, c, y - 1)) && !estEscamote(pl, c, y - 1) && !estTiroir(pl, c, y - 1) && !estTiroir(pl, c, y); };
  const potsDe = pl => { const vus = new Set(usedFaces(pl)); return Object.entries(pl.pots || {}).map(([i, col]) => [...i.split(':').map(Number), col]).filter(([c, y, n, col]) => POTS[col] && vus.has(`h:${c}:${y}`) && /\|plante$/.test(pl.faces[`h:${c}:${y}`]) && potOk(pl, c, y) && n < pots(pl.cols[c], pl.D).length); };
  // Le pot, d'après photo et cotes USM : argile mate striée, 22 cm en haut, 13,3 en bas, 20 de haut, large rebord posé sur une bague noire.
  // rond(r, h) : cercle de rayon r à la hauteur h (0 = le panneau), à l'écran, en partant de la droite puis par l'avant. « bas » : ce qui pend
  // sous le panneau ; « haut » : le rebord et le substrat (« seul » : sans la bague ni l'ombre). s : pixels par cm
  // Liaisons entre tubes et boules, d'après la fiche technique et des photos : boule de 25 mm, tube de 19 mm, au bout chanfreiné, qui s'arrête
  // à 9 mm du centre. On regarde de la droite et d'en haut : un cm vers le fond se voit comme FUITE à l'écran. Le bout d'un tube est donc une
  // ellipse. À droite et au-dessus de la boule, le tube passe devant elle ; à gauche et dessous, elle passe devant lui.
  // bord(sens, pres) : la moitié de cette ellipse tournée vers nous (pres) ou vers le fond, en cm autour du centre de la boule
  const FUITE = [.32, -.235], RB = 1.25, RT = .95, bord = (sens, pres = 1, coupe = 0, dx = 0) => { const [fx, fy] = FUITE, l = [], horiz = sens === 'd' || sens === 'g', a = Math.atan2(RT * (horiz ? -fy : fx), RT), m = RT / Math.hypot(RT, RT * (horiz ? fy : fx)), n = 12, u = sens === 'd' || sens === 'b' ? .9 + dx : -.9 - dx;
    for (let i = 0; i <= n; i++) { const t = a + (pres ? -1 : 1) * (coupe + (Math.PI - 2 * coupe) * i / n), c = RT * Math.cos(t), z = RT * Math.sin(t); l.push(horiz ? [u + fx * z, -(c - fy * z) * m] : [(c + fx * z) * m, u + fy * z]); } return l; };
  const unite = l => l.map(p => p.map(x => Math.round((x / RB / 2 + .5) * 1e4) / 1e4).join(' ')).join('L');
  const potDefs = ['d', 'h', 'dh', 'b', 'db', 'hb', 'dhb'].map(n => { const a = q => n.includes(q), h = bord('h').reverse(), d = bord('d'), b = bord('b'), L = x => `L${x}`;
    // la boule sans ce que les tubes cachent : tour du carré, creusé en haut, à droite et en bas
    return [n, 'M0 0' + (a('h') ? L(unite([[h[0][0], -RB]])) + L(unite(h)) + L(unite([[h.at(-1)[0], -RB]])) : '') + 'L1 0' + (a('d') ? L(unite([[RB, d[0][1]]])) + L(unite(d)) + L(unite([[RB, d.at(-1)[1]]])) : '') + 'L1 1' + (a('b') ? L(unite([[b[0][0], RB]])) + L(unite(b)) + L(unite([[b.at(-1)[0], RB]])) : '') + 'L0 1Z']; }).map(([n, d]) => `<clipPath id="u-boule-${n}" clipPathUnits="objectBoundingBox"><path d="${d}"/></clipPath>`).join('') + '<linearGradient id="u-pot" x1="0" y1="0" x2="1" y2="0">' + [[0, '#000', .3], [.07, '#000', .1], [.2, '#fff', .1], [.33, '#fff', .2], [.5, '#fff', .04], [.68, '#000', .08], [.88, '#000', .28], [1, '#000', .46]].map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') + '</linearGradient><linearGradient id="u-potv" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="#000" stop-opacity=".42"/><stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>';
  const n2 = x => Math.round(x * 100) / 100, trace = l => 'M' + l.map(p => n2(p[0]) + ' ' + n2(p[1])).join('L');
  const dessinPot = (rond, col, partie, s) => { const [base, clair, fonce] = POTS[col], N = rond(1, 0).length, av = l => l.slice(0, N / 2 + 1), ar = l => [...l.slice(N / 2), l[0]], plein = (l, f, o) => `<path d="${trace(l)}Z" fill="${f}"${o ? ` fill-opacity="${o}"` : ''}/>`, trait = (l, c, o, w) => `<path d="${trace(l)}" stroke="${c}" stroke-opacity="${o}" stroke-width="${n2(w * s)}" stroke-linecap="round"/>`;
    const corps = l => plein(l, base) + plein(l, 'url(#u-pot)'), fin = s > 1.1;
    // stries du tournage : fines, un peu ondulées, jamais d'un bord à l'autre
    const strie = (ray, h, a, b, c, o, w = .28) => { const A = av(rond(ray, h)), B = av(rond(ray, h - .55)), n = A.length - 1, l = []; for (let i = Math.round(a * n); i <= Math.round(b * n); i++) { const m = .5 + .5 * Math.sin(i * .42 + h * 2); l.push([A[i][0], A[i][1] * (1 - m) + B[i][1] * m]); } return trait(l, c, o, w); };
    if (partie === 'bas') { const l = [...ar(rond(9.6, -.1)), ...av(rond(6.8, -15.2)).slice(0, 1), ...av(rond(6.68, -15.6)), ...av(rond(6.8, -15.2)).slice(-1)], ry = h => 9.6 + (h + .1) * .179;
      return corps(l) + (fin ? [[-3.2, .1, .6, clair, .3], [-4.6, .35, .94, fonce, .22], [-6.1, .06, .5, fonce, .16], [-7.2, .3, .88, clair, .26], [-8.9, .12, .7, fonce, .2], [-10.1, .45, .93, clair, .2], [-11.6, .1, .55, clair, .26], [-12.9, .3, .9, fonce, .22]].map(([h, a, b, c, o]) => strie(ry(h), h, a, b, c, o)).join('') : '') + plein(l, 'url(#u-potv)'); }
    // ombre douce sur la tôle, puis la bague
    const ombre = [1.5, .9, .4].map(d => plein(rond(10.6 + d, 0).map(q => [q[0] + .5 * s, q[1] + .25 * s]), '#000', .1)).join('');
    const bord = [...ar(rond(11, 4.2)), ...av(rond(10.45, .35))], dedans = rond(9.95, 4.45), sol = rond(9.75, 2.9).map((q, i) => [q[0], Math.min(q[1], dedans[i][1])]);
    const grains = fin ? Array.from({ length: 34 }, (_, i) => { const a = i * 2.399963, d = 8.9 * Math.sqrt((i + .6) / 34), k = ((a / (2 * Math.PI)) % 1) * N, q = rond(d, 2.9)[Math.floor(k) % N], g = ['#8b8175', '#6e655b', '#a79d8f', '#594f46'][i % 4], R = dedans[0][0] - dedans[N / 2][0], H = dedans[N / 4][1] - dedans[3 * N / 4][1], X = (dedans[0][0] + dedans[N / 2][0]) / 2, Y = (dedans[N / 4][1] + dedans[3 * N / 4][1]) / 2;
      if (((q[0] - X) / R) ** 2 + ((q[1] - Y) / H) ** 2 > .185) return ''; return `<ellipse cx="${n2(q[0])}" cy="${n2(q[1])}" rx="${n2((.55 + i % 3 * .14) * s)}" ry="${n2((.36 + i % 2 * .1) * s)}" fill="${g}"/>`; }).join('') : '';
    return (partie === 'seul' ? '' : ombre + plein(rond(10.75, .05), '#141516')) + corps(bord) + (fin ? strie(10.85, 3, .08, .62, clair, .32) + strie(10.75, 2, .4, .93, fonce, .24) + strie(10.6, 1.3, .1, .5, fonce, .18) : '')
      + plein(rond(11, 4.35), clair) + plein(rond(11, 4.35), 'url(#u-pot)') + (fin ? trait(av(rond(10.95, 4.2)), '#fff', .22, .22) : '') + plein(dedans, fonce) + plein(dedans, '#000', .35) + plein(sol, '#4b423a') + grains + trait(ar(rond(9.95, 4.45)), '#000', .3, .3); };
  // Plantes, dessinées à partir du milieu du substrat : 0 langue de belle-mère, 1 grandes feuilles, 2 échevéria. e : taille (1 = 22 cm de haut)
  const plante = (x, y, s, type, e) => { const z = s * e, veg = (b, t, w, f, c1, c2, nerv, bord) => { const B = [x + b[0] * z, y - b[1] * z], T = [x + t[0] * z, y - t[1] * z], M = [(B[0] + T[0]) / 2 + f[0] * z, (B[1] + T[1]) / 2 - f[1] * z], l = Math.hypot(T[0] - B[0], T[1] - B[1]) || 1, n = [-(T[1] - B[1]) / l * w * z, (T[0] - B[0]) / l * w * z], q = (a, c) => `${n2(a)} ${n2(c)}`;
      const G = [M[0] - n[0], M[1] - n[1]], D = [M[0] + n[0], M[1] + n[1]], axe = `Q${q(...M)} ${q(...B)}Z`, tour = `M${q(...B)}Q${q(...G)} ${q(...T)}Q${q(...D)} ${q(...B)}Z`;
      return `<path d="${tour}" fill="${c2}"${bord ? ` stroke="${bord}" stroke-width="${n2(.3 * z)}" stroke-linejoin="round"` : ''}/><path d="M${q(...B)}Q${q(...G)} ${q(...T)}${axe}" fill="${c1}"/>` + (nerv && s > .8 ? `<path d="M${q(...B)}Q${q(...M)} ${q(...T)}" stroke="${nerv}" stroke-opacity=".75" stroke-width="${n2(.16 * z)}"/>` : ''); };
    if (type === 0) return [[-3.4, 1, -7.5, 13], [3.2, 1, 7.8, 14.5], [-1.8, 1.4, -4.2, 19], [2, 1.4, 4.4, 20.5], [0, 1.6, .6, 22], [-2.8, 0, -5.6, 9.5], [2.6, 0, 5.8, 10.5], [-1.2, 0, -1.9, 15.5], [1.2, -.3, 2, 13]].map(([a, b, c, d], i) => veg([a, b], [c, d], 1.75, [(c < 0 ? 1 : -1) * .5, 0], i < 5 ? '#4b7450' : '#5f8a5c', i < 5 ? '#2f5238' : '#3d6844', '', '#b7bd6e')).join('');
    if (type === 1) { const tige = (a, b) => `<path d="M${n2(x)} ${n2(y)}Q${n2(x + a * .35 * z)} ${n2(y - b * .8 * z)} ${n2(x + a * z)} ${n2(y - b * z)}" stroke="#4d7a3c" stroke-width="${n2(.4 * z)}"/>`;
      return [[-2, 11, -10, 20, 3.4, -1, 2.5, 0], [2, 11, 9, 21, 3.4, 1, 2.5, 0], [0, 12, 1, 22, 3.6, 1.6, 1, 0], [-3, 8, -14.5, 12, 3.4, -.5, 5, 1], [3, 8, 14.5, 12.5, 3.4, .5, 5, 1], [-1.4, 8.5, -7.5, 15.5, 3.5, -1.2, 2.6, 1], [1.6, 8.5, 8, 15, 3.5, 1.2, 2.6, 1], [-2.6, 5, -13, 4.5, 3.1, 0, 5, 2], [2.8, 5, 13, 4, 3.1, 0, 5, 2], [-.6, 5, -5.5, 5.5, 3, -.6, 4.4, 2], [1, 5, 5.5, 5, 3, .8, 4.4, 2]]
        .map(([a, b, c, d, w, f, g, n]) => tige(a, b) + veg([a, b], [c, d], w, [f, g], ['#4f8544', '#66a052', '#7fb562'][n], ['#2f5c33', '#427a3d', '#57924a'][n], '#cfe3a6')).join(''); }
    return [[9, 0, 10.2, 7.5, 2.5, 0], [7, .55, 7.6, 9.6, 2.3, 1], [5, .3, 4.6, 11, 1.9, 2]].map(([nb, dec, ray, h, w, n]) => Array.from({ length: nb }, (_, i) => (i + dec) / nb * 2 * Math.PI).sort((a, b) => Math.sin(b) - Math.sin(a)).map(a => { const u = Math.cos(a), v = Math.sin(a); return veg([u * 1.5, 1.4 + n], [u * ray, h + v * (3.4 - n * .5) - 1], w, [u * 1.3, -1.6], ['#8f9db0', '#a8a9bd', '#c4aebf'][n], ['#6a7a91', '#8788a2', '#a78fa6'][n], '', '#d99aa8'); }).join('')).join(''); };
  function calc(pl) {
    const o = {}, inc = (k, n = 1) => { if (n) o[k] = (o[k] || 0) + n; };
    const nodes = joints(pl), low = [...nodes].filter(n => n.split(':')[1] === '0');
    const e = edges(pl);
    inc('s|boule', nodes.size); inc('s|connecteur', e.size * 2);
    // plan.roues : « libre » (sans frein), « avant » (frein devant), « frein » (partout) ; sinon des pieds. Une par boule du bas, comme les pieds
    for (const n of low) inc(!ROUES.includes(pl.roues) ? 's|pied' : pl.roues === 'frein' || (pl.roues === 'avant' && n.endsWith(':0')) ? 's|roulette-frein' : 's|roulette');
    for (const l of e.values()) inc(`t|${l}|`);
    const vus = usedFaces(pl); for (const k of vus) { const [t, c, r] = k.split(':'); inc(faceId(pl, k), t === 'f' && pl.cols[c] === 75 && estTiroir(pl, c, r) ? 2 : 1); }
    for (const k of vus) if (/\|porte escamotable$/.test(pl.faces[k])) inc('s|mecanisme-escamotable');
    for (const k of vus) if (/\|coulissante$/.test(pl.faces[k])) { const [, c, r] = k.split(':'), bas = pl.faces[plateauBas(pl, c, r)] || ''; inc('s|fixation-coulissante'); if (!/\|plateau/.test(bas)) inc(panelId(pl.faces[k].split('|')[0], pl.D, pl.cols[c], 'plateau')); }
    for (const q of potsDe(pl)) inc('s|pot-' + q[3]);
    for (const [c] of tringles(pl)) { inc('s|support-penderie'); inc(`t|${Math.round(pl.cols[c] * 10)}|`); }
    return o;
  }
  /* Taille réelle en cm, de boule à boule, à l'extérieur ; la hauteur part du sol : pieds ou roulettes compris. Les cotes USM (75, 35…) vont du
     centre d'une boule au centre de la suivante : elles s'additionnent sans rien ajouter entre deux tubes (tube de 732 mm + 18 mm dans la boule).
     Il ne reste que les deux boules du bout : « dimension extérieure = entraxe + 23 mm » (usm.com). Seules les boules présentes comptent.
     Pied vissé à fond 1,7 et roulette 5,7 : déduits des hauteurs Smow (70 + 4 = 74 sur pieds, 15 + 8 = 23 sur roulettes), moins les 2,3 des boules.
     parts : les pièces réelles du meuble ; sans elles, le plan décide */
  const BOUT = 2.3, PIED = 1.7, ROUE = 5.7;
  const horsTout = (pl, parts) => { const n = [...joints(pl)].map(k => k.split(':').map(Number)), cote = l => l.reduce((a, w) => [...a, a.at(-1) + w], [0]), X = cote(pl.cols), Y = cote(pl.rows);
    const a = re => Object.keys(parts || {}).some(i => re.test(i) && parts[i] > 0), roues = parts ? a(/^s\|roulette/) : ROUES.includes(pl.roues);
    const sol = !n.some(q => q[1] === 0) ? 0 : roues ? ROUE : !parts || a(/^s\|pied/) ? PIED : 0;
    const e = (i, f, plus = 0) => { const v = n.map(q => f(q[i])); return v.length ? Math.round((Math.max(...v) - Math.min(...v) + BOUT + plus) * 10) / 10 : 0; };
    return { W: e(0, x => X[x]), D: e(2, z => z * pl.D), H: e(1, y => Y[y], sol) }; };
  const dims = pl => ({ W: pl.cols.reduce((a, b) => a + b, 0), D: pl.D, H: pl.rows.reduce((a, b) => a + b, 0) });

  /* Dessin en perspective : du fond vers l'avant, de gauche à droite et de bas en haut.
     lack = { longueur: nombre manquant } colore ces tubes en orange. */
  // tubes manquants : lesquels colorer en orange
  function badEdges(pl, lack) { const left = { ...lack }, bad = new Set(); for (const [key, len] of [...edges(pl)].reverse()) if (left[len] > 0) { left[len]--; bad.add(key); } return bad; }
  // Roulette, d'après photo : roue noire de 50 mm, capot chromé, axe qui se visse dans la boule, pédale noire pour le frein.
  // Dessinée dans un carré de 78 ; l'axe est à x = 64, la bague qui touche la boule à y = 17, le sol à y = 76.5
  const ROUES = ['libre', 'avant', 'frein'];
  const roulette = frein => `<path d="M60.5 9V3.2q0-2.4 3.6-2.4t3.6 2.4V9Z" fill="#5f7299"/><path d="M61.6 1.8v7" stroke="#cfd6e2" stroke-width="1.3"/><path d="M57.4 8.6h13.4V16H57.4Z" fill="#aeb4b7"/><path d="M59.8 8.6h3.6V16h-3.6Z" fill="#fff"/><path d="M68 8.6h2.8V16H68Z" fill="#6d7275"/>`
    + `<path d="M56.6 17h14.8v20H56.6Z" fill="#c9cdcf"/><path d="M58.6 17h4v20h-4Z" fill="#fff"/><path d="M67.4 17h4v22h-4Z" fill="#83888b"/><path d="M56.4 15.6h15.2v2.8H56.4Z" fill="#17181a"/>`
    + `<path d="M16 48l11 16 8-6-6-16Z" fill="#101113"/><path d="M26 59 14.6 47C7.6 32 20 12 41 12c12 0 19 8 25 15 8 6 11 14 9.8 23L52 50Z" fill="#26282a"/><path d="M26 59 14.6 47C10 37 14 26 22.4 19.200c-4 9-3 21 6 32Z" fill="#eef0f0"/><path d="M22.400 19.200c-4 9-3 21 6 32l2-5c-6-9-7-20-1.600-30.700Z" fill="#8f8a83"/><path d="M41 14.500c7-.5 12 2.500 16 7" stroke="#8d9396" stroke-width="1.600" stroke-linecap="round"/>`
    + (frein ? `<path d="M9.500 37 25 41l4 20-3.500 1.500-9-11-5.500-3Z" fill="#17181a"/><path d="M1.700 25.200 4 24l13 2.600 9.500 14.200-2.800 2.700L10 38 1.700 28Z" fill="#1f2022"/><path d="M4 25.400l12.600 2.400L25 40.200 11 36.200Z" fill="#46494c"/><path d="M7 29.500l12 2.500M9.500 33l12.500 3" stroke="#17181a" stroke-width="1"/>` : '')
    + `<ellipse cx="51" cy="52.500" rx="24.800" ry="24" fill="#131415"/><path d="M25.600 60C25 42 38 28.600 53 29c13 .5 22 9.500 22.500 21" stroke="#e9ebec" stroke-width="1.700"/><ellipse cx="51.600" cy="53" rx="20.500" ry="19.800" fill="#2d2f31"/><path d="M34 46c4-8 11-11.500 18-11.500" stroke="#6b6f72" stroke-width="1.600" stroke-linecap="round"/>`;
  const FOOT = 0.936;   // largeur / hauteur de l'image du pied
  // Ombres et reflets communs à tous les dessins
  const grad = (id, x2, y2, ...st) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`, INK = '#17181a';
  const DEFS = '<defs>' + grad('u-haut', 1, .5, [0, '#fff', .28], [.6, '#fff', 0], [1, INK, .03]) + grad('u-face', .3, 1, [0, '#fff', .12], [.5, '#fff', 0], [1, INK, .035]) + grad('u-cote', 0, 1, [0, INK, .13], [1, INK, .19])
    + grad('u-fond', 0, 1, [0, INK, .26], [.4, INK, .15], [1, INK, .1]) + grad('u-gauche', 1, 0, [0, INK, .09], [1, INK, .22]) + grad('u-bas', 0, 1, [0, INK, .15], [1, INK, .02]) + grad('u-sort', 0, 1, [0, INK, .02], [.5, '#fff', .02], [1, '#fff', .14])
    // chrome : bande de lumière franche, puis horizon sombre, puis reflet du sol
    + potDefs
    + grad('u-tube', 0, 1, ...[[0, '#54585b'], [.08, '#8e9295'], [.17, '#d3d5d6'], [.25, '#fff'], [.44, '#fff'], [.5, '#a9acae'], [.58, '#45484b'], [.7, '#4f5254'], [.8, '#8f8e8a'], [.9, '#c0bdb6'], [.96, '#8f8d89'], [1, '#4b4e50']].map(q => [...q, 1]))
    + grad('u-bras', 1, .9, ...[[0, '#8d9396'], [.2, '#f4f5f6'], [.42, '#b4babc'], [.6, '#fafbfb'], [.82, '#c3c8ca'], [1, '#858b8e']].map(q => [...q, 1]))
    + grad('u-manque', 0, 1, ...[[0, '#8f2a05'], [.1, '#cf4310'], [.25, '#ffb594'], [.4, '#ff9c72'], [.52, '#e04f16'], [.62, '#a93207'], [.75, '#b93a0a'], [.9, '#e2622e'], [1, '#8a2804']].map(q => [...q, 1])) + '</defs>';
  // Portes d'un dessin : celles en métal basculent vers l'avant autour du bas, celles en verre pivotent autour de la gauche, les coulissantes sortent avec leur plateau
  const portes = pl => usedFaces(pl).filter(k => k[0] === 'f' && /\|(porte|coulissante|tiroir)/.test(pl.faces[k])).flatMap(k => { const [, c, r] = k.split(':'); return estTiroir(pl, c, r) && pl.cols[c] === 75 ? [k, k + ':1'] : [k]; });   // deux tiroirs : le second finit par « :1 »
  // Plateaux qu'on peut sortir seuls : case sans façade, ou derrière une porte à ouvrir d'abord (pas celui d'une porte coulissante)
  const tiroirs = pl => usedFaces(pl).filter(k => { const [t, c, r] = k.split(':'), f = pl.faces[`f:${c}:${r}`]; return t === 'p' && /\|plateau/.test(pl.faces[k]) && (!f || /\|porte/.test(f)); });
  // Mécanisme de porte abattante, d'après photos : un bras par côté, vissé à plat sur la paroi, bague vers le fond. Vu de côté, en cm depuis
  // la charnière : [avancée, hauteur]. Le corps est fixe ; la patte tourne avec la porte : sa longue tige est
  // cachée dans l'épaisseur de la porte, il n'en dépasse que deux joues minces, creusées, couchées le long du bord ; une bielle (longueur
  // constante) la relie à un levier, qui pivote dans le corps et tend les deux ressorts quand la porte descend
  const BRAS = { pivot: [-5.8, 2.5], levier: 2.7, bielle: 7, axe: [1.5, 1.05], patte: [[.3, .1], [.35, 1.05], [.75, 1.6], [1.35, 1.78], [2, 1.68], [2.9, 1.25], [4, .85], [5.4, .55], [7.2, .38], [7.2, .1]], ressorts: [[-10.1, 4.45], [-9.9, 3.2]] };
  const brasPose = a => { const sin = Math.sin(a), cos = Math.cos(a), tourne = ([s, n]) => [s * sin - n * cos, s * cos + n * sin], P = tourne(BRAS.axe), F = BRAS.pivot, dx = F[0] - P[0], dy = F[1] - P[1], d = Math.hypot(dx, dy), m = (d * d + BRAS.bielle ** 2 - BRAS.levier ** 2) / (2 * d), h = Math.sqrt(Math.max(0, BRAS.bielle ** 2 - m * m));
    // bout du levier : à la fois à une bielle de la patte et à un levier du pivot
    return { P, F, B: [P[0] + (dx * m + dy * h) / d, P[1] + (dy * m - dx * h) / d], patte: BRAS.patte.map(tourne) }; };
  function draw(pl, { w, h, max = 4, lack, edge = 1, pad = 7, feet: [nf, na, nl = 0, nb = 0] = [0, 0], pick, ouvert = {}, clic }) {
    const feet = nf + na + nl + nb, socle = nl + nb ? 7.2 : feet ? 3.9 : 0;   // [pieds, pieds d'angle, roulettes, roulettes à frein]
    const { W, H } = dims(pl), ox1 = pl.D * .37, oy1 = pl.D * .27, q0 = pl.D / (pl.D + 2.2 * Math.max(W, H) + 120);   // q0 : la profondeur rapetisse, comme à l'œil
    const mesPots = potsDe(pl), tete = mesPots.some(q => q[1] === pl.rows.length) ? 22 : 0;   // un pot posé tout en haut dépasse, avec sa plante
    // portes ouvertes (0 à 1) : le meuble recule un peu pour que la porte tienne dans l'image
    const battants = portes(pl).filter(i => ouvert[i] > 0).map(i => { const [, c, r, n = 0] = i.split(':').map(Number), v = pl.faces[`f:${c}:${r}`].startsWith(VERRE + '|'), t = /\|coulissante/.test(pl.faces[i]) ? ouvert[i] * pl.D * .85 : 0, a = ouvert[i] * Math.PI * (v ? .53 : .5), l = pl.cols[c] - 1.6, h = pl.rows[r] - 2, x0 = pl.cols.slice(0, c).reduce((p, q) => p + q, 0) + .8, y0 = pl.rows.slice(0, r).reduce((p, q) => p + q, 0) + 1;
      // tiroir : il sort presque en entier, sa façade reste droite
      if (estTiroir(pl, c, r)) { const t = ouvert[i] * 41; const [de, large] = RANGS[pl.cols[c]]?.[n] || [1, pl.cols[c] - 2]; return { i, c, r, n, d: 1, t: 0, dt: t, a: 0, l: large, h: hautTiroir(pl, c, r) - 2.7, x0: x0 - .8 + de, y0: y0 + pl.rows[r] - hautTiroir(pl, c, r) + .35, av: t + 1.4 }; }
      // escamotable : d'abord elle se lève (55 % du mouvement), puis elle rentre ; sa poignée reste dehors
      if (estEscamote(pl, c, r)) { const x = ouvert[i], a = Math.min(1, x / .55) * Math.PI / 2, g = Math.max(0, (x - .55) / .45) * (h - 7); return { i, c, r, e: 1, g, a, l, h, x0, y0, av: h * Math.sin(a) - g + .4 }; }
      return { i, c, r, v, t, a, l, h, x0, y0, av: t ? t + 1.9 : (v ? l : h) * Math.sin(a) + .4 }; });
    for (const i of tiroirs(pl)) if (ouvert[i] > 0) { const [, c, r, n] = i.split(':').map(Number), prof = Math.min(pl.D, /avant$/.test(pl.faces[i]) ? 35 : pl.D), haut = pl.rows.slice(0, r).reduce((p, q) => p + q, 0) + hauteurPlateau(pl.rows[r], n), t = ouvert[i] * prof * .82; battants.push({ i, c, r, n, p: 1, t, h: 0, a: 0, ty: haut, y0: haut - 3.7, x0: pl.cols.slice(0, c).reduce((p, q) => p + q, 0) + 1, l: pl.cols[c] - 2, av: t }); }
    const mg = Math.max(0, ...battants.map(b => (ox1 + (W - b.x0) * q0) / pl.D * b.av - b.x0 - (b.v ? b.l * Math.cos(b.a) : 0))), mb = Math.max(0, ...battants.map(b => (oy1 + (H - b.y0) * q0) / pl.D * b.av - b.y0 - (b.v || b.t || b.d ? 0 : b.e ? b.h * (1 - Math.cos(b.a)) : b.h * Math.cos(b.a)) + 1.5 - socle));
    const k = Math.min((w - 2 * pad) / (W + ox1 + mg), (h - 2 * pad) / (H + oy1 + socle + tete + mb || 1), max), foot = socle * k;
    const ox = ox1 * k, oy = oy1 * k, X = [0], Y = [0], R = n => Math.round(n * 10) / 10;
    pl.cols.forEach(c => X.push(X.at(-1) + c * k)); pl.rows.forEach(r => Y.push(Y.at(-1) - r * k));
    const P = (x, l, z) => { x = X[x]; l = Y[l]; return +z ? [x + ox + (W * k - x) * q0, l - oy - (H * k + l) * q0] : [x, l]; };
    const held = joints(pl), bad = badEdges(pl, lack), cs = cells(pl), flat = !pl.rows.length, has = { ...pl.faces }; for (const b of battants) if (!b.p) delete has[`f:${b.c}:${b.r}`];
    // plateau d'une porte coulissante : au ras du bas ; « sorti » : de combien il dépasse
    const bas = {}, sorti = {}; for (const i of portes(pl)) { const [, c, r] = i.split(':'), n = plateauBas(pl, c, r); if (!/\|coulissante/.test(pl.faces[i])) continue; bas[n] = 1; if (!/\|plateau/.test(has[n] || '')) has[n] = pl.faces[i].split('|')[0] + '|plateau'; }
    for (const b of battants) if (b.t) sorti[b.p ? b.i : plateauBas(pl, b.c, b.r)] = b.t;
    const ends = key => { const [t, a, b, z] = key.split(':'); return t === 'w' ? [P(+a, b, +z), P(+a + 1, b, +z)] : t === 'd' ? [P(a, b, 0), P(a, b, 1)] : [P(a, b, +z), P(a, +b + 1, +z)]; };
    // tube de 19 mm et boule de 25 mm
    const TW = Math.max(1.9 * k, 1.5 * edge), BW = TW / 1.9 * RB, sh = n => Math.round(n * 100) / 100;
    // KT : pixels par cm pour l'épaisseur des tubes et des boules
    const KT = TW / 1.9, poses = new Set(edges(pl).keys()), suite2 = (l, e) => l.map(p => sh(p[0] * e) + ' ' + sh(p[1] * e)).join('L');
    const line = key => { const [p, q] = ends(key), t = key[0], fond = key.endsWith(':1'), e = KT * (t === 'd' ? 1 - q0 / 2 : fond ? 1 - q0 : 1), fill = `url(#u-${bad.has(key) ? 'manque' : 'tube'})`, pk = pick ? ` data-e="${key}"` : '';
      if (t === 'd') { // vers le fond : deux bouts ronds. Celui de devant est derrière sa boule, celui du fond cache en partie la sienne
        const x = q[0] - p[0], y = q[1] - p[1], L = Math.hypot(x, y) || 1, f = .9 * Math.hypot(...FUITE) * e, w = e * 1.9, [, a, b] = key.split(':'), rond = held.has(`${a}:${b}:1`) ? `<path pointer-events="none" transform="translate(${R(q[0])} ${R(q[1])})rotate(${sh(Math.atan2(y, x) * 180 / Math.PI)})" d="M${sh(-f)} ${sh(-w / 2)}A${sh(w / 2)} ${sh(w / 2)} 0 0 1 ${sh(-f)} ${sh(w / 2)}" stroke="${INK}" stroke-opacity=".6" stroke-width="${sh(Math.max(.3, .1 * e))}"/>` : '';
        return `<rect${pk} x="${sh(f - w / 2)}" y="${sh(-w / 2)}" width="${sh(Math.max(w, L - 2 * f + w))}" height="${sh(w)}" rx="${sh(w / 2)}" fill="${fill}" transform="translate(${R(p[0])} ${R(p[1])})rotate(${sh(Math.atan2(y, x) * 180 / Math.PI)})"/>` + rond; }
      // dans le repère du tube, x le long de lui ; pour un montant, on tourne d'un quart de tour
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), v = t === 'v', loc = l => v ? l.map(([a, b]) => [-b, a]).reverse() : l, a = loc(bord(v ? 'h' : 'd')), z = loc(bord(v ? 'b' : 'g', 0)).map(([x, y]) => [x + L / e, y]).reverse();
      return `<path${pk} d="M${suite2(a, e)}L${suite2(z, e)}Z" fill="${fill}" transform="translate(${R(p[0])} ${R(p[1])})${v ? 'rotate(-90)' : ''}"/>`; };
    // le contact, dessiné sur la boule : l'ombre du tube sur elle, le trait sombre du joint, et le filet clair du chanfrein au bout du tube
    const contact = (sens, e) => { const devant = sens === 'd' || sens === 'h', T = (dx, f, o, w, c = .3) => `<path d="M${suite2(bord(sens, 1, c, dx), e)}" stroke="${f}" stroke-opacity="${o}" stroke-width="${sh(w)}"/>`;
      return (e > 1.7 ? T(-.14, INK, .1, .28 * e, .45) + T(-.07, INK, .16, .14 * e, .4) : '') + T(0, INK, .6, Math.max(.25, .075 * e)) + (e > 1.7 ? T(.085, '#fff', .55, .08 * e, devant ? .3 : .5) : ''); };
    const ball = (x, l, z) => { if (!held.has(`${x}:${l}:${z}`)) return ''; const p = P(x, l, z), e = KT * (z ? 1 - q0 : 1), r = RB * e, a = { d: poses.has(`w:${x}:${l}:${z}`), h: poses.has(`v:${x}:${l}:${z}`), b: poses.has(`v:${x}:${l - 1}:${z}`), g: poses.has(`w:${x - 1}:${l}:${z}`) }, n = ['d', 'h', 'b'].filter(q => a[q]).join('');
      // là où rien n'est vissé, on voit le trou fileté : devant, dessus et à droite
      return `<image${pick ? ` data-e="s:${x}:${l}:${z}"` : ''}${n ? ` clip-path="url(#u-boule-${n})"` : ''} href="boule-${z && poses.has(`d:${x}:${l}`) ? 'a' : 'f'}${a.h ? '' : 'h'}${a.d ? '' : 'd'}.webp" x="${sh(p[0] - r)}" y="${sh(p[1] - r)}" width="${sh(2 * r)}" height="${sh(2 * r)}"/>` + (n || a.g ? `<g pointer-events="none" transform="translate(${sh(p[0])} ${sh(p[1])})">${['g', 'b', 'h', 'd'].filter(q => a[q]).map(q => contact(q, e)).join('')}</g>` : ''); };
    const path = pts => 'M' + pts.map(p => R(p[0]) + ' ' + R(p[1])).join('L') + 'Z';
    // contour sans le côté 0-1 : là où une pièce sortie continue dans la case, il ne doit pas y avoir de trait
    const suite = p => 'M' + [p[1], p[2], p[3], p[0]].map(q => R(q[0]) + ' ' + R(q[1])).join('L'), prolonge = l => l[0][2] === 0 && l[1][2] === 0 ? l.map(q => q[2] === 0 ? [q[0], q[1], -.6] : q) : l;
    const inset = (p, d) => p.map((a, i) => { const go = b => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, u = go(p[(i + 1) % 4]), v = go(p[(i + 3) % 4]), n = d / Math.max(.2, Math.abs(u[0] * v[1] - u[1] * v[0])); return [a[0] + (u[0] + v[0]) * n, a[1] + (u[1] + v[1]) * n]; });
    const hexOf = key => (tint(...has[key].split('|')) || ['#ccc'])[0], tone = (d, shades, op) => shades.map(s => `<path d="${d}" fill="url(#u-${s})"${op < 1 ? ` opacity="${op}"` : ''}/>`).join('');
    // tôle vue du côté creux (parois intérieures) : elle est derrière les tubes, et on voit le pli
    const back = (pts, hex, shades, op, _, __, bare, cut) => { const ln = (i, c, a, wd) => `<path d="${path(inset(pts, i * TW))}" stroke="${c}" stroke-opacity="${a}" stroke-width="${sh(Math.max(.35, wd * TW))}" stroke-linejoin="miter"/>`, d = path(pts) + cut;
      return `<path d="${d}" fill="${hex}"/>` + tone(d, shades, op) + (k > .9 && !bare ? ln(.62, INK, .2, .1) + ln(.72, '#fff', .3, .08) : ''); };
    // tôle vue du côté lisse : posée devant les tubes, encoche autour des boules de devant ; ses coins cachent une partie des boules du fond
    const front = (pts, hex, shades, op, hid, [m, sx, sy], _, trous) => { const q = inset(pts, TW * m).map(p => [p[0] + sx * k, p[1] + sy * k]), N = BW * .96, cw = (q[1][0] - q[0][0]) * (q[2][1] - q[1][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[1][0]) > 0;
      const devant = (a, b) => (Math.abs(a[1] - b[1]) < .01 && b[0] > a[0]) || (Math.abs(a[0] - b[0]) < .01 && b[1] < a[1]);   // ce bord suit un tube qui passe devant la boule
      const go = (a, b, o) => { const N = BW * (devant(a, b) ? .4 : Math.abs(a[0] - b[0]) < .01 ? .86 : .96), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, ex = a[0] - o[0], ey = a[1] - o[1], h = ex * x + ey * y, s = Math.max(devant(a, b) ? -1e9 : 0, Math.min(l * .45, -h + Math.sqrt(Math.max(0, h * h - ex * ex - ey * ey + N * N)))); return [a[0] + x * s, a[1] + y * s]; }, turn = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = Math.min(l * .3, TW * .45); return [a[0] + (b[0] - a[0]) / l * s, a[1] + (b[1] - a[1]) / l * s]; };
      const e = q.map((a, i) => [hid.includes(i) ? turn(a, q[(i + 1) % 4]) : go(a, q[(i + 1) % 4], pts[i]), hid.includes((i + 1) % 4) ? turn(q[(i + 1) % 4], a) : go(q[(i + 1) % 4], a, pts[(i + 1) % 4])]), f = p => `${sh(p[0])} ${sh(p[1])}`, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const cut = q.map((a, i) => { const u = dir(a, q[(i + 1) % 4]), v = dir(a, q[(i + 3) % 4]); return !hid.includes(i) && u[0] * v[0] + u[1] * v[1] > .3 ? BW * .12 : 0; });
      const g = e.map(([a, b], i) => { const u = dir(a, b), m = devant(a, b) ? 0 : cut[i], n = devant(b, a) ? 0 : cut[(i + 1) % 4]; return [[a[0] + u[0] * m, a[1] + u[1] * m], [b[0] - u[0] * n, b[1] - u[1] * n]]; });
      const d = e.map(([a, b], i) => `${i ? '' : 'M' + f(a)}L${f(b)}${hid.includes((i + 1) % 4) ? `Q${f(q[(i + 1) % 4])}` : devant(q[(i + 1) % 4], a) || devant(q[(i + 1) % 4], q[(i + 2) % 4]) ? 'L' : `A${sh(N)} ${sh(N)} 0 0 ${cw ? 0 : 1}`} ${f(e[(i + 1) % 4][0])}`).join('') + 'Z' + trous;
      let o = k > .9 ? [[.3, .3], [.13, .5]].map(([wd, a]) => `<path d="${g.map(([p, z], i) => { const j = (i + 1) % 4; return `M${f(p)}L${f(z)}` + (hid.includes(j) ? `L${f(e[i][1])}Q${f(q[j])} ${f(e[j][0])}` : ''); }).join('')}" stroke="${INK}" stroke-opacity="${a}" stroke-width="${sh(TW * wd)}" stroke-linecap="butt"/>`).join('') : '';   // ombre de la tôle sur le tube
      o += `<path d="${d}" fill="${hex}"/>` + tone(d, shades, op);
      // le bord roulé : un filet clair vers la lumière (haut, gauche)
      if (k > .9) { const m = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; o += g.map(([a, b], i) => { const j = (i + 1) % 4; if (cut[j] && !hid.includes(j) && devant(q[j], q[(j + 1) % 4])) { const u = dir(b, a); b = [b[0] + u[0] * BW * .6, b[1] + u[1] * BW * .6]; } const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let x = -(b[1] - a[1]) / l, y = (b[0] - a[0]) / l; if ((m[0] - a[0]) * x + (m[1] - a[1]) * y < 0) { x = -x; y = -y; }
        const w = TW * .17, lit = x + y > 0; return !lit ? '' : `<path d="M${f([a[0] + x * w / 2, a[1] + y * w / 2])}L${f([b[0] + x * w / 2, b[1] + y * w / 2])}" stroke="#fff" stroke-opacity=".6" stroke-width="${sh(w)}" stroke-linecap="butt"/>`; }).join(''); }
      return o; };
    // panneau « plante » : les trous sont vraiment percés (on voit derrière), même en perspective.
    // La fin de la chaîne ferme l'attribut d et ajoute fill-rule
    const cercles = (key, q) => { const t = key[0], [, x, y] = key.split(':'), a = t === 'v' ? pl.D : pl.cols[x], b = t === 'h' ? pl.D : pl.rows[y]; return pots(a, b).filter((_, n) => t !== 'h' || !mesPots.some(q => q[0] === +x && q[1] === +y && q[2] === n)).map(([cx, cy]) => 'M' + Array.from({ length: 32 }, (_, i) => { const s = (cx + 10.2 * Math.cos(i * Math.PI / 16)) / a, v = 1 - (cy + 10.2 * Math.sin(i * Math.PI / 16)) / b; return [0, 1].map(c => sh((q[0][c] * (1 - s) + q[1][c] * s) * (1 - v) + (q[3][c] * (1 - s) + q[2][c] * s) * v)).join(' '); }).join('L') + 'Z').join(''); };
    const ronds = (key, q) => /\|plante$/.test(has[key] || '') ? cercles(key, q) + '" fill-rule="evenodd' : '';
    // paroi en verre : légère teinte verte, deux reflets, tranche plus foncée. Dessinée une seule fois, sinon la teinte s'accumule
    const verre = key => (has[key] || '').split('|')[0] === VERRE, vus = new Set(), glace = key => { if (vus.has(key)) return ''; vus.add(key); const q = inset(corners(key), TW * .55), at = (s, v) => [0, 1].map(c => (q[0][c] * (1 - s) + q[1][c] * s) * (1 - v) + (q[3][c] * (1 - s) + q[2][c] * s) * v), bande = (s, e, o) => `<path d="${path([at(s, 0), at(s + e, 0), at(s + e + .22, 1), at(s + .22, 1)])}" fill="#fff" fill-opacity="${o}"/>`;
      return `<path d="${path(q)}" fill="#a9cbc6" fill-opacity=".24"/>` + bande(.2, .13, .34) + bande(.38, .045, .3) + `<path d="${path(q)}" stroke="#4f7d77" stroke-opacity=".6" stroke-width="${sh(Math.max(.5, .28 * k))}"/>` + (/porte$/.test(has[key]) ? `<g transform="translate(${sh(q[3][0])} ${sh(q[3][1])})">${ferrure(q[2][0] - q[3][0], q[0][1] - q[3][1], k)}</g>` : ''); };
    const feutre = (key, shades, op) => { const [t, x, y] = key.split(':'), w = t === 'v' ? pl.D : pl.cols[x], h = pl.rows[y], q = inset(corners(key), TW * .5), d = path(q), at = (u, tt) => { const s = u / w, v = 1 - tt / h; return [0, 1].map(c => (q[0][c] * (1 - s) + q[1][c] * s) * (1 - v) + (q[3][c] * (1 - s) + q[2][c] * s) * v); };
      return `<path d="${d}" fill="${hexOf(key)}"/>` + tone(d, shades, op) + `<path d="${d}" stroke="${INK}" stroke-opacity=".45" stroke-width="${sh(Math.max(.4, .3 * k))}"/>` + rainures(w, h, has[key].split('|')[1], at, k); };
    const base = (key, shades, op = 1) => { if (!has[key] || verre(key)) return ''; const c = corners(key), d = path(c) + ronds(key, c); if (/\|tiroir/.test(has[key])) { const [, a, b] = key.split(':').map(Number), h = hautTiroir(pl, a, b), t = h < pl.rows[b] ? path([[X[a], Y[b + 1] + (h - 1.35) * k], [X[a + 1], Y[b + 1] + (h - 1.35) * k], [X[a + 1], Y[b + 1]], [X[a], Y[b + 1]]]) : d; return `<path d="${t}" fill="${hexOf(key)}"/><path d="${t}" fill="${INK}" fill-opacity=".5"/>`; } return `<path d="${d}" fill="${hexOf(key)}"/>` + tone(d, shades, op); };
    const corners = key => { const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), z = t === 'b' ? 1 : 0;
      if (t === 'b' && /\|bas$/.test(has[key] || '')) { const f = Math.min(1, 35 / pl.rows[y]), up = i => { const a = P(i, y, 1), b = P(i, y + 1, 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }; return [P(x, y, 1), P(x + 1, y, 1), up(x + 1), up(x)]; }
      return t === 'h' ? [P(x, y, 0), P(x + 1, y, 0), P(x + 1, y, 1), P(x, y, 1)] : t === 'v' ? [P(x, y, 0), P(x, y, 1), P(x, y + 1, 1), P(x, y + 1, 0)] : [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)]; };
    // projette un dessin en centimètres (a × b) sur une tôle vue en perspective
    const onto = (q, a, b) => { const m = [0, 1].map(c => (q[0][c] + q[1][c] + q[2][c] + q[3][c]) / 4), u = [0, 1].map(c => (q[1][c] - q[0][c] + q[2][c] - q[3][c]) / 2 / a), v = [0, 1].map(c => (q[3][c] - q[0][c] + q[2][c] - q[1][c]) / 2 / b);
      return `matrix(${[u[0], u[1], v[0], v[1], m[0] - u[0] * a / 2 - v[0] * b / 2, m[1] - u[1] * a / 2 - v[1] * b / 2].map(x => Math.round(x * 1e4) / 1e4).join(' ')})`; };
    // tôle perforée : petits trous serrés en quinconce, bord plein tout autour. Dessinés en centimètres puis
    // projetés avec la tôle : ils s'aplatissent sur les côtés et le dessus, comme de vrais trous
    const holes = (q, a, b, col) => { const st = Math.ceil(Math.max(1.95, 2.7 / k) * 50) / 50, h = st / 2, nx = Math.max(1, Math.floor((a - 5.6) / st)), ny = Math.max(1, Math.floor((b - 5.6) / h / 2) * 2), x0 = (a - nx * st) / 2, y0 = (b - ny * h) / 2; let d = '';
      for (let i = 0; i <= ny; i++) { const o = i % 2 ? h : 0; d += `M${sh(x0 + o)} ${sh(y0 + i * h)}h${sh((nx - (i % 2)) * st + st * .1)}`; }
      return `<path d="${d}" stroke="${C2(col) ? '#dedcd6' : '#8d8a82'}" stroke-width="${sh(st * .46)}" stroke-linecap="round" stroke-dasharray="0 ${sh(st)}" transform="${onto(q, a, b)}"/>`; };
    // panneau intérieur, d'après photo : trous de 4 mm tous les centimètres, le long des tubes, qui s'arrêtent avant les coins.
    // see : vu de l'intérieur, la lumière passe au travers sur les côtés
    const rim = (q, a, b, col, see) => { const at = (x, y) => { const s = x / a, t = y / b; return [0, 1].map(c => (q[0][c] * (1 - s) + q[1][c] * s) * (1 - t) + (q[3][c] * (1 - s) + q[2][c] * s) * t); };
      const u = [0, 1].map(c => (q[1][c] - q[0][c] + q[2][c] - q[3][c]) / 2 / a), v = [0, 1].map(c => (q[3][c] - q[0][c] + q[2][c] - q[1][c]) / 2 / b), area = Math.abs(u[0] * v[1] - u[1] * v[0]);
      // même écart au tube à l'écran sur toutes les faces, même très inclinées
      const mx = Math.min(a * .16, Math.max(1.6, 1.62 * k * Math.hypot(...v) / area)), my = Math.min(b * .16, Math.max(1.6, 1.62 * k * Math.hypot(...u) / area)), dark = /Noir|Anthracite|Bleu acier/.test(col);
      const row = (x0, y0, x1, y1) => { const p = at(x0, y0), e = at(x1, y1), l = Math.hypot(e[0] - p[0], e[1] - p[1]), cm = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(Math.min(cm, l / 1.9))), s = l / n - .002; return `<path d="M${sh(p[0])} ${sh(p[1])}L${sh(e[0])} ${sh(e[1])}" stroke-dasharray="0 ${s.toFixed(3)}"/>`; };
      return `<g stroke="${see ? '#fff' : dark ? '#dedcd6' : '#202123'}" stroke-opacity="${see ? .95 : k < 1.3 ? .4 : dark ? .5 : .66}" stroke-width="${sh(Math.max(.7, .36 * k))}" stroke-linecap="round">${row(mx + 1, my, a - mx - 1, my)}${row(mx + 1, b - my, a - mx - 1, b - my)}${row(mx, my + 1, mx, b - my - 1)}${row(a - mx, my + 1, a - mx, b - my - 1)}</g>`; };
    // quand les portes s'ouvrent, chaque serrure est dessinée à la fin, avec sa porte
    const at3 = (x, y, d) => { const X0 = x * k, l = -y * k, z = -d / pl.D; return [X0 + (ox + (W * k - X0) * q0) * z, l - (oy + (H * k + l) * q0) * z]; };
    // Tiroir, d'après photos : une caisse ouverte à parois fines, de la couleur de la façade, fond noir. Les glissières sont cachées dans
    // la caisse, en haut des parois : on n'en voit qu'une bande claire, dedans.
    // (x0, y0) : coin bas gauche de la façade ; l × h : sa taille ; d : de combien elle est sortie
    const plan3 = (l, f, ombre, trait = '', o = .42) => { const p = l.map(q => at3(...q)), d = path(p); return `<path d="${d}" fill="${f}" stroke="${f}" stroke-width="${sh(Math.max(.3, .1 * k))}"/>` + (ombre > 0 ? `<path d="${d}" fill="${INK}" fill-opacity="${ombre}"/>` : ombre ? tone(d, [ombre], 1) : '') + (trait ? `<path d="${[...trait].map(i => 'M' + [p[+i], p[(+i + 1) % 4]].map(q => sh(q[0]) + ' ' + sh(q[1])).join('L')).join('')}" stroke="${INK}" stroke-opacity="${o}" stroke-width="${sh(Math.max(.4, .15 * k))}"/>` : ''); };
    // la façade : la tôle, puis en haut un rebord incliné à deux gorges, qui finit en lèvre d'alu : la poignée. Elle avance de 1,3 cm
    const devantTiroir = (x0, y0, l, h, d, hex) => { const y1 = y0 + h, x1 = x0 + l, a = 1.3, e = Math.max(1, 1.8 / k), yl = y1 - 2, bord = at3(x0 + .1, y1, d)[0], H = (u, v, z, f, o = 1) => { const p = path([[x0 + u, y1 - v[0], z[0]], [x1 - u, y1 - v[0], z[0]], [x1 - u, y1 - v[1], z[1]], [x0 + u, y1 - v[1], z[1]]].map(q => at3(...q)).map(q => [Math.max(q[0], bord), q[1]])); return `<path d="${p}" fill="${f}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`; }, G = t => [t * 2, d + t * a];
      const gorge = t => { const [v, z] = G(t), w = Math.max(.16, .45 / k); return H(.3, [v, v + w], [z, z], INK, .42) + H(.3, [v + w, v + 2 * w], [z, z], '#fff', .4); };
      return plan3([[x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d]], hex, 'face', '0123')
        // ombre de la lèvre sur la tôle
        + H(.2, [2, 2 + e + 1.9], [d, d], INK, .07) + H(.2, [2, 2 + e + 1.2], [d, d], INK, .1) + H(.2, [2, 2 + e + .55], [d, d], INK, .16)
        // le bout droit, puis le rebord, plus clair que la façade, ombré sous le tube quand le tiroir est fermé
        + plan3([[x1 - .3, y1, d], [x1 - .3, yl - e, d + a], [x1 - .3, yl - e, d + a - .35], [x1 - .3, yl, d]], '#7b8083')
        + H(.3, [0, 2], [d, d + a], hex) + H(.3, [0, 2], [d, d + a], '#fff', .1) + (d < 1 ? H(.3, [0, .9], [d, d + a * .45], INK, .16) : '') + (k > .9 ? gorge(.34) + gorge(.62) : '')
        // la lèvre : alu brossé, arête claire en haut, sombre en bas
        + H(.3, [2, 2 + e], [d + a, d + a], '#b3b8bb') + H(.3, [2, 2 + e * .3], [d + a, d + a], '#fbfcfc') + H(.3, [2 + e * .3, 2 + e * .5], [d + a, d + a], '#d6dadc') + H(.3, [2 + e * .8, 2 + e], [d + a, d + a], '#5d6366'); };
    // la caisse, entre les profondeurs z0 (vers le fond) et z1 ; « arriere » : avec son dos ; f : avancée de la façade
    const caisse = (x0, y0, l, h, z0, z1, hex, arriere, f) => { const xa = x0 + .6, xb = x0 + l - .6, e = .9, yh = y0 + h - .3, yf = y0 + 1, borne = z => Math.max(z0, Math.min(z1, z)), g0 = borne(f - 47), g1 = borne(f - 11), xi = xa + e, gr = arriere ? g0 : g0 - .8;
      const bande = (a, b, c) => plan3([[xi, yh - a, g1], [xi, yh - a, gr], [xi, yh - b, gr], [xi, yh - b, g1]], c), point = z => { if (k < 1.3 || z < z0 + .5 || z > z1 - .5) return ''; const [x, y] = at3(xb - .1, yh - .55, z); return `<ellipse cx="${sh(x)}" cy="${sh(y)}" rx="${sh(.3 * k)}" ry="${sh(.2 * k)}" fill="#eef0ee" stroke="#4a4e51" stroke-width="${sh(.07 * k)}"/>`; };
      return plan3([[xi, yf, z1], [xb - e, yf, z1], [xb - e, yf, z0], [xi, yf, z0]], '#20242a')
        + (k > 1.1 ? plan3([[xi + (l - 4) * .42, yf, z1], [xi + (l - 4) * .62, yf, z1], [xi + (l - 4) * .62, yf, z0], [xi + (l - 4) * .42, yf, z0]], '#2b3038') : '')
        + (arriere ? plan3([[xi, yf, z0 + e], [xb - e, yf, z0 + e], [xb - e, yh, z0 + e], [xi, yh, z0 + e]], hex, 'fond', '03') + plan3([[xa, yh, z0 + e], [xb, yh, z0 + e], [xb, yh, z0], [xa, yh, z0]], hex, 'haut', '02') : '')
        + plan3([[xi, yf, z1], [xi, yf, z0], [xi, yh, z0], [xi, yh, z1]], hex, .17, '0')
        // glissière, dans le haut de la paroi
        + bande(.35, 3, INK) + bande(.5, 2.85, '#b5b7aa') + bande(.5, 1.05, '#d9dacf') + bande(2.45, 2.85, '#8a8c81')
        + plan3([[xa, yh, z1], [xi, yh, z1], [xi, yh, z0], [xa, yh, z0]], hex, 'haut', '13')
        // côté droit, vu dehors : une tôle lisse, avec un pli en haut et deux vis
        + plan3([[xb, y0 + .3, z1], [xb, y0 + .3, z0], [xb, yh, z0], [xb, yh, z1]], hex, .15, '02') + plan3([[xb, yh - 1.05, z1], [xb, yh - 1.05, z0], [xb, yh, z0], [xb, yh, z1]], hex, .06, '0', .3) + point(f - 20) + point(f - 24)
        + plan3([[xb - e, yh, z1], [xb, yh, z1], [xb, yh, z0], [xb - e, yh, z0]], hex, 'haut', '13'); };
    // ce qui reste dans la case : la glissière fixée à la paroi de gauche, puis l'arrière de la caisse
    const tires = {}; for (const b of battants) if (b.d) tires[`${b.c}:${b.r}:${b.n}`] = b.dt;
    const rangs = c => RANGS[pl.cols[c]] || [[1, pl.cols[c] - 2]], devants = (c, r) => rangs(c).map(([de, l], n) => tires[`${c}:${r}:${n}`] ? '' : jeu(X[c] / k + de, -Y[r] / k + pl.rows[r], l, tint(pl.faces[`f:${c}:${r}`].split('|')[0])[0]) + devantTiroir(X[c] / k + de, -Y[r] / k + pl.rows[r] - hautTiroir(pl, c, r) + 1.35, l, hautTiroir(pl, c, r) - 2.7, 0, tint(pl.faces[`f:${c}:${r}`].split('|')[0])[0])).join('');
    // le jeu au-dessus de la façade est sombre, même quand le tiroir d'à côté est ouvert
    const jeu = (x, y, l, hex) => [[hex, 1], [INK, .5]].map(([f, o]) => `<path d="${path([[x, y - 3, 0], [x + l, y - 3, 0], [x + l, y - .9, 0], [x, y - .9, 0]].map(q => at3(...q)))}" fill="${f}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`).join('');
    // la surface à toucher : toute la case, ou la moitié du tiroir
    const devant = i => { const [, c, r, n = 0] = i.split(':').map(Number); if (!estTiroir(pl, c, r)) return path(corners(`f:${c}:${r}`)); const [de, l] = rangs(c)[n], x = X[c] / k + de, h = hautTiroir(pl, c, r), y = -Y[r] / k + pl.rows[r] - h; return path([[x, y, 0], [x + l, y, 0], [x + l, y + h, 0], [x, y + h, 0]].map(q => at3(...q))); };
    const tiroirDedans = (c, r) => { if (!estTiroir(pl, c, r)) return ''; const f = facesOf(c, r), ts = rangs(c).map((_, n) => tires[`${c}:${r}:${n}`] || 0), clos = i => has[i] && !verre(i), h = hautTiroir(pl, c, r), libre = pl.rows[r] - h, x = X[c] / k, y = -Y[r] / k + libre + 1.35, l = pl.cols[c];
      // sous un tiroir suspendu, son ombre s'adoucit vers le bas, sur le fond et sur la paroi de gauche
      const ombre = libre ? [.2, .32, .44, .56, .68, .8, .9, 1].map(v => { const b = y - 1 - (libre - 1.3) * v, o = (...p) => `<path d="${path(p.map(e => at3(...e)))}" fill="${INK}" fill-opacity=".03"/>`; return (clos(f.fond) ? o([x + .6, y, -49], [x + l - .6, y, -49], [x + l - .6, b, -49], [x + .6, b, -49]) : '') + (clos(f.gauche) ? o([x + .9, y, 0], [x + .9, y, -49], [x + .9, b, -49], [x + .9, b, 0]) : ''); }).join('') : '';
      if (!ts.some(Boolean) && clos(f.haut) && clos(f.droite)) return ombre;
      const hex = tint(pl.faces[f.facade].split('|')[0])[0]; return ombre + rangs(c).map(([de, l], n) => caisse(x + de, y, l, h - 2.7, ts[n] - 48, Math.min(0, ts[n] - 1), hex, 1, ts[n])).join(''); };
    const serrures = {}, face = (key, shades, op = 1, fold) => { if (key[0] === 'f') { const [, c, r] = key.split(':').map(Number); if (estTiroir(pl, c, r)) return devants(c, r); } if (!has[key]) return ''; if (verre(key)) return glace(key); if (SOFT[has[key].split('|')[0]]) return feutre(key, shades, op); const [t, x, y] = key.split(':').map((v, i) => i ? +v : v), [col, v] = has[key].split('|');
      const pts = corners(key);
      const top = fold || t !== 'h' ? pts : pts.map(p => [p[0], p[1] - .32 * k]);   // les trous suivent la tôle surélevée
      const q = (fold ? back : front)(pts, hexOf(key), shades, op, t === 'h' ? [2, 3] : t === 'v' ? [1, 2] : [], t === 'h' ? [.19, 0, -.32] : t === 'v' ? [.27, .14, 0] : [.25, 0, 0], /^int/.test(v || ''), ronds(key, top))   // surélevée de 3 mm vers l'extérieur
        + (v === 'plante' ? `<path d="${cercles(key, top)}" stroke="${INK}" stroke-opacity=".5" stroke-width="${sh(Math.max(.5, .3 * k))}"/>` : /trou/.test(v || '') ? holes(top, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col)
          : /^int/.test(v || '') ? rim(top, t === 'v' ? pl.D : pl.cols[x], t === 'h' ? pl.D : pl.rows[y], col, fold && t === 'v') : '');
      if (t !== 'f' || !/porte|coulissante/.test(v || '')) return q;
      const m = P(x, y + 1, 0), n = P(x + 1, y + 1, 0), S = Math.max(4.8 * k, 4.2), cx = (m[0] + n[0]) / 2, cy = v === 'porte escamotable' ? P(x, y, 0)[1] - Math.min(6.2 * k, 22) : m[1] + Math.min(6.2 * k, 22);
      const serrure = `<ellipse cx="${R(cx + S * .06)}" cy="${R(cy + S * .16)}" rx="${R(S * .5)}" ry="${R(S * .5)}" fill="${INK}" fill-opacity=".25"/><image href="chrome-poignee.webp" x="${R(cx - S / 2)}" y="${R(cy - S / 2)}" width="${R(S)}" height="${R(S)}"/>`; if (clic) serrures[key] = serrure; return clic ? q : q + serrure; };
    // pots d'un panneau, du plus loin au plus proche ; la plante tient dans la hauteur de la case
    const potDessin = (c, y, partie) => mesPots.filter(q => q[0] === c && q[1] === y).map(q => [...q, pots(pl.cols[c], pl.D)[q[2]]]).sort((a, b) => a[4][1] - b[4][1]).map(([, , n, col, [cx, cy]]) => { const libre = cs.some(q => q[0] === c && q[1] === y) ? pl.rows[y] - 6.5 : 22, rond = (r, h) => { const l = Y[y] - (h + .32) * k, Q = (u, v) => { const z = 1 - v / pl.D, x = X[c] + u * k; return [x + (ox + (W * k - x) * q0) * z, l - (oy + (H * k + l) * q0) * z]; }, m = Q(cx, cy);
      // le pot reste droit : la perspective du meuble le ferait paraître penché. Son trou n'est donc pas percé, il le couvre
      return Array.from({ length: 44 }, (_, i) => { const a = i / 44 * 2 * Math.PI, e = r * Math.cos(a), f = r * Math.sin(a); return [Q(cx + e, cy)[0] + (Q(cx, cy + f)[0] - m[0]) * .12, Q(cx, cy + f)[1]]; }); }, z = 1 - cy / pl.D, sp = k * (1 - q0 * z), pied = rond(0, 3)[0];
      return dessinPot(rond, col, partie, sp) + (partie === 'haut' ? plante(pied[0], pied[1], sp, libre < 13 ? 2 : (c + y + n + (n > 2)) % 3, Math.min(1, libre / (libre < 13 ? 13 : 22))) : ''); }).join('');
    // plateau coulissant, d'après photo : tôle à plat avec un retour plié devant, entre deux glissières chromées vissées dans les parois
    const plateau = (c, r) => places(pl.rows[r] || 0).reverse().map(n => { const key = `p:${c}:${r}:${n}`; if (!has[key]) return '';
      const x0 = X[c] + 1 * k, x1 = X[c + 1] - 1 * k, y = Y[r] - (bas[key] ? 4.6 : hauteurPlateau(pl.rows[r], n)) * k, g = 1.3 * k, lip = 3.2 * k, hex = hexOf(key), fd = /avant$/.test(has[key]) ? Math.min(.97, .03 + 34 / pl.D) : .97;
      const Q = (x, l, z) => { const b = [x + ox + (W * k - x) * q0, l - oy - (H * k + l) * q0]; return [x + (b[0] - x) * z, l + (b[1] - l) * z]; };
      const top = [Q(x0 + g, y, .03), Q(x1 - g, y, .03), Q(x1 - g, y, fd), Q(x0 + g, y, fd)], av = [Q(x0 + g, y, .03), Q(x1 - g, y, .03), Q(x1 - g, y + lip, .03), Q(x0 + g, y + lip, .03)], fin = sh(Math.max(.35, .16 * k));
      // glissière, d'après photo : un rail en acier zingué vissé à la paroi, un second, rainuré, qui sort de moitié entre deux cages à billes
      // noires, et au fond le boîtier qui rappelle le plateau (vérin bleu entre deux ressorts). s : -1 à gauche, 1 à droite ; m : sortie du second
      const glissiere = (s, xm, y, zf, m) => { const xa = xm - s * .25 * k, xb = xm - s * .75 * k, h0 = .5 * k, F = (x, a, b, z0, z1) => [Q(x, y - a * k, z0), Q(x, y - a * k, z1), Q(x, y - b * k, z1), Q(x, y - b * k, z0)], pan = (q, c) => `<path d="${path(q)}" fill="${c}"/>`, filet = (x, a, z0, z1, c, w) => { const p = Q(x, y - a * k, z0), q = Q(x, y - a * k, z1); return `<path d="M${sh(p[0])} ${sh(p[1])}L${sh(q[0])} ${sh(q[1])}" stroke="${c}" stroke-width="${sh(Math.max(.3, w * k))}"/>`; }, z2 = Math.max(.06, zf - m), zb = zf - 6.5 / pl.D, det = k > 1.1;
        return `<path d="${path(F(xa, .5, -3.4, 0, zf))}" fill="#c3c5bf" stroke="#3f4447" stroke-width="${fin}"/>` + pan(F(xa, 0, -1, 0, zf), '#dcded8') + pan([Q(xa, y - h0, 0), Q(xa, y - h0, zf), Q(xb, y - h0, zf), Q(xb, y - h0, 0)], '#eceeea') + filet(xb, -3.3, 0, zf, '#8b8e89', .3)
          + pan(F(xa, .3, -3.2, zb, zf), '#1b1c1e') + (det ? filet(xa, -1.45, zb + 1.2 / pl.D, zf - .8 / pl.D, '#2d4fae', .75) + [-.35, -2.55].map(a => filet(xa, a, zb + 1.2 / pl.D, zf - .8 / pl.D, '#8d8a7a', .35)).join('') : '')
          + `<path d="${path(F(xb, .15, -3.05, 0, z2))}" fill="#b4b7b2" stroke="#3f4447" stroke-width="${fin}"/>` + pan(F(xb, -.45, -1.05, 0, z2), '#dfe1dc') + pan(F(xb, -1.9, -2.5, 0, z2), '#d3d5d0') + filet(xb, .05, 0, z2, '#17181a', .34) + filet(xb, -2.95, 0, z2, '#17181a', .34)
          + (det ? [.1, .8].map(e => { const p = Q(xb, y + 1.48 * k, z2 * e); return `<ellipse cx="${sh(p[0])}" cy="${sh(p[1])}" rx="${sh(.26 * k)}" ry="${sh(.4 * k)}" fill="${e < .5 ? '#f3f4f1' : '#26282a'}" stroke="#33373a" stroke-width="${fin}"/>`; }).join('') : ''); };
      // porte coulissante ouverte : il ne reste dans la case que l'arrière du plateau et les rails
      if (sorti[key] && !/tablette$/.test(has[key])) { const zf = Math.max(.02, fd - sorti[key] / pl.D), T = [Q(x0 + g, y, 0), Q(x1 - g, y, 0), Q(x1 - g, y, zf), Q(x0 + g, y, zf)];
        // les rails d'abord (fixes, vissés à la paroi), puis ce qui reste du plateau dans la case
        return glissiere(-1, x0, y, fd - 1.3 / pl.D, sorti[key] / 2 / pl.D) + glissiere(1, x1, y, fd - 1.3 / pl.D, sorti[key] / 2 / pl.D) + `<path d="${path(T)}" fill="${hex}"/>` + tone(path(T), ['bas'], 1) + `<path d="${suite(T)}" stroke="${INK}" stroke-opacity=".28" stroke-width="${fin}"/>`; }
      // tablette intermédiaire : simple tôle fine, ou verre posé sur quatre petits supports arrondis vissés aux parois
      if (/tablette$/.test(has[key])) { const h = pl.rows[r], l = Y[r] - (h < 25 || n === 1 ? h / 2 + .8 : n ? 6 : h - 6) * k, vt = verre(key), a = x0 - .1 * k, b = x1 + .1 * k, e = (vt ? .7 : 1.6) * k, S = [Q(a, l, .04), Q(b, l, .04), Q(b, l, .97), Q(a, l, .97)], A = [S[0], S[1], Q(b, l + e, .04), Q(a, l + e, .04)];
        if (!vt) return `<path d="${path(S)}" fill="${hex}"/>` + tone(path(S), ['bas'], 1) + `<path d="${path(S)}" stroke="${INK}" stroke-opacity=".28" stroke-width="${fin}"/><path d="${path(A)}" fill="${hex}"/>` + tone(path(A), ['cote'], .55) + `<path d="${path(A)}" stroke="${INK}" stroke-opacity=".5" stroke-width="${fin}"/><path d="M${sh(A[0][0])} ${sh(A[0][1] + .15 * k)}H${sh(A[1][0])}" stroke="#fff" stroke-opacity=".5" stroke-width="${sh(.18 * k)}"/>`;
        const pt = (s, z) => { const q = Q(a + (b - a) * s, l, .04 + .93 * z); return q; }, reflet = (s, w, o) => `<path d="${path([pt(s, 0), pt(s + w, 0), pt(s + w + .14, 1), pt(s + .14, 1)])}" fill="#fff" fill-opacity="${o}"/>`;
        const appui = (s, z) => { const x = s ? b : a, p0 = Q(x, l + e, z), rr = 1.25 * k, d = s ? -1 : 1; return `<path d="M${sh(p0[0])} ${sh(p0[1])}h${sh(d * rr)}a${sh(rr)} ${sh(rr)} 0 0 ${s ? 0 : 1} ${sh(-d * rr)} ${sh(rr)}Z" fill="#8b9094" stroke="#33373a" stroke-width="${fin}"/>`; };
        return appui(0, .8) + appui(1, .8) + appui(0, .17) + appui(1, .17) + `<path d="${path(S)}" fill="#a9cbc6" fill-opacity=".42"/>` + reflet(.18, .12, .4) + reflet(.35, .04, .35) + `<path d="${path(S)}" stroke="#4f7d77" stroke-opacity=".6" stroke-width="${fin}"/>` + `<path d="${path(A)}" fill="#6fa39b" fill-opacity=".9" stroke="#3f6b65" stroke-width="${fin}"/>`; }
      const rail = (a, b) => { const q = [Q(a, y - .5 * k, .03), Q(b, y - .5 * k, .03), Q(b, y + lip + .5 * k, .03), Q(a, y + lip + .5 * k, .03)], m = (q[0][0] + q[1][0]) / 2;
        return `<path d="${path(q)}" fill="#b9bdbf" stroke="#33373a" stroke-width="${fin}"/>` + (k > 1.4 ? `<path d="M${sh(m)} ${sh(q[0][1] + .9 * k)}V${sh(q[2][1] - .9 * k)}" stroke="#33373a" stroke-opacity=".75" stroke-width="${sh(.36 * k)}"/><path d="M${sh(q[0][0] + .22 * k)} ${sh(q[0][1] + .3 * k)}V${sh(q[2][1] - .3 * k)}" stroke="#fff" stroke-opacity=".8" stroke-width="${sh(.18 * k)}"/>` : ''); };
      const cote = [Q(x0, y - .5 * k, .03), Q(x0, y - .5 * k, fd), Q(x0 + g, y, fd), Q(x0 + g, y, .03)], ombre = [av[3], av[2], Q(x1 - g, y + lip + 2.2 * k, .03), Q(x0 + g, y + lip + 2.2 * k, .03)];
      return (has[`b:${c}:${r}`] ? `<path d="${path(ombre)}" fill="${INK}" fill-opacity=".1"/>` : '') + `<path d="${path(cote)}" fill="#9da1a3" stroke="#33373a" stroke-opacity=".6" stroke-width="${fin}"/>`
        + `<path d="${path(top)}" fill="${hex}"/>` + tone(path(top), ['bas'], 1) + `<path d="${path(top)}" stroke="${INK}" stroke-opacity=".28" stroke-width="${fin}"/>`
        + `<path d="${path(av)}" fill="${hex}"/>` + tone(path(av), ['cote'], .55) + `<path d="${path(av)}" stroke="${INK}" stroke-opacity=".5" stroke-width="${fin}"/><path d="M${sh(av[0][0])} ${sh(av[0][1] + .2 * k)}H${sh(av[1][0])}" stroke="#fff" stroke-opacity=".7" stroke-width="${sh(.22 * k)}"/>`
        + rail(x0, x0 + g) + rail(x1 - g, x1); }).join('');
    // tringle, à mi-profondeur, au bout de deux pattes qui descendent de la plaque
    const barres = new Set(tringles(pl).map(q => q.join(':'))), tringle = (c, r) => { if (!barres.has(`${c}:${r}`)) return '';
      const Q = (x, l) => { const b = [x + ox + (W * k - x) * q0, l - oy - (H * k + l) * q0]; return [(x + b[0]) / 2, (l + b[1]) / 2]; }, y = Y[r + 1], a = X[c] + 1 * k, b = X[c + 1] - 1 * k, g = TW * (1 - q0 / 2), p = Q(a, y + 9 * k), q = Q(b, y + 9 * k), i = .9 * k; p[1] = q[1] = Math.max(p[1], y + 5 * k);   // vue de dessus : la tringle reste visible sous le tube de devant
      const trait = (dy, w, col, o = 1) => `<path d="M${sh(p[0])} ${sh(p[1] + dy)}H${sh(q[0])}" stroke="${col}" stroke-opacity="${o}" stroke-width="${sh(w)}"/>`, patte = x => { const h = Q(x, y); return `<path d="M${sh(h[0])} ${sh(h[1])}V${sh(p[1] + g * .5)}" stroke="#3f4447" stroke-width="${sh(1.7 * k)}"/><path d="M${sh(h[0])} ${sh(h[1])}V${sh(p[1] + g * .5)}" stroke="#b4b9bb" stroke-width="${sh(1.15 * k)}"/>`; };
      return patte(a + i) + patte(b - i) + (has[`b:${c}:${r}`] ? trait(g * 1.5, g * .9, INK, .09) : '') + trait(0, g, '#33373a') + trait(-g * .06, g * .72, '#9ea4a7') + trait(-g * .16, g * .26, '#fff', .92) + trait(g * .26, g * .16, '#5d6366'); };
    // bras des portes abattantes ouvertes. c0 : -1 à gauche, 1 à droite ; « corps » : ce qui est dans la case ; « patte » : ce qui est sur la porte
    const abat = {}; for (const b of battants) if (!b.p && !b.v && !b.t && !b.e && !b.d) abat[`${b.c}:${b.r}`] = b;
    const bras = (b, c0, partie) => { const { P: axe, F, B, patte } = brasPose(b.a), g0 = c0 < 0, xf = b.x0 + b.l, /* fond, face vue, liens, amortisseur, patte */ xm = g0 ? b.x0 : xf - 1.4, xp = g0 ? b.x0 + 1.3 : xf - .3, xl = g0 ? xp : xf - 1.3, xa = xp + (g0 ? .3 : -.1), xq = g0 ? b.x0 + 1.7 : xf - .7, Z = (x, [d, y]) => { const X0 = x * k, l = -(b.y0 + y) * k, z = -(d + .4) / pl.D; return [X0 + (ox + (W * k - X0) * q0) * z, l - (oy + (H * k + l) * q0) * z]; };
      const n = sh, tr = (l, x = xp) => 'M' + l.map(q => Z(x, q).map(n).join(' ')).join('L'), ep = v => n(Math.max(.28, v * k)), noir = '#3f4447', arc = (cx, cy, ry, a0, a1, m) => Array.from({ length: m + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / m; return [cx + ry * Math.cos(t), cy + ry * Math.sin(t)]; });
      const barre = (p, q, w, x) => `<path d="${tr([p, q], x)}" stroke="${noir}" stroke-width="${ep(w + .3)}" stroke-linecap="round"/><path d="${tr([p, q], x)}" stroke="#d3d7d9" stroke-width="${ep(w)}" stroke-linecap="round"/>`;
      const vis = (p, x, v = .42) => { const q = Z(x, p); return `<circle cx="${n(q[0])}" cy="${n(q[1])}" r="${ep(v)}" fill="#fff" stroke="${noir}" stroke-width="${ep(.16)}"/>` + (k > 2 ? `<circle cx="${n(q[0])}" cy="${n(q[1])}" r="${n(v * .4 * k)}" fill="#33373a"/>` : ''); };
      const coupe = axe[0] > -1.2 ? [-1.2, B[1] + (axe[1] - B[1]) * (-1.2 - B[0]) / (axe[0] - B[0])] : axe;   // la bielle sort par l'avant du corps
      if (partie === 'corps') { const PI = Math.PI, y = 1.5, tour = [[-1.2, y + .4], [-1.6, y], ...arc(-13.4, y + 2.75, 2.75, 1.5 * PI, .5 * PI, 14), [-1.6, y + 5.5], [-1.2, y + 5.1]], bague = arc(-13.4, y + 2.75, 1.65, 0, 2 * PI, 18), jour = [[-2.9, y + 1.15], ...arc(-13.4, y + 2.75, 3.4, -.49, .49, 6), [-2.9, y + 4.35]], haut = tour.slice(-9, -1), devant = (d, y0, y1, x, coul) => `<path d="M${[Z(xm, [d, y0]), Z(x, [d, y0]), Z(x, [d, y1]), Z(xm, [d, y1])].map(q => q.map(n).join(' ')).join('L')}Z" fill="${coul}" stroke="${noir}" stroke-width="${ep(.1)}"/>`, am = [[-1, y + 3.5], [-1, y + 6], [-1.3, y + 6.2], [-6.5, y + 6.2], [-6.8, y + 6], [-6.8, y + 3.7], [-6.5, y + 3.5]];
        // ressort : les spires s'écartent quand il s'étire, leur nombre ne change pas
        const ressort = (p, q) => { const e = Z(xl, p), g = Z(xl, q), pas = Math.hypot(e[0] - g[0], e[1] - g[1]) / 9; return `<path d="${tr([p, q], xl)}" stroke="#4a4e51" stroke-width="${ep(.85)}"/><path d="${tr([p, q], xl)}" stroke="#eef1f2" stroke-width="${ep(.75)}" stroke-dasharray="${n(pas * .5)} ${n(pas * .5)}"/>`; }, m = [F[0] + (B[0] - F[0]) * .5, F[1] + (B[1] - F[1]) * .5];
        return `<path d="${tr(tour.map(q => [q[0] - .5, q[1] - .6]), xm)}Z" fill="${INK}" fill-opacity=".2"/>` + ressort(BRAS.ressorts[0], B) + ressort(BRAS.ressorts[1], m) + barre(F, B, .8, xl) + barre(B, coupe, .8, xl)
          // épaisseur du corps, vue de dessus, puis la platine chromée percée de sa bague et de sa fenêtre
          + `<path d="M${[...haut.map(q => Z(xm, q)), ...[...haut].reverse().map(q => Z(xp, q))].map(q => q.map(n).join(' ')).join('L')}Z" fill="#6d7376"/>${devant(-1.2, y + .2, y + 5.1, xp, '#a4aaad')}<path d="${tr(tour)}Z${tr(bague)}Z${tr(jour)}Z" fill="url(#u-bras)" fill-rule="evenodd" stroke="${noir}" stroke-width="${ep(.16)}" stroke-linejoin="round"/><path d="${tr(bague)}Z" stroke="#202123" stroke-width="${ep(.42)}"/>`
          + vis(B, xl, .36) + vis(F, xp) + vis([-2.1, y + .75], xp)
          // amortisseur noir
          + `<path d="M${[Z(xm, am[2]), Z(xm, am[3]), Z(xa, am[3]), Z(xa, am[2])].map(q => q.map(n).join(' ')).join('L')}Z" fill="#54585b"/>${devant(-1, y + 3.5, y + 6.1, xa, '#393c3f')}<path d="${tr(am, xa)}Z" fill="#26282a" stroke="#0f1011" stroke-width="${ep(.1)}"/><path d="${tr([[-3, y + 5.3], [-5, y + 5.3]], xa)}" stroke="#7b8083" stroke-width="${ep(.28)}"/>`; }
      // la patte : une joue au fond, le vide entre les deux, une joue devant ; la biellette passe entre elles
      const xr = xq - 1.05, joue = (x, o) => `<path d="${tr(patte, x)}Z" fill="url(#u-bras)" stroke="${noir}" stroke-width="${ep(.12)}" stroke-linejoin="round"/><path d="${tr(patte, x)}Z" fill="${INK}" fill-opacity="${o}"/><path d="${tr(patte.slice(1, -1), x)}" stroke="#fff" stroke-width="${ep(.13)}" stroke-linejoin="round"/>`;
      return joue(xr, .45) + `<path d="M${[...patte.slice(1, -1).map(q => Z(xr, [q[0], q[1] - .1])), ...patte.slice(1, -1).reverse().map(q => Z(xq, [q[0], q[1] - .1]))].map(q => q.map(n).join(' ')).join('L')}Z" fill="#26292b"/>`
        + (axe[0] > -1.2 ? barre(coupe, axe, .5, xq - .85) + barre(coupe, axe, .5, xq - .3) : '') + joue(xq, .22) + vis(axe, xq, .28); };
    let s = '';
    const at = new Set(cs.map(q => q.join(':'))), is = (c, r) => at.has(`${c}:${r}`);
    for (const [c, r] of cs) {
      const f = facesOf(c, r), e = new Set(edgesOf(pl, c, r).map(x => x[0])), L = (...a) => a.filter(x => e.has(x)).map(line).join('');
      if (flat) { s += base(f.bas, ['haut']) + [...e].filter(x => x[0] === 'w').map(line).join('') + ball(c, 0, 1) + ball(c + 1, 0, 1) + [...e].filter(x => x[0] === 'd').map(line).join('') + face(f.bas, ['haut']) + ball(c, 0, 0) + ball(c + 1, 0, 0); continue; }
      const op = has[f.haut] ? 1 : .55, d = c + 1, u = r + 1;   // sans dessus, l'intérieur est plus clair
      const B = (...a) => a.map(q => ball(...q)).join('');
      const out = is(c - 1, r), H1 = ['haut'], C1 = ['cote'], F1 = ['face'];
      // l'intérieur : parois, tubes et boules du fond, tubes qui viennent vers nous, puis la tablette
      s += (is(c, r - 1) ? '' : potDessin(c, r, 'bas')) + face(f.fond, ['fond'], op, 1) + (out ? base(f.gauche, ['gauche'], op) : face(f.gauche, ['gauche'], op, 1)) + base(f.bas, ['bas'], op)
        + L(`w:${c}:${u}:1`, `v:${c}:${r}:1`, `v:${d}:${r}:1`, `w:${c}:${r}:1`) + B([c, u, 1], [d, u, 1], [c, r, 1], [d, r, 1]) + L(`d:${c}:${r}`, `d:${d}:${r}`) + (out ? L(`d:${c}:${u}`) + face(f.gauche, ['gauche'], op) : '') + (out && is(c - 1, r - 1) && is(c, r - 1) && !has[f.bas] && ![0, 1, 2].some(n => has[`p:${c}:${r - 1}:${n}`]) ? face(`v:${c}:${r - 1}`, ['gauche'], op) : '') + face(f.bas, ['bas'], op) + (abat[`${c}:${r}`] ? bras(abat[`${c}:${r}`], 1, 'corps') + bras(abat[`${c}:${r}`], -1, 'corps') : '') + potDessin(c, r, 'haut') + potDessin(c, u, 'bas') + tringle(c, r) + plateau(c, r) + tiroirDedans(c, r)
        // le côté droit et le dessus, qui cachent l'intérieur
        + base(f.droite, C1) + base(f.haut, H1) + (has[f.droite] ? L(`v:${d}:${r}:1`) : '') + L(`w:${c}:${u}:1`)
        + (has[f.droite] ? B([d, r, 1]) + L(`d:${d}:${r}`) : '') + B([c, u, 1], [d, u, 1]) + L(`d:${c}:${u}`, `d:${d}:${u}`)
        // la façade, puis les faces lisses par-dessus le bord des tubes (celles des voisines aussi : elles partagent un tube)
        + base(f.facade, F1) + L(`v:${c}:${r}:0`, `v:${d}:${r}:0`, `w:${c}:${r}:0`, `w:${c}:${u}:0`)
        + face(f.droite, C1) + (is(c, r - 1) && !is(d, r - 1) ? face(`v:${d}:${r - 1}`, C1) : '')
        + face(f.haut, H1) + (is(c - 1, r) && !is(c - 1, u) ? face(`h:${c - 1}:${u}`, H1) : '')
        + (is(c - 1, r) && !is(c - 1, u) ? potDessin(c - 1, u, 'haut') : '') + (is(c, u) ? '' : potDessin(c, u, 'haut'))
        + face(f.facade, F1) + (out ? face(`f:${c - 1}:${r}`, F1) : '') + (is(c, r - 1) ? face(`f:${c}:${r - 1}`, F1) : '')
        + B([c, r, 0], [d, r, 0], [c, u, 0], [d, u, 0]);
    }
    // porte ouverte : une tôle de 1,5 cm, unie à l'intérieur. On ne dessine que ses côtés tournés vers nous
    const zone = i => clic ? ` data-a="porte" data-v="${i}"` : '';
    if (clic) for (const { i, p } of battants) if (!p) s += `<path${zone(i)} d="${/\|tiroir/.test(pl.faces[i.split(':').slice(0, 3).join(':')]) ? devant(i) : path([P(+i.split(':')[1], +i.split(':')[2], 0), P(+i.split(':')[1] + 1, +i.split(':')[2], 0), P(+i.split(':')[1] + 1, +i.split(':')[2] + 1, 0), P(+i.split(':')[1], +i.split(':')[2] + 1, 0)])}" fill="#fff" fill-opacity="0"/>`;
    // plateaux à toucher : leur dessus et leur bord, sans déborder de la case
    if (clic) for (const i of tiroirs(pl)) { const [, c, r, n] = i.split(':').map(Number), f = `f:${c}:${r}`; if (pl.faces[f] && !(ouvert[f] > 0)) continue; const xa = X[c] / k + 1, xb = X[c + 1] / k - 1, ty = -Y[r] / k + hauteurPlateau(pl.rows[r], n), dp = /avant$/.test(pl.faces[i]) ? 34 : pl.D * .95;
      s += `<path${zone(i)} d="${path([[xa, ty, -dp], [xb, ty, -dp], [xb, ty, 0], [xb, ty - 3.8, 0], [xa, ty - 3.8, 0], [xa, ty, 0]].map(q => { const e = at3(...q); return [Math.min(e[0], X[c + 1]), e[1]]; }))}" fill="#fff" fill-opacity="0"/>`; }
    // plateau sorti, vu dehors : la tôle, plate, entre ses deux rails, puis à droite le rail qui la porte et celui du milieu, sorti de moitié
    const dehorsPlateau = (pq, x0, x1, ty, d, coul) => { const xa = x0 + 1.3, xb = x1 - 1.3, xr = x1 - 1.05, xm = x1 - .4, m = Math.max(.1, d * .5), plat = (x, a, b, z, f) => pq([[x, ty + a, 0], [x, ty + b, 0], [x, ty + b, z], [x, ty + a, z]], f), sans = (x, a, b, z, f) => { const q = [[x, ty + a, 0], [x, ty + b, 0], [x, ty + b, z], [x, ty + a, z]].map(e => at3(...e)); return `<path d="${path(q)}" fill="${f}"/>`; };
      return pq([[xa, ty, 0], [xb, ty, 0], [xb, ty, d], [xa, ty, d]], coul, 'sort') + pq([[x0 + .4, ty + .3, 0], [xa, ty + .3, 0], [xa, ty + .3, d], [x0 + .4, ty + .3, d]], '#d3d6d2') + pq([[xb, ty + .3, 0], [xr, ty + .3, 0], [xr, ty + .3, d], [xb, ty + .3, d]], '#e6e8e4')
        + plat(xr, -3.1, .3, d, '#c3c5bf') + sans(xr, -2.3, -.6, d, '#d9dbd6') + sans(xr, .05, .3, d, '#f7f8f6')
        + pq([[xm, ty + .5, 0], [xr, ty + .5, 0], [xr, ty + .5, m], [xm, ty + .5, m]], '#eceeea') + plat(xm, -3.3, .5, m, '#b4b7b2') + sans(xm, -.65, .05, m, '#dfe1dc') + sans(xm, -2.8, -2.1, m, '#d3d5d0') + sans(xm, -1.55, -1.25, m, '#33373a') + sans(xm, .22, .5, m, '#fafbf9')
        + pq([[xr, ty + .5, m], [xm, ty + .5, m], [xm, ty - 3.3, m], [xr, ty - 3.3, m]], '#54585b'); };
    // une porte garde toujours son groupe et sa serrure, ouverte ou fermée : l'app déplace l'image au lieu de la recharger
    const fermees = clic ? portes(pl).filter(i => !(ouvert[i] > 0)).map(i => ({ i, c: +i.split(':')[1], r: +i.split(':')[2], fermee: 1 })) : [];
    for (const b of [...battants, ...fermees].sort((p, q) => p.r - q.r || p.c - q.c || (p.p || 0) - (q.p || 0) || (p.ty || 0) - (q.ty || 0))) { if (b.fermee) { s += `<g${zone(b.i)}><path d="${devant(b.i)}" fill="#fff" fill-opacity="0"/>${serrures[b.i] || ''}</g>`; continue; }
      // tiroir : la caisse sort sous le tube du haut, puis la façade, épaisse de 1 cm
      if (b.d) { const { x0, y0, l, h, dt: d } = b, hex = tint(pl.faces[`f:${b.c}:${b.r}`].split('|')[0])[0], m = Math.max(0, d - 1), x1 = x0 + l, y1 = y0 + h, e = Math.min(9, d * .3), pres = b.r ? 1 : Math.max(.2, 1 - (hautTiroir(pl, b.c, b.r) < pl.rows[b.r] ? y0 + socle : 0) / 32), sombre = b.r && hautTiroir(pl, b.c, b.r) < pl.rows[b.r] ? null : b.r ? is(b.c, b.r - 1) ? [[x0, y0 - 2, 0], [x1, y0 - 2, 0], [x1, y0 - 2 - e, 0], [x0, y0 - 2 - e, 0]] : null : [[x0, -socle, 0], [x1, -socle, 0], [x1, -socle, d], [x0, -socle, d]];
        s += (sombre ? [1, .8, .6].map(v => `<path d="${path(sombre.map((q, i) => at3(...(i < 2 ? q : b.r ? [q[0], sombre[0][1] - e * v, 0] : [q[0], q[1], q[2] * pres * (.9 + v * .1)]))))}" fill="${INK}" fill-opacity=".06"/>`).join('') : '') + `<g${zone(b.i)}>` + caisse(x0, y0, l, h, 0, m, hex, 0, d)
          + plan3([[x1, y0, d], [x1, y0, d - 1], [x1, y1, d - 1], [x1, y1, d]], hex, 'cote', '012') + plan3([[x0, y1, d], [x1, y1, d], [x1, y1, d - 1], [x0, y1, d - 1]], hex, 'haut', '123') + devantTiroir(x0, y0, l, h, d, hex) + '</g>'; continue; }
      const { x0, y0, l, h, a } = b, sin = Math.sin(a), cos = Math.cos(a), x1 = x0 + l, fin = sh(Math.max(.4, .16 * k));
      if (b.v) { const xl = x0 + l * cos, d = .4 + l * sin, q = [at3(x0, y0 + h, .4), at3(xl, y0 + h, d), at3(xl, y0, d), at3(x0, y0, .4)], pt = (u, v) => [0, 1].map(j => (q[0][j] * (1 - u) + q[1][j] * u) * (1 - v) + (q[3][j] * (1 - u) + q[2][j] * u) * v), bande = (u, e, o) => `<path d="${path([pt(u + .2, 0), pt(u + e + .2, 0), pt(u + e, 1), pt(u, 1)])}" fill="#fff" fill-opacity="${o}"/>`;
        s += `<g${zone(b.i)}><path d="${path(q)}" fill="#a9cbc6" fill-opacity=".3"/>${bande(.2, .13, .34)}${bande(.4, .05, .3)}<path d="${path(q)}" stroke="#4f7d77" stroke-opacity=".7" stroke-width="${sh(Math.max(.6, .34 * k))}"/><g transform="${onto(q, l, h)}">${ferrure(l, h, 1)}</g></g>`; continue; }
      const hex0 = tint(...pl.faces[b.i].split('|'))[0];
      // plateau sorti seul : dessus, bord plié devant, et les rails télescopiques
      if (b.p) { const d = b.t, ty = b.ty, pq = (l, f, o) => { const m = prolonge(l).map(q => at3(...q)), p = path(m), bord = l[0][2] === 0 && l[1][2] === 0 ? suite(m) : p; return `<path d="${p}" fill="${f}" stroke="${f}" stroke-width="${fin}"/>` + (o ? tone(p, [o], o === 'cote' ? .55 : 1) : '') + `<path d="${bord}" stroke="${INK}" stroke-opacity=".42" stroke-width="${fin}"/>`; }, xa = x0 + 1.3, xb = x1 - 1.3;
        s += `<g${zone(b.i)}>` + dehorsPlateau(pq, x0, x1, ty, d, hex0)
          + pq([[xa, ty, d], [xb, ty, d], [xb, ty - 3.2, d], [xa, ty - 3.2, d]], hex0, 'cote') + pq([[xa - .9, ty + .3, d], [xa, ty + .3, d], [xa, ty - 3.1, d], [xa - .9, ty - 3.1, d]], '#b9bdbf') + pq([[xb, ty + .3, d], [x1 - 1.05, ty + .3, d], [x1 - 1.05, ty - 3.1, d], [xb, ty - 3.1, d]], '#8b9094') + '</g>'; continue; }
      // porte coulissante : le plateau sort sur ses rails, la façade reste droite, tenue par les deux équerres en T
      if (b.t) { const t = b.t, d = t + .4, ty = y0 + 3.6, plaque = (l, f, o, w = 1) => { const m = prolonge(l).map(q => at3(...q)), p = path(m), bord = l[0][2] === 0 && l[1][2] === 0 ? suite(m) : p; return `<path d="${p}" fill="${f}" stroke="${f}" stroke-width="${fin}"/>` + (o ? tone(p, [o], 1) : '') + `<path d="${bord}" stroke="${INK}" stroke-opacity=".4" stroke-width="${sh(fin * w)}"/>`; }, bas = has[plateauBas(pl, b.c, b.r)], pc = /tablette/.test(bas || '') ? hex0 : tint(bas.split('|')[0])[0], sombre = b.r ? is(b.c, b.r - 1) ? [[x0, y0 - 1.6, 0], [x1, y0 - 1.6, 0], [x1, y0 - 1.6 - Math.min(9, t * .3), 0], [x0, y0 - 1.6 - Math.min(9, t * .3), 0]] : null : [[x0, -socle, 0], [x1, -socle, 0], [x1, -socle, d + 1.5], [x0, -socle, d + 1.5]];
        s += (sombre ? `<path d="${path(sombre.map(q => at3(...q)))}" fill="${INK}" fill-opacity=".14"/>` : '') + `<g${zone(b.i)}>`
          + dehorsPlateau(plaque, x0, x1, ty, d, pc)
          // équerre de droite : une branche couchée sur le bord du plateau, l'autre debout contre la façade
          + plaque([[x1 - 1.1, ty + .5, Math.max(0, d - 13)], [x1 - 1.1, ty + 1.7, Math.max(0, d - 13)], [x1 - 1.1, ty + 1.7, d], [x1 - 1.1, ty + .5, d]], '#e3e6e7') + plaque([[x1 - 1.1, y0 + 1, d - 1.2], [x1 - 1.1, y0 + Math.min(h - 2, 11), d - 1.2], [x1 - 1.1, y0 + Math.min(h - 2, 11), d], [x1 - 1.1, y0 + 1, d]], '#d3d6d7')
          + plaque([[x1, y0, d + 1.5], [x1, y0, d], [x1, y0 + h, d], [x1, y0 + h, d + 1.5]], hex0, 'cote') + plaque([[x0, y0 + h, d + 1.5], [x1, y0 + h, d + 1.5], [x1, y0 + h, d], [x0, y0 + h, d]], hex0, 'haut');
        const av = [at3(x0, y0, d + 1.5), at3(x1, y0, d + 1.5), at3(x1, y0 + h, d + 1.5), at3(x0, y0 + h, d + 1.5)];
        s += `<path d="${path(av)}" fill="${hex0}"/>` + tone(path(av), ['face'], 1) + `<path d="${path(av)}" stroke="${INK}" stroke-opacity=".4" stroke-width="${fin}"/><image href="chrome-poignee.webp" x="${sh(l / 2 - 2.4)}" y="${sh(h - 5.2 - 2.4)}" width="4.8" height="4.8" transform="${onto(av, l, h)}"/></g>`; continue; }
      if (b.e) { const y1 = y0 + h - 2 * sin, E = (x, u, e) => at3(x, y1 - u * h * cos + e * 1.5 * sin, .4 + u * h * sin + e * 1.5 * cos - b.g), u0 = b.g ? Math.max(0, (b.g - .4) / h) : 0, fa = q => `<path d="${path(q)}" fill="${hex0}"/>`, tr = q => `<path d="${path(q)}" stroke="${INK}" stroke-opacity=".4" stroke-width="${fin}"/>`, devant = q => (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0;
        const de = [E(x0, 1, 1), E(x1, 1, 1), E(x1, u0, 1), E(x0, u0, 1)], tout = [E(x0, 1, 1), E(x1, 1, 1), E(x1, 0, 1), E(x0, 0, 1)], ch = [E(x0, 1, 0), E(x1, 1, 0), E(x1, 1, 1), E(x0, 1, 1)], co = [E(x1, 1, 1), E(x1, 1, 0), E(x1, u0, 0), E(x1, u0, 1)], dd = [E(x1, 1, 0), E(x0, 1, 0), E(x0, u0, 0), E(x1, u0, 0)];
        s += `<g${zone(b.i)}>`; for (const [q, o] of [[dd, 'fond'], [co, 'cote'], [ch, 'cote'], [de, 'haut']]) if (devant(q)) s += fa(q) + tone(path(q), [o], 1) + tr(q);
        s += `<image href="chrome-poignee.webp" x="${sh(l / 2 - 2.4)}" y="2.8" width="4.8" height="4.8" transform="${onto(tout, l, h)}"${devant(tout) ? '' : ' opacity="0"'}/></g>`; continue; }
      // u : 0 à la charnière, 1 au bord libre ; e : 0 dedans, 1 dehors
      const T = (x, u, e) => at3(x, y0 + u * h * cos - e * 1.5 * sin, .4 + u * h * sin + e * 1.5 * cos), dehors = [T(x0, 0, 1), T(x1, 0, 1), T(x1, 1, 1), T(x0, 1, 1)], dedans = [T(x1, 0, 0), T(x0, 0, 0), T(x0, 1, 0), T(x1, 1, 0)], hex = tint(...pl.faces[b.i].split('|'))[0];
      const vu = q => (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0, pan = (q, ombre) => `<path d="${path(q)}" fill="${hex}"/>` + tone(path(q), [ombre], 1) + `<path d="${path(q)}" stroke="${INK}" stroke-opacity=".4" stroke-width="${fin}"/>`;
      // ombre portée : sur la case du dessous, ou au sol
      const sous = is(b.c, b.r - 1) ? [[x0, y0 - 1.6, 0], [x1, y0 - 1.6, 0], [x1, y0 - 1.6 - 8 * sin, 0], [x0, y0 - 1.6 - 8 * sin, 0]] : b.r ? null : [[x0, -socle, 0], [x1, -socle, 0], [x1, -socle, h * sin], [x0, -socle, h * sin]];
      const pattes = bras(b, -1, 'patte') + bras(b, 1, 'patte');   // derrière la porte tant qu'on la voit de l'extérieur
      s += (sous ? `<path d="${path(sous.map(q => at3(...q)))}" fill="${INK}" fill-opacity="${sh(.16 * sin)}"/>` : '') + `<g${zone(b.i)}>`; if (!vu(dedans)) s += pattes;
      for (const [q, o] of [[[T(x1, 0, 1), T(x1, 0, 0), T(x1, 1, 0), T(x1, 1, 1)], 'cote'], [[T(x0, 0, 0), T(x0, 0, 1), T(x0, 1, 1), T(x0, 1, 0)], 'gauche'], [[T(x0, 1, 1), T(x1, 1, 1), T(x1, 1, 0), T(x0, 1, 0)], sin > .5 ? 'face' : 'haut']]) if (vu(q)) s += pan(q, o);
      if (vu(dehors)) s += pan(dehors, 'face');
      s += `<image href="chrome-poignee.webp" x="${sh(l / 2 - 2.4)}" y="${sh(h - 5.2 - 2.4)}" width="4.8" height="4.8" transform="${onto(dehors, l, h)}"${vu(dehors) ? '' : ' opacity="0"'}/>`;
      if (vu(dedans)) s += pan(dedans, 'haut') + `<g transform="${onto(dedans, l, h)}"><circle cx="${sh(l / 2)}" cy="${sh(h - 5.2)}" r="1.15" fill="#8d9396" stroke="#3f4447" stroke-width=".3"/><circle cx="${sh(l / 2)}" cy="${sh(h - 5.2)}" r=".5" fill="#4a4e51"/></g>` + pattes;
      s += '</g>'; }
    // pieds : aux angles du bas, ceux de devant d'abord (la vis disparaît dans la boule)
    const low = []; for (const [c, r] of cs) if (r === 0) for (const x of [c, c + 1]) for (const z of [0, 1]) if (held.has(`${x}:0:${z}`) && !low.some(q => q[0] === x && q[1] === z)) low.push([x, z]);
    if (feet) {
      // devant : les deux bouts puis le milieu ; derrière : de droite à gauche (les plus visibles d'abord)
      const N = pl.cols.length, rank = ([x, z]) => z ? 100 - x : x === 0 ? 0 : x === N ? 1 : 2 + x;
      const fw = Math.max(4.4 * k, 4), fh = fw / FOOT;
      s = [...low].sort((p, q) => rank(p) - rank(q)).slice(0, feet).map((q, i) => [...q, i < nb ? 'frein' : i < nb + nl ? 'libre' : '', i >= nb + nl + nf]).sort((p, q) => q[1] - p[1]).map(([x, z, roue, angle]) => { const [X0, Y0] = P(x, 0, z), w = angle ? fw * .644 : fw;
        // la roue part vers l'intérieur du meuble ; derrière, tout est un peu plus petit
        if (roue) { const e = .1035 * k * (z ? 1 - q0 : 1), m = x === 0 ? -1 : 1; return `<g transform="matrix(${sh(m * e * 100) / 100} 0 0 ${sh(e * 100) / 100} ${sh(X0 - m * 64 * e)} ${sh(Y0 + foot * (z ? 1 - q0 : 1) - 76.5 * e)})" fill="none">${roulette(roue === 'frein')}</g>`; }
        return `<image href="chrome-pied${angle ? '-angle' : ''}.webp" x="${R(X0 - w / 2)}" y="${R(Y0 + foot + fw * .06 - fh)}" width="${R(w)}" height="${R(angle ? fh * .957 : fh)}"/>`; }).join('') + s; }
    // Ombre au sol : chaque élément pose la sienne, à sa forme et à sa place. Près du sol, elle est nette et foncée ; plus haut, large et légère.
    // Un élément plein cache aussi la lumière à ceux du dessus ; une tôle percée en laisse passer, le verre presque tout
    if (low.length) { const sol = -socle - .6, dehors = (x, z) => at3(x, sol, -z), Xc = i => X[i] / k, ht = r => -Y[r] / k, D = pl.D;
      // tache : un rectangle au sol (x0 à x1, z0 à z1, en cm), au bord fondu sur b cm de part et d'autre, d'opacité a au milieu
      const tache = (x0, x1, z0, z1, b, a) => { if (a < .03) return ''; const n = k < 1.4 ? 5 : b < 3 ? 7 : 11, m = Math.min(x1 - x0, z1 - z0) / 2; let o = '';
        // couches de plus en plus larges, aux coins ronds : leur somme fond régulièrement vers le bord
        for (let i = 0; i < n; i++) { const e = b * (2 * (i + .5) / n - 1), ro = Math.min(m + e, 1.2 * b); if (ro <= 0) continue; const g = ro - e; o += `<path d="${path([dehors(x0 + g, z0 + g), dehors(x1 - g, z0 + g), dehors(x1 - g, z1 - g), dehors(x0 + g, z1 - g)])}" fill="${INK}" stroke="${INK}" stroke-width="${sh(2 * ro * k)}" stroke-linejoin="round" opacity="${(a / n).toFixed(4)}"/>`; } return o; };
      const plein = v => v.startsWith(VERRE) ? .14 : /\|trou/.test(v) ? .72 : /\|plante/.test(v) ? .62 : 1, vus = usedFaces(pl), passe = {}; let o = '';
      // à plat, de bas en haut : panneaux, plateaux, tablettes, tiroirs ; passe[c] : la lumière qui descend encore jusqu'au sol, à chaque hauteur
      const plats = {}; for (const key of vus) { const [t, c, r, n] = key.split(':'), v = pl.faces[key]; let y, z = D;
        if (t === 'h') y = ht(+r); else if (t === 'p') { y = ht(+r) + hauteurPlateau(pl.rows[r], +n); z = (/avant$/.test(v) ? 35 : D) - (sorti[key] || 0); } else if (t === 'f' && /\|tiroir/.test(v)) { y = ht(+r) + pl.rows[r] - hautTiroir(pl, c, +r); z = 48; } else continue;
        (plats[c] ||= []).push([y, z, plein(v)]); }
      for (let c = 0; c < pl.cols.length; c++) { const l = (plats[c] || []).sort((p, q) => p[0] - q[0]); let T = 1; passe[c] = [[-1, 1]];
        for (const [y, z, op] of l) { const h = y + socle; o += tache(Xc(c), Xc(c + 1), 0, z, Math.min(10, 1.4 + h * .17), .34 * Math.exp(-h / 75) * op * T); T *= 1 - op * z / D; passe[c].push([y, T]); } }
      const recu = (c, y) => c < 0 || c >= pl.cols.length ? 1 : (passe[c] || []).filter(q => q[0] < y + .1).at(-1)[1];
      // debout : côtés, fonds, façades et portes fermées. Leur ombre est une bande étroite, juste dessous
      for (const key of vus) { const [t, a, b] = key.split(':'), c = +a, r = +b, y = ht(r), h = y + socle; if (!'vbf'.includes(t) || (t === 'f' && (!has[key] || /\|tiroir/.test(pl.faces[key]))) || (r && vus.includes(`${t}:${c}:${r - 1}`))) continue;   // au-dessus d'un autre, son ombre est déjà dans la sienne
        const lu = t === 'v' ? (recu(c - 1, y) + recu(c, y)) / 2 : (recu(c, y) + 1) / 2, al = .3 * Math.exp(-h / 28) * plein(pl.faces[key]) * lu, f = Math.min(8, 1.8 + h * .15), m = .9;
        o += t === 'v' ? tache(Xc(c) - m, Xc(c) + m, 0, D, f, al) : tache(Xc(c), Xc(c + 1), t === 'b' ? D - m : -m, t === 'b' ? D + m : m, f, al); }
      // tubes : un trait fin, qui s'efface vite avec la hauteur
      for (const key of poses) { const [t, a, b, z] = key.split(':'), c = +a, h = ht(+b) + socle; if (t === 'v' || (+b && poses.has(`${t}:${a}:${b - 1}${z ? ':' + z : ''}`))) continue; const y = ht(+b) - .2, lu = t === 'd' ? (recu(c - 1, y) + recu(c, y)) / 2 : recu(c, y), al = .2 * Math.exp(-h / 14) * lu, f = Math.min(6, 1.3 + h * .14);
        o += t === 'd' ? tache(Xc(c) - .7, Xc(c) + .7, 0, D, f, al) : tache(Xc(c), Xc(c + 1), D * +z - .7, D * +z + .7, f, al); }
      // pots suspendus, puis le contact de chaque pied ou roulette
      for (const [x, z, r, a] of [...potsDe(pl).map(([c, y, n]) => { const q = pots(pl.cols[c], D)[n], h = ht(y) + socle - 15; return [Xc(c) + q[0], D - q[1], 8, .26 * Math.exp(-h / 60) * recu(c, ht(y) - 1)]; }), ...(feet ? low.map(([x, z]) => [Xc(x), z * D, nl + nb ? 2.4 : 2.1, .36]) : [])])
        for (const e of k < 1.4 ? [1.45, 1.05, .65] : [1.6, 1.32, 1.04, .76, .5]) { if (a < .02) continue; o += `<path d="${path(Array.from({ length: 16 }, (_, i) => dehors(x + r * e * Math.cos(i * Math.PI / 8), z + r * e * Math.sin(i * Math.PI / 8))))}" fill="${INK}" fill-opacity="${(a / (k < 1.4 ? 3 : 5)).toFixed(3)}"/>`; }
      s = o + s; }
    // en mode dessin, l'emplacement des tubes enlevés reste visible pour pouvoir les remettre
    if (pick) for (const n of noeuds(pl)) if (!held.has(n)) { const [x, l, z] = n.split(':'), p = P(x, l, z), r = Math.max(BW * (+z ? 1 - q0 : 1), 3); s += `<circle data-e="s:${n}" cx="${R(p[0])}" cy="${R(p[1])}" r="${sh(r)}" fill="#fff" fill-opacity=".75" stroke="#1f4e86" stroke-width="${sh(Math.max(1.2, TW * .22))}" stroke-dasharray="${sh(r * .5)} ${sh(r * .4)}"/>`; }
    if (pick && (pl.hide || []).length) for (const key of edges({ ...pl, hide: [] }).keys()) if (pl.hide.includes(key)) { const [p, q] = ends(key), d = `M${R(p[0])} ${R(p[1])}L${R(q[0])} ${R(q[1])}`;
      s += `<path d="${d}" stroke="#fff" stroke-opacity=".7" stroke-width="${sh(TW * .55 + 1.4)}"/><path data-e="${key}" d="${d}" stroke="#1f4e86" stroke-width="${sh(Math.max(1.6, TW * .4))}" stroke-dasharray="${sh(TW * .9 + 1)} ${sh(TW * .8 + 1.5)}"/>`; }
    const gw = W * k + ox + mg * k, gh = -Y.at(-1) + oy + foot + (tete + mb) * k;
    return { k, gw: gw + 2 * pad, gh: gh + 2 * pad, svg: DEFS + s, pos: (vw, vh) => `translate(${R((vw - gw) / 2 + mg * k)} ${R(vh - pad - foot - mb * k)})` };
  }

  /* ---------- Objets « Autres » ----------
     Caisson à tiroirs : 24 × 31 × 33,5 cm, tiroirs plats dans un cadre fin, encoche au milieu, deux rainures autour de la boîte */
  const OBJ = { Noir: '#26282b', 'Gris clair': '#cbcdcb' };
  function objet(name) {
    if (/^chiffon\b/i.test(name.trim())) return { type: 'chiffon' };
    if (/^nuancier\b/i.test(name.trim())) return { type: 'nuancier' };
    if (/^martini glass?$/i.test(name.trim())) return { type: 'verre' };
    const f = /^inos (25|50) ?x ?35 ?x ?(10|20)(?: (gris clair|anthracite|noir))?( sans couvercle)?$/i.exec(name.trim()); if (f) return { type: 'feutre', haut: +f[2], col: /clair/i.test(f[3] || '') ? 'Gris clair' : 'Anthracite', couvercle: !f[4], ...(f[1] === '50' ? { large: 50 } : {}) };
    const m = /^inos c4(?: \((\d+)( ouvert)?\))? (.+)$/i.exec(name.trim()), col = m && Object.keys(COLORS).find(c => c.toLowerCase() === m[3].toLowerCase()); if (!col) return null;
    const n = +(m[1] || 5); if (![2, 5, 10].includes(n) || (m[2] && n === 2)) return null;
    return { type: 'tiroirs', n, col, ...(m[2] ? { ouvert: true } : {}) };
  }
  // Gamme Inos (usm.com, usm-markt) : le 5 tiroirs fermé dans les 14 couleurs, plus Tiffany et rose, très rares ; les autres dans quelques-unes ; le 2 tiroirs et le gris clair sont plus anciens
  const inosCol = (n, ouvert) => n === 5 && !ouvert ? Object.keys(COLORS) : n === 10 && !ouvert ? ['Rouge', 'Jaune', 'Vert', 'Blanc', 'Gris clair', 'Noir'].filter(c => COLORS[c]) : ouvert ? ['Blanc', 'Gris clair', 'Noir'] : ['Gris clair', 'Noir'];
  const nomInos = o => o.type === 'feutre' ? `Inos ${o.large || 25} x 35 x ${o.haut} ${o.col.toLowerCase()}${o.couvercle ? '' : ' sans couvercle'}` : `Inos C4 (${o.n}${o.ouvert ? ' ouvert' : ''}) ${o.col.toLowerCase()}`;
  // Boîte Inos en feutre (22,3 × 32,2 × 9,5 ou 19 cm) : coins arrondis, feutre chiné, petites fentes pour les séparations. Couvercle de 23 × 32,9 cm, bord pressé, quadrillage de 2 × 4
  function drawFeutre(o, { w, h, pad = 6, ech = false }) {
    const W = o.large ? 45.3 : 22.3, D = 32.2, H = o.haut === 20 ? 19 : 9.5, dx = D * .37, dy = D * .27, q = .07, kk = (a, b, c) => Math.min((w - 2 * pad) / (a + c * .37), (h - 2 * pad) / (b + c * .27 + .8)), E = o.couvercle ? .95 : 0, k = ech ? Math.min(kk(24, 31, 33.5), kk(W + E * .7, H + E, D)) : kk(W + E * .7, H + E, D), R = v => Math.round(v * 100) / 100;
    const P = (x, y, z = 0) => { const t = z / D; return [(x + t * (dx + (W - x) * q)) * k, (-y - t * (dy + (H - y) * q)) * k]; }, pt = a => `${R(a[0])} ${R(a[1])}`, poly = l => 'M' + l.map(pt).join('L') + 'Z';
    const T = o.col === 'Anthracite' ? { t: [86, 89, 92], f: [74, 77, 80], s: [52, 55, 58], b: [50, 53, 56], l: [62, 65, 68], sol: [38, 40, 42], bord: '#8b8f92', cl: ['#a9adb0', .3], fo: ['#131415', .45] } : { t: [203, 205, 204], f: [180, 182, 182], s: [150, 153, 154], b: [138, 141, 142], l: [158, 161, 161], sol: [118, 121, 122], bord: '#dfe1e0', cl: ['#f6f7f6', .45], fo: ['#5f6365', .42] };
    const rgb = c => `rgb(${c.map(Math.round)})`, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    // contour vu de dessus, avec la direction de chaque morceau de paroi
    const tour = (e, r) => { const p = [], N = 14; for (const [cx, cz, a0] of [[W - e - r, e + r, -90], [W - e - r, D - e - r, 0], [e + r, D - e - r, 90], [e + r, e + r, 180]]) for (let i = 0; i <= N; i++) { const a = (a0 + 90 * i / N) * Math.PI / 180; p.push([cx + r * Math.cos(a), cz + r * Math.sin(a), a]); } return p; };
    const paroi = (A, B, y0, y1, col, dedans) => A.map((a, i) => { const j = (i + 1) % A.length, b = A[j], l = [P(a[0], y1, a[1]), P(b[0], y1, b[1]), P(B[j][0], y0, B[j][1]), P(B[i][0], y0, B[i][1])], air = l.reduce((s, v, n) => { const m = l[(n + 1) % 4]; return s + v[0] * m[1] - m[0] * v[1]; }, 0);
      const t = Math.atan2(a[1] - b[1], a[0] - b[0]) + Math.PI / 2; return (dedans ? air < 0 : air > 0) ? `<path d="${poly(l)}" fill="${col(Math.cos(t), Math.sin(t))}" stroke="${col(Math.cos(t), Math.sin(t))}" stroke-width=".5"/>` : ''; }).join('');
    const ext = tour(0, 2.9), mil = tour(.2, 2.7), pied = tour(.65, 2.3), int = tour(.5, 2.4), dehors = f => (nx, nz) => rgb(mix(T.f, T.s, Math.max(0, nx) ** 1.3).map(v => v * f)), dedans = (nx, nz) => rgb(mix(T.b, T.l, Math.max(0, -nx)));
    let s = '', g = 7; const al = () => (g = g * 16807 % 2147483647) / 2147483647, sol = poly(pied.map(a => P(a[0], -.2, a[1])));
    s += Array.from({ length: 8 }, (_, i) => `<path d="${sol}" stroke="#17181a" stroke-opacity="${(.045 - i * .0045).toFixed(3)}" stroke-width="${R((.5 + i * .8) * k)}" stroke-linejoin="round"/>`).join('') + `<path d="${sol}" fill="#17181a" fill-opacity=".25"/>`;
    // fibres du feutre : petits traits clairs et foncés, toujours aux mêmes endroits
    const ruban = l => { const c = [0]; l.forEach((a, i) => i && c.push(c[i - 1] + Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]))); const L = c.at(-1); return { L, at: (u, y) => { let i = 1; while (i < l.length - 1 && c[i] < u) i++; const f = (u - c[i - 1]) / (c[i] - c[i - 1] || 1), a = l[i - 1], b = l[i]; return P(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f); } }; };
    const fibres = (n, { L, at }, y0, y1) => { const d = ['', ''], p1 = a => `${Math.round(a[0] * 10) / 10} ${Math.round(a[1] * 10) / 10}`, bu = u => Math.min(L, Math.max(0, u)), by = y => Math.min(y1, Math.max(y0, y)); for (let i = 0; i < n; i++) { const u = al() * L, y = y0 + al() * (y1 - y0), a = al() * 6.3, m = a + (al() - .5) * 1.6, l = .5 + al() * .9; d[i % 2] += `M${p1(at(u, y))}Q${p1(at(bu(u + Math.cos(a) * l), by(y + Math.sin(a) * l)))} ${p1(at(bu(u + (Math.cos(a) + Math.cos(m)) * l), by(y + (Math.sin(a) + Math.sin(m)) * l)))}`; } return d.map((x, i) => { const c = i ? T.fo : T.cl; return `<path d="${x}" stroke="${c[0]}" stroke-opacity="${c[1]}" stroke-width="${R(Math.max(.25, .065 * k))}" stroke-linecap="round"/>`; }).join(''); }, nb = ech ? .6 : 1;
    const fente = (at, c) => `<path d="M${pt(at(H - 1.3))}L${pt(at(H - 2.2))}" stroke="${c}" stroke-width="${R(Math.max(.5, .26 * k))}" stroke-linecap="round"/>`, trois = [8.6, 16.1, 23.6], fc = o.col === 'Anthracite' ? '#dedcd6' : '#fbfbf8', fd = o.col === 'Anthracite' ? '#0c0d0e' : '#4b4f51', n = H / 9.5;
    if (!E) s += `<path d="${poly(int.map(a => P(a[0], H, a[1])))}" fill="${rgb(T.sol)}"/>` + paroi(int, int, 0, H, dedans, true) + fibres(260 * n * nb, ruban(int.slice(22, 53)), .6, H - .2) + fente(y => P(W / 2, y, D - .5), fc) + trois.map(z => fente(y => P(.5, y, z), fc)).join('');
    s += paroi(mil, pied, 0, .35, dehors(.8)) + paroi(ext, mil, .35, .9, dehors(.92)) + paroi(ext, ext, .9, H, dehors(1));
    s += fibres(520 * n * nb, ruban([...ext.slice(45 + 7), ...ext.slice(0, 22)]), .5, H - .1) + fente(y => P(W / 2, y, 0), fd) + trois.map(z => fente(y => P(W, y, z), fd)).join('');
    if (E) { const y = H + E, bo = tour(-.35, 3.2), cr = tour(.8, 2.1), tr = (a, b, d) => `M${pt(P(a[0], y, a[1] + d))}L${pt(P(b[0], y, b[1] + d))}`, raie = d => poly(cr.map(a => P(a[0], y, a[1] + d))) + tr([W / 2, .8], [W / 2, D - .8], d) + (o.large ? tr([W / 4, .8], [W / 4, D - .8], d) + tr([W * .75, .8], [W * .75, D - .8], d) : '') + [1, 2, 3].map(i => tr([.8, D * i / 4], [W - .8, D * i / 4], d)).join('');
      s += paroi(ext, ext, H - .55, H, dehors(.62)) + paroi(bo, bo, H, y, dehors(1.08)) + `<path d="${poly(bo.map(a => P(a[0], y, a[1])))}" fill="${rgb(T.t)}"/>` + fibres(620 * nb, { L: W - 1.2, at: (u, z) => P(u + .6, y, z) }, .6, D - .6);
      s += `<path d="${raie(-.22)}" stroke="${T.bord}" stroke-opacity=".4" stroke-width="${R(Math.max(.3, .12 * k))}"/><path d="${raie(0)}" stroke="${rgb(T.sol.map(v => v * .75))}" stroke-opacity=".5" stroke-width="${R(Math.max(.4, .2 * k))}"/><path d="${poly(bo.map(a => P(a[0], y, a[1])))}" stroke="${T.bord}" stroke-opacity=".55" stroke-width="${R(Math.max(.3, .1 * k))}"/>`;
    } else s += `<path d="${poly(ext.map(a => P(a[0], H, a[1])))}${poly(int.map(a => P(a[0], H, a[1])))}" fill="${T.bord}" fill-rule="evenodd"/>`;
    const gw = (W + dx) * k, gh = ech ? (31 + 33.5 * .27) * k : (H + E + dy) * k;
    return `<g transform="translate(${R((w - gw) / 2)} ${R(h - pad - (h - 2 * pad - gh) / 2)})">${s}</g>`;
  }
  // Verre à martini (21 cm) : silhouette relevée sur photo, en 690e de la hauteur ; [hauteur depuis le bord, demi-largeur]
  const MARTINI = [[8, 171], [16, 172], [26, 171], [38, 167], [50, 161], [60, 153.5], [80, 138], [100, 121.5], [120, 106], [140, 92], [160, 79], [180, 67], [200, 57], [220, 49], [240, 42], [260, 36], [280, 30.5], [300, 25.5], [320, 22], [340, 19.5], [360, 17.5], [380, 15.7], [400, 14.2], [420, 13], [450, 11.7], [480, 11], [540, 10.8], [590, 11.4], [620, 12.8], [640, 15], [650, 18], [658, 25], [664, 44], [668, 64]];
  function drawVerre(o, { w, h, pad = 6, ech = false }) {
    const k = ech ? Math.min((w - 2 * pad) / (24 + 33.5 * .37), (h - 2 * pad) / (31 + 33.5 * .27 + .8)) : Math.min((w - 2 * pad) / 11, (h - 2 * pad) / 21.4), u = k * 21 / 690, R = v => Math.round(v * 100) / 100, N = '#15181a', e = v => R(Math.max(.35, v * u));
    // courbe lisse par les points relevés
    const suite = l => l.map((p, i) => { if (!i) return ''; const a = l[i - 2] || l[i - 1], b = l[i - 1], d = l[i + 1] || p; return `C${[b[0] + (p[0] - a[0]) / 6, b[1] + (p[1] - a[1]) / 6, p[0] - (d[0] - b[0]) / 6, p[1] - (d[1] - b[1]) / 6, p[0], p[1]].map(v => R(v * u)).join(' ')}`; }).join('');
    const pt = p => `${R(p[0] * u)} ${R(p[1] * u)}`, cote = (l, s) => l.map(([y, x]) => [s * x, y]), entre = (y0, y1) => MARTINI.filter(p => p[0] >= y0 && p[0] <= y1), ligne = l => 'M' + pt(l[0]) + suite(l), forme = (g, d) => { const r = [...d].reverse(); return ligne(g) + 'L' + pt(r[0]) + suite(r) + 'Z'; }, sym = l => forme(cote(l, -1), cote(l, 1));
    const ell = (y, rx, ry, a) => `<ellipse cy="${R(y * u)}" rx="${R(rx * u)}" ry="${R(ry * u)}" ${a}/>`, lin = (id, x2, y2, ...s) => `<linearGradient id="v-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s.map(([a, c, q]) => `<stop offset="${a}" stop-color="${c}" stop-opacity="${q}"/>`).join('')}</linearGradient>`;
    // intérieur du verre, puis reflet clair au cœur de la tige
    const creux = [[-79, 158], [-62, 178], [-47, 198], [-34, 218], [-22, 237], [-11, 250], [0, 254], [11, 250], [22, 237], [34, 218], [47, 198], [62, 178], [79, 158]], coeur = [[262, 19], [280, 16.5], [300, 14], [330, 11.2], [360, 9.2], [400, 7.6], [450, 6.5], [540, 6], [590, 6.3], [620, 7.2], [640, 9]];
    let s = `<defs>${lin('c', 1, 0, [0, N, .3], [.07, '#ffffff', .3], [.3, '#ffffff', .5], [.62, '#ffffff', .3], [.93, '#ffffff', .2], [1, N, .34])}${lin('b', 0, 1, [0, N, 0], [.35, N, .25], [1, N, .88])}${lin('e', 0, 1, [0, '#ffffff', 0], [.55, '#ffffff', 0], [.84, '#dfe0de', .9], [1, '#c6c8c6', 1])}${lin('t', 1, 0, [0, N, .95], [.4, '#33383a', .8], [1, N, .95])}${lin('p', 0, 1, [0, '#ffffff', .75], [1, '#aeb2b1', .55])}</defs>`;
    s += Array.from({ length: 6 }, (_, i) => ell(686, 126 + i * 9, 24 + i * 5, `transform="translate(${R(10 * u)} ${R(4 * u)})" fill="#17181a" fill-opacity=".045"`)).join('');
    // pied : disque clair, tranche sombre devant
    s += ell(678, 131, 23, `fill="url(#v-p)" stroke="${N}" stroke-opacity=".35" stroke-width="${e(1.6)}"`) + `<path d="M${pt([-131, 677])}A${R(131 * u)} ${R(23 * u)} 0 0 0 ${pt([131, 677])}A${R(133 * u)} ${R(15 * u)} 0 0 1 ${pt([-131, 677])}Z" fill="${N}" fill-opacity=".82"/><path d="M${pt([-96, 670])}A${R(118 * u)} ${R(18 * u)} 0 0 1 ${pt([-34, 662])}M${pt([52, 690])}A${R(118 * u)} ${R(18 * u)} 0 0 0 ${pt([106, 682])}" stroke="#fff" stroke-opacity=".9" stroke-width="${e(3)}" stroke-linecap="round"/>`;
    // tige
    s += `<path d="${sym(entre(240, 668))}" fill="url(#v-t)"/>` + ell(668, 64, 9, `fill="${N}" fill-opacity=".9"`) + `<path d="${sym(coeur)}" fill="#f1f1ef" fill-opacity=".94"/><path d="M${pt([-9, 652])}Q${pt([0, 656])} ${pt([9, 652])}M${pt([-22, 667])}Q${pt([0, 672])} ${pt([22, 667])}" stroke="#eeeeec" stroke-opacity=".8" stroke-width="${e(3.4)}" stroke-linecap="round"/>`;
    // coupe : une seule forme jusqu'au fond arrondi, verre épais en bas, creux sombre
    const fond = [...entre(8, 220), [238, 38], [252, 25], [260, 11], [262, 0]], coupe = ligne(cote(fond, -1)) + suite([[0, 262], ...cote(fond, 1).reverse().slice(1)]) + 'Z';
    s += `<path d="${coupe}" fill="url(#v-e)"/><path d="${coupe}" fill="url(#v-c)"/><path d="${ligne(creux)}" stroke="url(#v-b)" stroke-width="${e(11)}"/>`;
    for (const c of [-1, 1]) s += `<path d="${ligne(cote(entre(8, 240), c))}" stroke="${N}" stroke-opacity=".5" stroke-width="${e(2)}"/><path d="${forme(cote(entre(100, 260), c), cote(entre(100, 260).map(([y, x]) => [y, x - Math.min(5.5, (y - 100) / 18)]), c))}" fill="${N}" fill-opacity=".85"/>`;
    s += ell(9, 171, 13, `fill="#ffffff" fill-opacity=".22" stroke="${N}" stroke-opacity=".5" stroke-width="${e(1.8)}"`) + `<path d="${ligne([[-150, 44], [-134, 72], [-110, 104], [-84, 136], [-62, 164]])}" stroke="#fff" stroke-opacity=".85" stroke-width="${e(7)}" stroke-linecap="round"/><path d="${ligne([[146, 58], [128, 84], [108, 110]])}" stroke="#fff" stroke-opacity=".6" stroke-width="${e(4)}" stroke-linecap="round"/>`;
    const bas = ech ? h - pad - (h - 2 * pad - (31 + 33.5 * .27) * k) / 2 : h - pad - (h - 2 * pad - 21 * k) / 2;
    return `<g transform="translate(${R(w / 2)} ${R(bas - 700 * u)})">${s}</g>`;
  }
  // Nuancier : lames de 26,5 × 65 (en dixièmes de longueur), en éventail autour d'une vis ; angles et teintes relevés sur photo
  const LAMES = [[37.5, '#8d8179'], [34.7, '#70102f'], [28, '#f2561f'], [23.9, '#d0960f'], [19.3, '#0e8a30'], [14.2, '#9297a1'], [9.3, '#222930'], [4.5, '#606567'], [.1, '#a6adb0'], [-3.5, '#ece9e1'], [-8, '#f8f8f6']];
  function drawNuancier(o, { w, h, pad = 6, ech = false }) {
    const k = ech ? Math.min((w - 2 * pad) / (24 + 33.5 * .37), (h - 2 * pad) / (31 + 33.5 * .27 + .8)) : Math.min((w - 2 * pad) / 18.6, (h - 2 * pad) / 19), u = k * 17 / 650, R = v => Math.round(v * 100) / 100, r = v => R(v * u);
    const lame = `M${r(-32)} ${r(-45)}H${r(205)}a${r(14)} ${r(14)} 0 0 1 ${r(14)} ${r(14)}V${r(579)}a${r(14)} ${r(14)} 0 0 1 ${r(-14)} ${r(14)}H${r(-32)}a${r(14)} ${r(14)} 0 0 1 ${r(-14)} ${r(-14)}V${r(-31)}a${r(14)} ${r(14)} 0 0 1 ${r(14)} ${r(-14)}Z`;
    let s = `<defs><linearGradient id="n-r" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient><linearGradient id="n-v" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbfcfc"/><stop offset=".4" stop-color="#b9bec1"/><stop offset=".62" stop-color="#5e6467"/><stop offset="1" stop-color="#dfe3e4"/></linearGradient></defs>`;
    // ombre au sol, puis chaque lame avec l'ombre qu'elle fait sur la précédente
    for (const [a] of LAMES) s += `<path d="${lame}" transform="translate(${r(9)} ${r(14)}) rotate(${a})" fill="#17181a" fill-opacity=".045" stroke="#17181a" stroke-opacity=".035" stroke-width="${r(16)}" stroke-linejoin="round"/>`;
    LAMES.forEach(([a, c], i) => { const b = i === LAMES.length - 1; s += (i ? `<path d="${lame}" transform="translate(${r(b ? -5 : -3)} ${r(3)}) rotate(${a})" fill="#000" fill-opacity="${b ? .2 : .16}"/>` : '') + `<g transform="rotate(${a})"><path d="${lame}" fill="${c}"/><path d="${lame}" fill="url(#n-r)" stroke="#fff" stroke-opacity=".3" stroke-width="${R(Math.max(.25, 1.4 * u))}"/></g>`; });
    s += `<g transform="rotate(-8)"><path d="M${r(-22)} ${r(520)}H${r(195)}M${r(-22)} ${r(545)}H${r(110)}" stroke="#17181a" stroke-opacity=".28" stroke-width="${R(Math.max(.35, 5 * u))}"/><circle cx="${r(2)}" cy="${r(3)}" r="${r(25)}" fill="#17181a" fill-opacity=".22"/><circle r="${r(23)}" fill="url(#n-v)" stroke="#4d5356" stroke-width="${R(Math.max(.3, 1.6 * u))}"/><path d="M${r(-1)} ${r(-21)}V${r(21)}" stroke="#3c4245" stroke-width="${R(Math.max(.4, 5 * u))}"/><path d="M${r(-14)} ${r(-9)}A${r(17)} ${r(17)} 0 0 1 ${r(-6)} ${r(-16)}" stroke="#fff" stroke-width="${R(Math.max(.3, 4 * u))}" stroke-linecap="round"/></g>`;
    const bas = ech ? h - pad - (h - 2 * pad - (31 + 33.5 * .27) * k) / 2 : h - pad - (h - 2 * pad - 18.4 * k) / 2;
    return `<g transform="translate(${R(w / 2 + 52 * u)} ${R(bas - 622 * u)})">${s}</g>`;
  }
  // Chiffon plié en quatre, posé en biais (environ 22 × 11,5 cm plié) ; dessiné en millimètres
  function drawChiffon(o, { w, h, pad = 6, ech = false }) {
    const k = ech ? Math.min((w - 2 * pad) / (24 + 33.5 * .37), (h - 2 * pad) / (31 + 33.5 * .27 + .8)) : Math.min((w - 2 * pad) / 25, (h - 2 * pad) / 23), u = k / 10, R = v => Math.round(v * 100) / 100, p = s => s.replace(/-?(?:\d*\.)?\d+/g, v => R(v * u)), e = v => R(Math.max(.3, v * u));
    // une épaisseur de tissu : côtés un peu irréguliers, coins doux ; d = débord du bout ouvert
    const pli = (d, v = 1) => p(`M2 ${v}C40 ${-1.5 * v} 78 ${2.6 * v} 118 ${.6 * v}S190 ${-1.4 * v} ${218 + d} ${1.2 * v}Q${220 + d} 1.5 ${220 + d} 4C${218.4 + d} 34 ${222.5 + d} 62 ${220 + d} 88S${221.5 + d} 108 ${220 + d} 113Q${219.5 + d} 115 ${217 + d} 115C172 ${115 + 1.8 * v} 140 ${115 - 2 * v} 98 ${115 + v}S36 ${115 - 1.6 * v} 3 115.5Q.5 115.5 .4 113C-1.6 84 2.2 52 .4 26S0 6 .4 3Q.6 1.2 2 ${v}Z`);
    let g = 11; const al = () => (g = g * 16807 % 2147483647) / 2147483647, poil = ['', '']; for (let i = 0; i < (ech ? 500 : 1500); i++) { const x = 4 + al() * 210, y = 4 + al() * 106, a = .7 + al() * .5, l = .8 + al() * 1.7; poil[i % 2] += `M${R(x * u)} ${R(y * u)}l${R(Math.cos(a) * l * u)} ${R(Math.sin(a) * l * u)}`; }
    const deg = (id, x2, y2, ...s) => `<linearGradient id="c-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s.map(([a, c, q = 1]) => `<stop offset="${a}" stop-color="${c}" stop-opacity="${q}"/>`).join('')}</linearGradient>`;
    let s = `<defs>${deg('a', 1, .4, [0, '#b5aba6'], [.35, '#aba19b'], [.7, '#a69c96'], [1, '#9c918b'])}${deg('b', 0, 1, [0, '#fff', .14], [.03, '#fff', 0], [.95, '#3a322e', 0], [1, '#3a322e', .24])}${deg('c', 1, 0, [0, '#3a322e', .16], [.012, '#3a322e', 0], [.485, '#3a322e', 0], [.496, '#3a322e', .16], [.504, '#fff', .2], [.52, '#fff', 0], [.8, '#fff', .04], [1, '#3a322e', .05])}</defs>`;
    for (let i = 0; i < 6; i++) s += `<path d="${pli(3)}" transform="translate(${R(4 * u)} ${R(6 * u)})" fill="#17181a" fill-opacity=".045" stroke="#17181a" stroke-opacity=".03" stroke-width="${R((1 + i * 3) * u)}" stroke-linejoin="round"/>`;
    // les épaisseurs du dessous dépassent un peu, chacune à sa façon
    [[9, 2.6, 3.2, .9, -1.2, '#7d736e'], [3, .4, 2.6, -.5, .8, '#968b85'], [6.5, 1, 1.2, .35, -.7, '#8d827c']].forEach(([d, x, y, a, v, c]) => { s += `<path d="${pli(d, v)}" transform="translate(${R(x * u)} ${R(y * u)}) rotate(${a})" fill="${c}" stroke="#4d4541" stroke-opacity=".38" stroke-width="${e(.5)}"/>`; });
    s += `<path d="${pli(0)}" transform="translate(${R(.8 * u)} ${R(1 * u)})" fill="#3a322e" fill-opacity=".28"/><path d="${pli(0)}" fill="url(#c-a)"/>`;
    // taches douces de la peau du tissu, puis duvet très fin
    for (let i = 0; i < 16; i++) { const x = 22 + al() * 176, y = 16 + al() * 82; for (const q of [1, .62, .3]) s += `<ellipse cx="${R(x * u)}" cy="${R(y * u)}" rx="${R((9 + i % 5 * 3) * q * u)}" ry="${R((7 + i % 4 * 2) * q * u)}" fill="${i % 2 ? '#fff' : '#3a322e'}" fill-opacity=".011"/>`; }
    s += `<path d="${poil[0]}" stroke="#5f554f" stroke-opacity=".2" stroke-width="${e(.35)}"/><path d="${poil[1]}" stroke="#efe8e3" stroke-opacity=".2" stroke-width="${e(.35)}"/><path d="${pli(0)}" fill="url(#c-c)"/><path d="${pli(0)}" fill="url(#c-b)" stroke="#5c534e" stroke-opacity=".3" stroke-width="${e(.4)}"/>`;
    const bas = ech ? h - pad - (h - 2 * pad - (31 + 33.5 * .27) * k) / 2 : h - pad - (h - 2 * pad - 22.4 * k) / 2;
    return `<g transform="translate(${R(w / 2 - 57 * u)} ${R(bas - 226 * u)}) rotate(35)">${s}</g>`;
  }
  // Dessins à la même échelle : où commence l'objet, pour ne pas laisser de vide au-dessus des petits
  function hautObjet(o, { w, h, pad = 6 }) { const k = Math.min((w - 2 * pad) / (24 + 33.5 * .37), (h - 2 * pad) / (31 + 33.5 * .27 + .8)), cm = o.type === 'verre' ? 21.4 : o.type === 'chiffon' ? 22.8 : o.type === 'nuancier' ? 18.6 : o.type === 'feutre' ? (o.haut === 20 ? 19 : 9.5) + 1 + 32.2 * .27 : (o.n === 2 ? 13.5 : 31) + 33.5 * .27; return Math.max(0, Math.floor(h - pad - (h - 2 * pad - (31 + 33.5 * .27) * k) / 2 - cm * k - pad)); }
  function drawObjet(o, opt) { if (o.type === 'verre') return drawVerre(o, opt); if (o.type === 'chiffon') return drawChiffon(o, opt); if (o.type === 'nuancier') return drawNuancier(o, opt); return o.type === 'feutre' ? drawFeutre(o, opt) : drawTiroirs(o, opt); }
  function drawTiroirs(o, { w, h, pad = 6, ech = false }) {
    // le 2 tiroirs a les mêmes tiroirs que le 5, dans un caisson bas ; ech : tous à la même échelle, posés au même niveau
    const W = 24, H = o.n === 2 ? 13.5 : 31, D = 33.5, HR = ech ? 31 : H, dx = D * .37, dy = D * .27, q = .07, k = Math.min((w - 2 * pad) / (W + dx), (h - 2 * pad) / (HR + dy + .8)), R = v => Math.round(v * 100) / 100, dark = o.col === 'Noir', hex = OBJ[o.col] || COLORS[o.col][0], u = 'o-' + (dark ? 'n' : o.col.replace(/\W/g, ''));
    const rvb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), ton = t => `rgb(${rvb.map(v => Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t)))})`, clair = rvb[0] * .3 + rvb[1] * .59 + rvb[2] * .11;
    // (x, y, z) en cm : x à droite, y vers le haut, z vers le fond
    const P = (x, y, z = 0) => { const t = z / D; return [(x + t * (dx + (W - x) * q)) * k, (-y - t * (dy + (H - y) * q)) * k]; }, pt = a => `${R(a[0])} ${R(a[1])}`, poly = l => 'M' + l.map(pt).join('L') + 'Z';
    const lin = (id, x2, y2, ...s) => `<linearGradient id="${u}${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s.map(([a, c]) => `<stop offset="${a}" stop-color="${c}"/>`).join('')}</linearGradient>`;
    const T = dark ? { top: ['#6b6e71', '#4b4e51'], side: ['#3c3f42', '#2a2c2f', '#1d1f21'], f: ['#37393c', '#2a2c2f', '#232527'], gap: '#08090a', line: '#0d0e0f', hi: ['#8b8e91', .55], lip: ['#7d8084', .5], hole: ['#050506', '#131415'] }
      : !OBJ[o.col] ? { top: [ton(clair > 200 ? .7 : .3), ton(clair > 200 ? .3 : .14)], side: [ton(-.2), ton(-.26), ton(-.32)], f: [ton(.09), ton(0), ton(-.07)], gap: clair > 200 ? '#5c5e5c' : ton(-.8), line: ton(-.5), hi: ['#ffffff', clair > 200 ? .8 : .42], lip: ['#ffffff', clair > 200 ? .7 : .34], hole: clair > 200 ? ['#4a4d4b', '#6d716e'] : [ton(-.88), ton(-.7)] }
      : { top: ['#efefed', '#e0e1df'], side: ['#b6b8b6', '#a8aaa8', '#9a9c9a'], f: ['#dbdcda', '#cfd0ce', '#c6c7c5'], gap: '#5c5e5c', line: '#7c7e7c', hi: ['#ffffff', .8], lip: ['#ffffff', .7], hole: ['#4a4d4b', '#6d716e'] };
    const line = (a, b, c, wd, op = 1) => `<path d="M${pt(a)}L${pt(b)}" stroke="${c}" stroke-width="${R(Math.max(.35, wd * k))}"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>`;
    let s = `<defs>${lin('t', 1, .4, [0, T.top[0]], [1, T.top[1]])}${lin('s', 1, .25, [0, T.side[0]], [.55, T.side[1]], [1, T.side[2]])}${lin('f', .35, 1, [0, T.f[0]], [.5, T.f[1]], [1, T.f[2]])}${lin('h', 0, 1, [0, T.hole[0]], [1, T.hole[1]])}<linearGradient id="${u}r" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fff" stop-opacity="${dark ? .05 : .1}"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${dark ? .16 : .06}"/></linearGradient></defs>`;
    const sol = poly([P(0, -.3), P(W, -.3), P(W, -.3, D), P(0, -.3, D)]);
    s += Array.from({ length: 9 }, (_, i) => `<path d="${sol}" stroke="#17181a" stroke-opacity="${(.05 - i * .0045).toFixed(3)}" stroke-width="${R((.5 + i * .85) * k)}" stroke-linejoin="round"/>`).join('') + `<path d="${sol}" fill="#17181a" fill-opacity=".25"/>`;
    s += `<path d="${poly([P(0, H), P(W, H), P(W, H, D), P(0, H, D)])}" fill="url(#${u}t)"/><path d="${poly([P(W, 0), P(W, H), P(W, H, D), P(W, 0, D)])}" fill="url(#${u}s)"/><path d="${poly([P(0, 0), P(W, 0), P(W, H), P(0, H)])}" fill="${hex}"/><path d="${poly([P(0, 0), P(W, 0), P(W, H), P(0, H)])}" fill="url(#${u}f)"/>`;
    // rainures, sur le dessus et le côté
    for (const z of [5.4, 28.4]) s += line(P(0, H, z + .28), P(W, H, z + .28), T.hi[0], .16, T.hi[1]) + line(P(W, H, z + .28), P(W, 0, z + .28), T.hi[0], .16, T.hi[1] * .5) + line(P(0, H, z), P(W, H, z), T.line, .26) + line(P(W, H, z), P(W, 0, z), T.line, .26);
    // tiroirs dans leur cadre
    const c = .7, g = o.n > 5 ? .2 : .24, ih = H - 2 * c, dh = (ih - g * (o.n + 1)) / o.n;
    s += `<path d="${poly([P(c, c), P(W - c, c), P(W - c, H - c), P(c, H - c)])}" fill="${T.gap}"/>`;
    for (let i = 0; i < o.n; i++) { const y0 = c + g + i * (dh + g), y1 = y0 + dh * (o.ouvert ? .54 : 1), x0 = c + g, x1 = W - c - g, m = W / 2, a = o.ouvert ? 1.95 : 2.35, b = o.ouvert ? 1.6 : 1.45, e = o.ouvert ? (y1 - y0) * .82 : Math.min(1.85, dh * .62), v = .55;
      // façade ouverte : basse, en deux volets ; au-dessus, on voit le fond du tiroir dans l'ombre
      if (o.ouvert) s += `<path d="${poly([P(x0, y0), P(x1, y0), P(x1, y0 + dh), P(x0, y0 + dh)])}" fill="url(#${u}h)"/><path d="${poly([P(x0 + .5, y1), P(x1 - .5, y1), P(x1 - 1.4, y1 + dh * .13), P(x0 + 1.4, y1 + dh * .13)])}" fill="${hex}" fill-opacity=".3"/>`;
      // fermé : encoche en demi-lune aux lèvres adoucies (photo usm.com) ; ouvert : un creux droit entre deux volets
      const L = (x, y) => pt(P(x, y)), q = .28, bas = `M${L(x0 + q, y0)}Q${L(x0, y0)} ${L(x0, y0 + q)}L${L(x0, y1 - q)}Q${L(x0, y1)} ${L(x0 + q, y1)}L`, fin = `L${L(x1 - q, y1)}Q${L(x1, y1)} ${L(x1, y1 - q)}L${L(x1, y0 + q)}Q${L(x1, y0)} ${L(x1 - q, y0)}Z`;
      const lune = o.ouvert ? `${L(m - a - .25, y1)}Q${L(m - a, y1)} ${L(m - a + .12, y1 - .3)}L${L(m - b - .15, y1 - e + v * .7)}Q${L(m - b, y1 - e)} ${L(m - b + v, y1 - e)}L${L(m + b - v, y1 - e)}Q${L(m + b, y1 - e)} ${L(m + b + .15, y1 - e + v * .7)}L${L(m + a - .12, y1 - .3)}Q${L(m + a, y1)} ${L(m + a + .25, y1)}`
        : `${L(m - 2.15, y1)}C${L(m - 1.72, y1)} ${L(m - 1.62, y1 - .16)} ${L(m - 1.56, y1 - .48)}C${L(m - 1.4, y1 - e * .84)} ${L(m - .78, y1 - e)} ${L(m, y1 - e)}C${L(m + .78, y1 - e)} ${L(m + 1.4, y1 - e * .84)} ${L(m + 1.56, y1 - .48)}C${L(m + 1.62, y1 - .16)} ${L(m + 1.72, y1)} ${L(m + 2.15, y1)}`;
      const d = bas + lune + fin, trou = `M${lune}L${L(m + 2.2, y1 + g * .5)}L${L(m - 2.2, y1 + g * .5)}Z`, trait = Math.max(.35, .13 * k);
      s += `<path d="${o.ouvert ? poly([P(m - a - .3, y1 + .05), P(m + a + .3, y1 + .05), P(m + a, y1 - e - .1), P(m - a, y1 - e - .1)]) : trou}" fill="url(#${u}h)"/><path d="${d}" fill="${hex}"/><path d="${d}" fill="url(#${u}f)"/><path d="${d}" fill="url(#${u}r)"/>`
        // l'épaisseur de la tôle prend la lumière : le long du bord haut et au creux de la lune
        + `<path d="M${L(x0 + q, y1 - .06)}L${lune}L${L(x1 - q, y1 - .06)}" stroke="${T.lip[0]}" stroke-opacity="${T.lip[1]}" stroke-width="${R(trait)}" stroke-linejoin="round"/>` + line(P(x0 + q, y0 + .06), P(x1 - q, y0 + .06), '#000', .12, dark ? .35 : .13); }
    // l'ombre du cadre tombe sur le haut des tiroirs et à gauche
    s += `<path d="${poly([P(c, H - c), P(W - c, H - c), P(W - c, H - c - .7), P(c + .5, H - c - .7), P(c + .5, c), P(c, c)])}" fill="#000" fill-opacity="${dark ? .22 : .07}"/>`;
    // arêtes : la lumière accroche le haut et l'angle
    s += line(P(0, H), P(W, H), T.hi[0], .2, T.hi[1]) + line(P(W, H), P(W, 0), T.hi[0], .16, T.hi[1] * .7) + line(P(W, H), P(W, H, D), T.hi[0], .14, T.hi[1] * .6);
    const gw = (W + dx) * k, gh = (HR + dy) * k;
    return `<g transform="translate(${R((w - gw) / 2)} ${R(h - pad - (h - 2 * pad - gh) / 2)})">${s}</g>`;
  }

  // Manque pour une liste de pièces, avec un stock donné
  const lacking = (need, have) => { const o = {}; for (const i in need) { const m = need[i] - Math.max(0, have[i] || 0); if (m > 0) o[i] = m; } return o; };
  // Mécanisme des portes abattantes (jeu de 2 bras à ressort) : un par porte, dans les meubles montés seulement ; les projets ne le réclament pas.
  // Une porte coulissante ou escamotable n'en a pas
  const MECA = 's|mecanisme-abattante', abattantes = parts => Math.max(0, Object.keys(parts).filter(i => /^p\|.*\|porte$/.test(i) && COLORS[i.split('|')[1]]).reduce((n, i) => n + parts[i], 0) - (parts['s|fixation-coulissante'] || 0));
  const calcMeuble = pl => { const o = calc(pl), n = abattantes(o); if (n) o[MECA] = n; return o; };
  // Le dessin passe de « avant » à « apres » : ce qui change dans la liste, sans toucher aux ajustements faits à la main
  // Un plateau posé sur le dessin peut déjà être dans la liste (les anciens dessins ne les montraient pas) : on ne le compte pas deux fois
  const ecart = (i, parts, a, b) => { const n = (b[i] || 0) - (a[i] || 0); return n > 0 && /(plateau|tablette)$/.test(i) ? Math.max(0, n - Math.max(0, (parts[i] || 0) - (a[i] || 0))) : n; };
  function suivre(parts, avant, apres, pieds = true, meuble) {
    const cp = meuble ? calcMeuble : calc, a = cp(avant), b = cp(apres), d = {}, autres = i => i === 's|pied' ? ['s|pied-angle'] : /^t\|\d+\|$/.test(i) ? [i + 'trou'] : /^p/.test(i) ? Object.keys(parts).filter(j => j !== i && j.split('|').slice(0, 4).join() === i.split('|').slice(0, 4).join() && !/porte|plateau|tablette|tiroir|serre/.test(j)) : [];
    for (const i of new Set([...Object.keys(a), ...Object.keys(b)])) { if (/^s\|(pied|roulette|roulette-frein)$/.test(i) && !pieds) continue; let n = ecart(i, parts, a, b); if (!n) continue;
      if (n > 0) { d[i] = (d[i] || 0) + n; continue; }
      for (const j of [i, ...autres(i)]) { const q = Math.min(-n, (parts[j] || 0) + Math.min(0, d[j] || 0)); if (q > 0) { d[j] = (d[j] || 0) - q; n += q; } } }
    return Object.fromEntries(Object.entries(d).filter(([, n]) => n));
  }
  // Écarts entre la liste de pièces et ce que le dessin demande : [pièce, liste, dessin]. Un tube fendu vaut un tube ; les pieds
  // (l'image suit déjà la liste) et ce qui ne se dessine pas ne comptent pas. « type » : bon nombre de panneaux, mais pas le bon type
  function ecarts(parts, plan, meuble) {
    const r = { nombre: [], type: [] }, L = {}, D = {}, seul = /^a\||\|serre-livres$|^s\|(pied|pied-angle|roulette|roulette-frein|connecteur-boule)$/;
    for (const [o, src] of [[L, parts], [D, (meuble ? calcMeuble : calc)(plan)]]) for (const i in src) if (src[i] && !seul.test(i)) { const j = i.replace(/^(t\|\d+\|)trou$/, '$1').replace(/\|abîmé$/, '|'); o[j] = (o[j] || 0) + src[i]; }
    const mur = i => i[0] === 'p' && !/\|(porte|plateau|tablette|tiroir)[^|]*$/.test(i), groupe = i => i.split('|').slice(0, 4).join('|') + '|', tous = sorted([...new Set([...Object.keys(L), ...Object.keys(D)])]);
    for (const i of tous) { if (!mur(i)) { if ((L[i] || 0) !== (D[i] || 0)) r.nombre.push([i, L[i] || 0, D[i] || 0]); continue; }
      // chaque type garde sa ligne ; « type » seulement quand le total de cette taille est bon
      const g = groupe(i), t = o => tous.filter(j => mur(j) && groupe(j) === g).reduce((a, j) => a + (o[j] || 0), 0), bon = t(L) === t(D);
      if ((L[i] || 0) !== (D[i] || 0) && (!bon || i !== g)) r[bon ? 'type' : 'nombre'].push([i, L[i] || 0, D[i] || 0]); }
    return r;
  }
  const partsOf = p => p.fixe || (p.plan ? calc(p.plan) : {});
  // Les projets se servent dans l'ordre : le stock vu par un projet est ce que laissent les précédents
  // Tout ce qui manque aux projets, réuni : { pièce: { n, pour: [[projet, nombre]] } }
  function manques(S) { const o = {}; for (const p of S.projets) { const l = projectState(S, p.id).lack; for (const i in l) if (l[i] > 0) { const x = o[i] ||= { n: 0, pour: [] }; x.n += l[i]; x.pour.push([p.nom, l[i]]); } } return o; }
  // Pièces reçues : elles comblent d'abord les projets, le reste est retiré de ce qu'on cherchait en plus
  function recu(S, l) { const avant = manques(S), libre = { ...S.libre }, plus = { ...S.cherche }, tot = {}; for (const r of l) { libre[r.id] = (libre[r.id] || 0) + r.n; tot[r.id] = (tot[r.id] || 0) + r.n; }
    const apres = manques({ ...S, libre }); for (const i in tot) if (plus[i]) { plus[i] -= Math.max(0, tot[i] - ((avant[i]?.n || 0) - (apres[i]?.n || 0))); if (!(plus[i] > 0)) delete plus[i]; } return { libre, cherche: plus }; }
  // Le stock tel que le trouve un projet : chaque projet d'avant y remet les meubles qu'il démonte (une seule fois), puis prend ses pièces.
  // sans id : ce qui reste après tous les projets. pris = meubles déjà démontés par un projet d'avant
  function dispo(S, id) {
    let have = { ...S.libre }; const pris = new Set(), before = [];
    for (const p of S.projets) {
      const sans = have; for (const m of S.meubles) if ((p.demonte || []).includes(m.id) && !pris.has(m.id)) { have = add(have, m.parts); if (p.id !== id) pris.add(m.id); }
      if (p.id === id) return { sans, have, before, pris };
      const need = partsOf(p); have = add(have, {}); for (const i in need) have[i] = Math.max(0, (have[i] || 0) - need[i]);
      before.push(p.nom);
    }
    return { sans: have, have, before, pris };
  }
  function projectState(S, id) {
    const p = S.projets.find(x => x.id === id); if (!p) return null; const need = partsOf(p), d = dispo(S, id);
    let la = { ...S.libre }; for (const m of S.meubles) if ((p.demonte || []).includes(m.id)) la = add(la, m.parts);
    // attend : pièces qui ne seront là qu'une fois un autre projet monté (il démonte le meuble qui les contient)
    return { need, lack: lacking(need, d.have), lack0: lacking(need, d.sans), before: d.before, pris: d.pris, attend: lacking(need, la) };
  }
  const where = (S, id) => S.meubles.filter(m => m.parts[id]).map(m => [m.nom, m.parts[id]]);
  const total = (S, id) => (S.libre[id] || 0) + where(S, id).reduce((a, w) => a + w[1], 0);

  // Projets déjà enregistrés qui se serviraient avant celui-ci dans les mêmes pièces
  const rivals = (S, p) => { const T = { ...S, projets: [...S.projets, p] }, st = projectState(T, p.id); return sum(st.lack) > sum(projectState({ ...S, projets: [p] }, p.id).lack) ? st.before.filter((_, i) => { const q = partsOf(S.projets[i]); return Object.keys(st.lack).some(k => q[k]); }) : []; };
  /* ---------- Que monter avec le stock ? ----------
     On essaie toutes les formes dont on a les tubes, puis on habille les meilleures : dessus et tablettes d'abord,
     côtés, fonds, portes ; une rangée est toujours d'une seule couleur, et un meuble en a deux au maximum. */
  const TYPES = { tele: 'Meuble télé', basse: 'Table basse', console: 'Console', biblio: 'Bibliothèque', etagere: 'Petite étagère', chevet: 'Chevet', rangement: 'Casier' };
  const typeOf = (W, D, H) => H >= 105 ? 'biblio' : H >= 62 ? (W >= 66 ? 'console' : 'etagere') : W >= 100 ? 'tele' : H <= 42 && W >= 66 ? 'basse' : W <= 50 && H >= 35 ? 'chevet' : 'rangement';
  // Pièces qui peuvent en remplacer une autre : tube fendu, pied d'angle (un plateau coulissant ne remplace pas un panneau)
  const spare = i => i[0] === 't' ? i + 'trou' : i === 's|pied' ? 's|pied-angle' : '';
  function fit(need, stock) {
    const left = { ...stock }, parts = {}, lack = {}, use = (i, n) => { const k = Math.min(n, Math.max(0, left[i] || 0)); if (k) { left[i] -= k; parts[i] = (parts[i] || 0) + k; } return n - k; };
    const rest = Object.entries(need).map(([i, n]) => [i, use(i, n)]);   // chaque pièce exacte d'abord, les remplaçantes ensuite
    for (const [i, n] of rest) { let r = n; if (r && spare(i)) r = use(spare(i), r); if (r) { lack[i] = r; parts[i] = (parts[i] || 0) + r; } }
    return { parts, lack, miss: sum(lack), left: clean(left) };
  }
  function dress(shape, main, stock) {
    const { cols, rows, D } = shape, n = rows.length, C1 = cols.length, st = {}, faces = {}, used = new Set();
    for (const i in stock) if (i[0] === 'p') st[i] = (st[i] || 0) + stock[i];
    const all = Object.keys(COLORS).filter(c => c !== main), full = { cols, rows, D, faces };
    const palette = free => [main, ...all].filter(c => free || c === main || used.has(c) || used.size < 2);
    const put = (keys, vars, free) => { for (const v of vars) for (const c of palette(free)) { const q = {}; for (const k of keys) { faces[k] = c + (v ? '|' + v : ''); const id = faceId(full, k); q[id] = (q[id] || 0) + 1; }
      if (Object.keys(q).every(id => (st[id] || 0) >= q[id])) { for (const id in q) st[id] -= q[id]; used.add(c); return true; } }
      for (const k of keys) delete faces[k]; return false; };
    const X = [...cols.keys()], level = l => { const ks = X.map(c => `h:${c}:${l}`); if (!put(ks, [''], true) && !put(ks, ['troué'], true)) for (const k of ks) if (!put([k], [''], true)) { faces[k] = main; used.add(main); } };
    level(n); level(0); for (let l = 1; l < n; l++) level(l);
    let sides = 0, backs = 0, doors = 0; const S1 = [], B1 = [], M1 = [];
    for (let r = 0; r < n; r++) {
      if (rows[r] > 50) continue;   // grande hauteur : on laisse ouvert, comme une penderie
      if (put([`v:0:${r}`, `v:${C1}:${r}`], ['', 'troué'])) { sides++; S1[r] = 1; }
      let m = 1; for (let x = 1; x < C1; x++) if (!put([`v:${x}:${r}`], ['intérieur'])) m = 0; M1[r] = m;   // sans panneau intérieur, on laisse ouvert
      if (put(X.map(c => `b:${c}:${r}`), ['', 'troué'])) { backs++; B1[r] = 1; } }
    for (let r = 0; r < n; r++) if (S1[r] && B1[r] && M1[r] && cols.every(w => doorOk(w, rows[r])) && put(X.map(c => `f:${c}:${r}`), ['porte'])) doors += C1;
    return { plan: { cols: [...cols], rows: [...rows], D, off: {}, hide: [], faces }, sides: sides / n, backs: backs / n, doors, tints: used.size };
  }
  function shapes(have, { W: mW = 999, H: mH = 999, D: mD = 999 } = {}, most) {
    const sup = TUBES.map(l => (have[`t|${l}|`] || 0) + (have[`t|${l}|trou`] || 0)), ix = Object.fromEntries(TUBES.map((l, i) => [l / 10, i])), lens = TUBES.map(l => l / 10).filter(l => sup[ix[l]]);
    const pan = {}; for (const i in have) { const p = parse(i); if (p.fam === 'p' && COLORS[p.col] && (!p.v || p.v === 'troué')) pan[p.a + '|' + p.b] = (pan[p.a + '|' + p.b] || 0) + have[i]; }
    const ws = lens.filter(l => l >= 25), hs = lens, colsL = [], rowsL = [];
    for (const a of ws) { colsL.push([a], [a, a], [a, a, a]); for (const b of ws) if (b < a) colsL.push([a, b], [b, a, b], [a, b, a]); }
    const grow = (r, i) => { if (r.length) rowsL.push(r); if (r.length < 5) for (let k = i; k < hs.length; k++) { const h = hs[k]; if (h > 50 && r.length || h <= 15 && (r.at(-1) <= 15)) continue; grow([...r, h], k); } };
    grow([], 0); for (const h of [75, 66]) if (sup[ix[h]]) for (const r of rowsL.filter(r => r.length < 4 && r[0] <= 50 && r.reduce((a, b) => a + b, 0) >= 17)) rowsL.push([...r, h]);   // grande hauteur en haut
    const boules = have['s|boule'] || 0, out = [], need = new Int16Array(TUBES.length);
    for (const D of [50, 39.5, 35, 25]) { if (D + BOUT > mD + .01 || !sup[ix[D]]) continue;
      for (const cols of colsL) { const W = cols.reduce((a, b) => a + b, 0), C1 = cols.length; if (W + BOUT > mW + .01 || W < D * .7 && D > 35) continue;
        const dim = {}; for (const w of cols) { const k = Math.min(w, D) + '|' + Math.max(w, D); dim[k] = (dim[k] || 0) + 1; }
        if (Object.keys(dim).some(k => !pan[k])) continue;
        for (const rows of rowsL) { const n = rows.length, H = rows.reduce((a, b) => a + b, 0); if (H + BOUT + PIED > mH + .01 || H < 17 || H > 5.7 * Math.min(D, W)) continue;
          let miss = Math.max(0, 2 * (C1 + 1) * (n + 1) - boules); if (miss > most) continue;
          for (const k in dim) miss += Math.max(0, dim[k] * (n + 1) - pan[k]); if (miss > most) continue;
          need.fill(0); for (const w of cols) need[ix[w]] += 2 * (n + 1); need[ix[D]] += (C1 + 1) * (n + 1); for (const h of rows) need[ix[h]] += 2 * (C1 + 1);
          for (let i = 0; i < need.length && miss <= most; i++) if (need[i] > sup[i]) miss += need[i] - sup[i];
          if (miss > most) continue;
          const kinds = new Set(rows).size, mixed = new Set(cols).size - 1, odd = [...cols, ...rows].filter(x => [39.5, 27.5, 66, 20, 15, 10].includes(x)).length;
          out.push({ cols, rows, D, W, H, miss, type: typeOf(W, D, H), q: 3 * Math.log2(W * D * H / 1000) - mixed * 1.5 - Math.max(0, kinds - 2) * 2 - odd * .7 - miss * 2.5 }); } } }
    return out;
  }
  const mains = have => { const o = {}; for (const i in have) { const p = parse(i); if (p.fam === 'p' && !p.v && COLORS[p.col]) o[p.col] = (o[p.col] || 0) + have[i]; } return Object.keys(o).filter(c => o[c]).sort((a, b) => o[b] - o[a]); };
  const finish = (sh, main, have) => { const d = dress(sh, main, have), f = fit(calc(d.plan), have);
    return { plan: d.plan, ...f, type: sh.type, W: sh.W, D: sh.D, H: sh.H, main, doors: d.doors, q0: sh.q, score: sh.q + sh.miss * 2.5 + 4 * d.sides + 4 * d.backs + 1.6 * Math.min(3, d.doors) - Math.max(0, d.tints - 2) * 3 - (d.tints > 1 ? .5 : 0) - f.miss * 2.5 }; };
  // Meilleures idées par type de meuble, sans deux fois presque le même format
  function suggest(have, { max, most = 3, per = 8 } = {}) {
    const by = {}, cols = mains(have).slice(0, 5); for (const s of shapes(have, max, most)) (by[s.type] ||= []).push(s);
    const list = [], near = [];
    for (const t in by) { by[t].sort((a, b) => b.q - a.q); const ok = by[t].filter(s => !s.miss).slice(0, 36), no = by[t].filter(s => s.miss).slice(0, 24), got = [];
      for (const s of [...ok, ...no]) { let best = null; for (const c of cols) { const r = finish(s, c, have); if (r.miss <= most && (!best || r.score > best.score)) best = r; if (s.miss) break; } if (best) (got.push(best), best.miss && near.push(best)); }
      got.sort((a, b) => (a.miss > 0) - (b.miss > 0) || b.score - a.score);
      const kept = []; for (const g of got) { if (kept.length >= per) break; if (!kept.some(k => k.D === g.D && Math.abs(k.W - g.W) < 12 && Math.abs(k.H - g.H) < 12)) kept.push(g); }
      // une proposition sur trois en couleur, quand le stock le permet
      kept.forEach((k, i) => { if (i % 3 !== 1 || k.miss) return; const v = versions(k, have).filter(x => !x.miss && x.main !== k.main && x.score > k.score - k.q0 - 5)[0]; if (v) kept[i] = { ...v, score: k.score }; });
      list.push(...kept); }
    // la pièce qui, seule, débloquerait le plus de formats pour le moins d'achats
    const m = {}; for (const g of near) { const k = Object.keys(g.lack); if (k.length === 1) (m[k[0]] ||= []).push(g); }
    let buy = null; for (const id in m) for (let n = 1; n <= most; n++) { const g = m[id].filter(x => x.lack[id] <= n), opens = new Set(g.map(x => `${x.W}|${x.D}|${x.H}`)).size, w = opens / (n + .5); if (opens && (!buy || w > buy.w)) buy = { id, n, opens, w, best: g.sort((a, b) => b.score - a.score)[0] }; }
    return { list, buy };
  }
  // « Tout » : les types à tour de rôle, le faisable d'abord
  function mix(list) { const g = {}; for (const i of list) (g[i.type] ||= []).push(i); const o = [], q = Object.values(g).sort((a, b) => b[0].score - a[0].score); for (let k = 0; o.length < list.length; k++) for (const l of q) if (l[k]) o.push(l[k]); return o.sort((a, b) => (a.miss > 0) - (b.miss > 0)); }
  // Même forme, autres couleurs possibles
  function versions(idea, have) { const seen = new Set(), o = []; for (const c of mains(have)) { const r = finish({ cols: idea.plan.cols, rows: idea.plan.rows, D: idea.D, W: idea.W, H: idea.H, type: idea.type, q: 0, miss: 0 }, c, have), k = JSON.stringify(r.plan.faces); if (r.miss > idea.miss || seen.has(k) || !Object.values(r.plan.faces).some(f => f.startsWith(c))) continue; seen.add(k); o.push(r); } return o; }
  // Plusieurs meubles en même temps : on prend chaque fois le meilleur meuble, plus ou moins gourmand, et on garde la série la plus réussie
  function clearOut(have, max, count = 4) {
    let win = null;
    for (const greed of [.1, -.12, -.3]) { let left = clean(have), val = 0; const o = [], had = {};
      for (let k = 0; k < count; k++) { const l = suggest(left, { max, most: 0, per: 5 }).list.filter(i => i.score > 17); if (!l.length) break;
        const w = i => i.score + sum(i.parts) * greed - (had[i.type] || 0) * 6, b = l.reduce((a, x) => w(x) > w(a) ? x : a); had[b.type] = (had[b.type] || 0) + 1; val += b.score - 8; o.push(b); left = b.left; }
      if (!win || val > win.val) win = { list: o, left, val }; }
    return win; }
  const newPlan = () => ({ cols: [75], rows: [35], D: 35, off: {}, hide: [], faces: { 'h:0:0': 'Blanc', 'h:0:1': 'Blanc', 'v:0:0': 'Blanc', 'v:1:0': 'Blanc', 'b:0:0': 'Blanc' } });
  const valid = d => d && d.v === 1 && d.libre && typeof d.libre === 'object' && Array.isArray(d.meubles) && Array.isArray(d.projets)
    && [...d.meubles, ...d.projets].every(m => m && typeof m === 'object') && [d.libre, ...d.meubles.map(m => m.parts), ...d.projets.filter(p => p.fixe != null).map(p => p.fixe)].every(o => o && typeof o === 'object' && Object.values(o).every(n => Number.isInteger(n) && n >= 0));
  // Nettoie des données venues d'un fichier ou du serveur : rien d'autre que des nombres et des noms attendus dans les dessins
  function tidy(d) {
    const id = s => /^[\w-]{1,40}$/.test(s), num = a => Array.isArray(a) && a.length <= 12 && a.every(n => typeof n === 'number' && n > 0 && n <= 300), face = v => typeof v === 'string' && (COLORS[v.split('|')[0]] || (SOFT[v.split('|')[0]] && [...MOTIFS, 'lisse'].includes(v.split('|')[1])) || v === VERRE || v === VERRE + '|porte' || v === VERRE + '|tablette') && /^[\p{L} ]+(\|[\p{L} ]*)?$/u.test(v), key = k => /^[a-z]:\d+:\d+(:\d)?$/.test(k);
    const sansRoues = ({ roues, ...p }) => ROUES.includes(roues) ? { ...p, roues } : p;
    const plan = p => p && num(p.cols) && p.cols.length && num(p.rows) && num([p.D]) ? { ...sansRoues(p), off: Object.fromEntries(Object.entries(p.off || {}).filter(([k]) => /^\d+:\d+$/.test(k))), hide: (Array.isArray(p.hide) ? p.hide : []).filter(k => typeof k === 'string' && key(k)), ...(p.tringles ? { tringles: (Array.isArray(p.tringles) ? p.tringles : []).filter(k => typeof k === 'string' && /^\d+:\d+$/.test(k)) } : {}), ...(p.pots ? { pots: Object.fromEntries(Object.entries(Object(p.pots)).filter(([k, v]) => /^\d+:\d+:\d$/.test(k) && Object.hasOwn(POTS, v))) } : {}), faces: Object.fromEntries(Object.entries(p.faces || {}).filter(([k, v]) => key(k) && face(v))) } : null;
    const seen = new Set(), fix = (l, k) => l.filter(x => x && typeof x === 'object').map((x, i) => { const o = { ...x, nom: String(x.nom ?? 'Sans nom').slice(0, 80) }; if (!id(x.id) || seen.has(x.id)) o.id = k + i + 'r' + seen.size; seen.add(o.id); if (x.plan) { const p = plan(x.plan); if (p) o.plan = p; else delete o.plan; } if (x.demonte) o.demonte = Array.isArray(x.demonte) ? x.demonte.filter(id) : []; return o; });
    return { ...d, meubles: fix(d.meubles, 'm'), projets: fix(d.projets, 'p'), ...(Array.isArray(d.futurs) ? { futurs: fix(d.futurs, 'z').filter(x => x.plan) } : {}), ...(d.cherche ? { cherche: Object.fromEntries(Object.entries(d.cherche).filter(([i, n]) => i.length < 90 && /^[tpsa]\|./.test(i) && Number.isInteger(n) && n > 0)) } : {}), journal: (Array.isArray(d.journal) ? d.journal : []).filter(j => j && j.t).slice(0, 100) };
  }
  return { entreDeux, cloisons, accorde, horsTout, inosCol, nomInos, SERRE, SERRES, serre, TIROIRS, estTiroir, tiroirsDe, hautTiroir, tailleDe, tiroirDe, reglette, MECA, abattantes, calcMeuble, estEscamote, tiroirs, plateauBas, estCoulisse, portes, POTS, potOk, potsDe, dessinPot, potDefs, ROUES, roulette, SOFT, MOTIFS, rainures, manques, recu, dispo, places, tringleOk, tringles, dedans, ecart, ecarts, VERRE, tint, ferrure, pots, suivre, hautObjet, BRAS, brasPose, sizes, panelOk, doorOk, faceOk, faceDim, objet, drawObjet, kind, tidy, badEdges, joints, noeuds, COLORS, TUBES, FENDUS, SMALL, fr, panelId, parse, name, add, clean, sum, sorted, cells, facesOf, edges, usedFaces, faceId, calc, dims, draw, lacking, partsOf, projectState, where, total, TYPES, fit, suggest, mix, versions, clearOut, rivals, newPlan, valid };
})();
if (typeof module !== 'undefined') module.exports = Core;
