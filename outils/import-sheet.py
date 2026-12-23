"""Convertit l'export .xlsx du Google Sheet en fichier à importer dans l'app.
Usage : python3 import-sheet.py export.xlsx inventaire.json"""
import json, re, sys
import openpyxl

wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
SMALL = {'Boule': 'boule', 'Conecteur': 'connecteur', 'Pieds': 'pied', 'Pieds Angle': 'pied-angle',
         'Conecteur boules': 'connecteur-boule', 'Support Penderie': 'support-penderie'}
SECT = {'Blanc (cm)': 'Blanc'}
COLORS = ['Blanc', 'Rouge', 'Marron', 'Gris clair', 'Gris foncé', 'Anthracite', 'Orange', 'Olive', 'Beige', 'Noir']

def ident(label, sec):
    """Nom de ligne + section -> identifiant de pièce ; None pour un titre de section."""
    if isinstance(label, float) or re.fullmatch(r'[\d.]+', str(label)): return f't|{int(float(label))}|'
    s = str(label).strip()
    if s in SMALL: return 's|' + SMALL[s]
    m = re.fullmatch(r'(\d+) trou', s)
    if m: return f't|{m[1]}|trou'
    m = re.fullmatch(r'(Porte |Plateau )?([\d,]+) [xX] ([\d,]+)( .*)?', s)
    if m and sec in COLORS:
        a, b = sorted(float(x.replace(',', '.')) for x in (m[2], m[3]))
        extra = (m[4] or '').strip().replace('(abimé)', 'abîmé')
        v = ' '.join(x for x in ((m[1] or '').strip().lower(), extra) if x).replace('porte abîmé', 'porte abîmée')
        return f'p|{sec}|{a:g}|{b:g}|{v}'
    return 'a|' + s + (f' {sec.lower()}' if s.startswith('Inos C4') else '')

def read(ws, cols, last):
    head = {c: ws.cell(6, c).value for c in cols}
    out = {h: {} for h in head.values()}
    sec = ''
    for r in range(8, last + 1):
        lab = ws.cell(r, 3).value
        if lab is None: continue
        s = str(lab).strip()
        if s in ('Tubes (mm)', 'Tubes', 'Goodies') or SECT.get(s, s) in COLORS:
            sec = SECT.get(s, s); continue
        i = ident(lab, sec)
        for c, h in head.items():
            n = ws.cell(r, c).value
            if h == 'Stock' or n: out[h][i] = int(n or 0)
    return out

D = wb['Détails']
stock = read(D, range(4, 20), 92)
libre = stock.pop('Stock')
projets = read(wb['Besoin Projet'], range(5, 8), 89)

# Contrôle : libre + meubles = colonne Total du tableau, ligne par ligne
sec, n = '', 0
for r in range(8, 93):
    lab = D.cell(r, 3).value
    if lab is None: continue
    s = str(lab).strip()
    if s in ('Tubes (mm)', 'Goodies') or SECT.get(s, s) in COLORS: sec = SECT.get(s, s); continue
    i = ident(lab, sec)
    tot = libre.get(i, 0) + sum(m.get(i, 0) for m in stock.values())
    assert tot == int(D.cell(r, 20).value or 0), (lab, sec, tot, D.cell(r, 20).value)
    n += 1
print(n, 'lignes vérifiées, totaux identiques au tableau')

W = 'Blanc'
def tower(w, d, rows, hor=(), back=(), left=(), right=(), front=(), porte=(), h=W, b=W, s=W, f=W):
    F = {}
    for l in hor: F[f'h:0:{l}'] = h
    for r in back: F[f'b:0:{r}'] = b
    for r in left: F[f'v:0:{r}'] = s
    for r in right: F[f'v:1:{r}'] = s
    for r in front: F[f'f:0:{r}'] = f
    for r in porte: F[f'f:0:{r}'] = f + '|porte'
    return dict(cols=[w], rows=list(rows), D=d, faces=F, off={}, hide=[])
P = {
 'Penderie double': tower(75, 35, [10, 35, 35, 50, 66], range(6), [1, 2], [2], [2], porte=[1]),
 'Penderie simple': tower(35, 35, [10, 35, 35, 50, 66], range(6), [2], [2], [2], porte=[1], b='Olive'),
 'Meuble cave': dict(cols=[75, 75], rows=[50], D=35, off={}, hide=[], faces={**{f'h:{c}:{l}': 'Gris clair' for c in (0, 1) for l in (0, 1)}, 'v:0:0': 'Rouge', 'v:2:0': 'Rouge'}),
 'Consol vinyle': tower(75, 35, [35, 35], range(3), [0, 1], [0, 1], [0, 1], porte=[0]),
 'Consol Entrée': tower(75, 35, [35, 35, 10], range(4), [0, 1], [0, 1], [0, 1], porte=[0, 1]),
 'Cache pot': tower(50, 35, [35], [0, 1], [0], front=[0], h='Rouge', b='Rouge', f='Rouge'),
 'Petit meuble entrée': tower(35, 35, [35, 35], range(3), [0, 1], [0, 1], [0, 1]),
 'Casier canapé': tower(75, 35, [35], [0, 1], [0], [0], [0], porte=[0]),
 'Cuisine': tower(50, 25, [25], [1], h='Orange'),
 'Plateau': tower(35, 35, [], [0], h='Marron'),
}
bureau = dict(cols=[35, 75], rows=[35, 17.5, 17.5], D=50, off={}, hide=['w:1:1:0', 'w:1:2:0'], faces={
 'h:0:0': W, 'h:0:1': W, 'h:0:2': W, 'h:0:3': W, 'h:1:3': W, 'b:0:0': W, 'b:0:1': W, 'b:0:2': W, 'b:1:2': W,
 'v:0:0': W, 'v:0:1': W, 'v:0:2': W, 'v:1:0': W, 'v:1:1': W, 'v:1:2': W, 'v:2:2': W, 'f:0:0': W + '|porte'})
NOM = {'Consol vinyle': 'Console vinyle', 'Consol Entrée': 'Console entrée'}
clean = lambda d: {k: v for k, v in d.items() if v}
data = dict(v=1, libre=libre,
 meubles=[dict(id=f'm{i}', nom=NOM.get(k, k), plan=P.get(k), parts=clean(v)) for i, (k, v) in enumerate(stock.items(), 1)],
 projets=[dict(id=f'p{i}', nom=k, plan=bureau if k == 'Bureau' else None, fixe=clean(v), demonte=[]) for i, (k, v) in enumerate(projets.items(), 1)],
 journal=[])
json.dump(data, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print(len(data['meubles']), 'meubles,', len(data['projets']), 'projets,', len(libre), 'types de pièces')
