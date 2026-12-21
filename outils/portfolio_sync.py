#!/usr/bin/env python3
"""Synchronise le dossier source du portfolio d'Axel avec le site (page axel.html).

    python3 outils/portfolio_sync.py            # applique les changements
    python3 outils/portfolio_sync.py --dry-run  # montre seulement ce qui a changé

Dossier source (par défaut ~/Desktop/ILG PORTFOLIO) :
    00 Vidéo d'ouverture/   la vidéo plein écran du haut (la 1re vidéo du dossier)
    01 Scène & festival/    une série = un dossier « NN Titre & suite »
        01 - A7403656.jpg   l'ordre des fichiers = l'ordre sur la page
        05 - X couleur.jpg  deux fichiers qui commencent pareil (« X ») et se suivent
        06 - X noir et blanc.jpg   = un duo côte à côte, légendé « Couleur » / « Noir et blanc »
        description.txt     la phrase sous le titre de la série (facultatif)
        legendes.txt        « fichier : légende », une par ligne, ex. le client d'une vidéo (facultatif)
    Photos : jpg, jpeg, png, heic, tif. Vidéos : mp4, mov.

Sortie : assets/portfolio/<série>/… (photos en 1000 / 2000 px de large, + 3000 px pour les horizontales,
jamais agrandies au-delà de l'original ; vidéos 720p, vidéo d'ouverture 1080p)
et pages/portfolio-data.js, lu par pages/axel.html. Seuls les fichiers nouveaux ou modifiés
sont recalculés ; ceux qui ne sont plus dans le dossier source sont retirés du site.
Outils macOS utilisés : sips, avconvert, qlmanage (aucune installation).
"""
import json, os, re, shutil, subprocess, sys, tempfile, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.expanduser('~/Desktop/ILG PORTFOLIO')
OUT = os.path.join(ROOT, 'assets', 'portfolio')
WEB = 'assets/portfolio'
DATA = os.path.join(ROOT, 'pages', 'portfolio-data.js')
MANIFEST = os.path.join(ROOT, 'outils', 'portfolio-sources.json')
IMG = {'.jpg', '.jpeg', '.png', '.heic', '.tif', '.tiff'}
VID = {'.mp4', '.mov', '.m4v'}
DRY = '--dry-run' in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith('--')]
if args:
    SRC = os.path.expanduser(args[0])


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-') or 'x'


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def size_of(path, video=False):
    if video:
        o = subprocess.run(['mdls', '-raw', '-name', 'kMDItemPixelWidth', '-name', 'kMDItemPixelHeight', path],
                           capture_output=True, text=True).stdout.split('\0')
        try:
            return int(o[0]), int(o[1])
        except (ValueError, IndexError):
            return 9, 16
    o = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path], capture_output=True, text=True).stdout
    w = int(re.search(r'pixelWidth: (\d+)', o).group(1)); h = int(re.search(r'pixelHeight: (\d+)', o).group(1))
    return w, h


# version de l'export : la changer recalcule tous les fichiers du site
EXPORT_V = 2
# largeurs exportées : suffixe → largeur visée (la 3000 px seulement pour les photos horizontales, affichées en pleine largeur)
SIZES = [('-m', 1000), ('', 2000), ('-xl', 3000)]


def widths_for(w, h):
    """Largeurs réellement exportées pour une photo de w × h (jamais plus que l'original)."""
    out = []
    for suf, tw in SIZES:
        if suf == '-xl' and (w <= h or w <= 2000):
            continue
        out.append((suf, min(tw, w)))
    return out


def export_image(src, dst, w, h):
    for suf, tw in widths_for(w, h):
        cmd = ['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '88' if suf == '-m' else '90']
        if tw < w:
            cmd += ['--resampleWidth', str(tw)]
        run(*cmd, src, '--out', dst + suf + '.jpg')


def export_video(src, dst, hd=False):
    run('avconvert', '-s', src, '-p', 'Preset1920x1080' if hd else 'Preset1280x720', '-o', dst + '.mp4', '--replace')
    tmp = tempfile.mkdtemp()
    try:
        run('qlmanage', '-t', '-s', '1920' if hd else '1280', '-o', tmp, dst + '.mp4')
        png = os.path.join(tmp, os.path.basename(dst) + '.mp4.png')
        run('sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '88', png, '--out', dst + '.jpg')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if not os.path.isdir(SRC):
    sys.exit(f'Dossier source introuvable : {SRC}')
old = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
new, report, keep = {}, [], set()
opening, series = None, []

for folder in sorted(os.listdir(SRC)):
    m = re.match(r'^(\d+)\s*[-–.]?\s*(.+)$', folder)
    path = os.path.join(SRC, folder)
    if not m or not os.path.isdir(path):
        continue
    num, title = int(m.group(1)), m.group(2).strip()
    sid = 'ouverture' if num == 0 else slug(title)
    desc_f = os.path.join(path, 'description.txt')
    desc = open(desc_f, encoding='utf-8').read().strip() if os.path.exists(desc_f) else ''
    # legendes.txt (facultatif) : une ligne « nom du fichier : légende », ex. « 0603.mp4 : Canoe Rapido »
    caps = {}
    cap_f = os.path.join(path, 'legendes.txt')
    if os.path.exists(cap_f):
        for line in open(cap_f, encoding='utf-8'):
            if ':' in line:
                k, v = line.split(':', 1)
                caps[unicodedata.normalize('NFC', os.path.splitext(k.strip())[0]).lower()] = v.strip()
    items = []
    for f in sorted(os.listdir(path)):
        stem, ext = os.path.splitext(f)
        ext = ext.lower()
        if ext not in IMG | VID or f.startswith('.'):
            continue
        name = re.sub(r'^\d+\s*[-–.]?\s*', '', stem).strip() or stem  # « 0603.mp4 » : le nom entier est un nombre, on le garde
        key = f'{sid}/{slug(name)}'
        src = os.path.join(path, f)
        st = os.stat(src)
        sig = [os.path.join(folder, f), st.st_size, int(st.st_mtime)]
        video = ext in VID
        dst = os.path.join(OUT, key)
        hd = video and num == 0  # la vidéo d'ouverture, affichée en grand, est exportée en 1080p
        if video:
            outs = [key + '.mp4', key + '.jpg']
        else:
            sw, sh = size_of(src)
            ws = widths_for(sw, sh)
            outs = [key + suf + '.jpg' for suf, _ in ws]
        o_ = old.get(key, {})
        fresh = o_.get('sig', [None, None, None])[1:] == sig[1:] and o_.get('hd', False) == hd and o_.get('v') == EXPORT_V and all(os.path.exists(os.path.join(OUT, o)) for o in outs)
        if not fresh:
            report.append(('modifié' if key in old else 'ajouté', sig[0]))
            if not DRY:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                export_video(src, dst, hd) if video else export_image(src, dst, sw, sh)
        elif old[key]['sig'][0] != sig[0]:
            report.append(('déplacé / renommé', f"{old[key]['sig'][0]} → {sig[0]}"))
        if not video:
            w, h = sw, sh
        elif DRY and not fresh:
            w, h = size_of(src, video)
        else:
            w, h = size_of(dst + '.jpg')  # pour une vidéo : son image d'aperçu, aux mêmes proportions
        r = round(w / h, 3)
        new[key] = {'sig': sig, 'r': r, 'v': EXPORT_V}
        if hd:
            new[key]['hd'] = True
        keep.update(outs)
        it = {'s': f'{WEB}/{key}', 'r': r, 'name': name}
        if video:
            it['v'] = 1
        else:
            it['w'] = [tw for _, tw in ws]  # largeurs réelles de -m, (base), -xl : pour le srcset
        c = caps.get(unicodedata.normalize('NFC', stem).lower())
        if c:
            it['c'] = c
        items.append(it)
    if num == 0:
        vids = [i for i in items if i.get('v')]
        if vids:
            opening = {'s': vids[0]['s'], 'cap': desc}
        continue
    if not items:
        continue
    # lignes : la 1re photo seule si elle est horizontale, puis on remplit jusqu'à ~2,2 de largeur ; les duos à part
    rows, cur, i = [], [], 0
    def flush():
        global cur
        if cur:
            rows.append({'it': cur}); cur = []
    while i < len(items):
        a = items[i]
        b = items[i + 1] if i + 1 < len(items) else None
        base = a['name'].split(' ')[0]
        if b and not a.get('v') and not b.get('v') and ' ' in a['name'] and b['name'].split(' ')[0] == base and ' ' in b['name']:
            flush()
            rows.append({'it': [a, b], 'duo': [a['name'][len(base):].strip().capitalize(), b['name'][len(base):].strip().capitalize()]})
            i += 2
            continue
        if not rows and not cur and a['r'] > 1:  # une photo horizontale ouvre la série en pleine largeur
            rows.append({'it': [a]}); i += 1; continue
        if cur and sum(x['r'] for x in cur) + a['r'] > 2.25:
            flush()
        cur.append(a); i += 1
    flush()
    # une photo verticale seule sur sa ligne serait immense : on la rattache à la ligne d'avant
    for k in range(len(rows) - 1, 0, -1):
        r = rows[k]
        if len(r['it']) == 1 and r['it'][0]['r'] < 1 and 'duo' not in rows[k - 1]:
            rows[k - 1]['it'] += r['it']; del rows[k]
    for r in rows:
        for x in r['it']:
            x.pop('name', None)
    parts = title.split('&', 1)
    series.append({'id': sid, 't': parts[0].strip(), 'em': ('& ' + parts[1].strip()) if len(parts) > 1 else '', 'd': desc, 'rows': rows})

for key in old:
    if key not in new:
        report.append(('retiré', old[key]['sig'][0]))

# fichiers du site qui ne correspondent plus à rien
stale = []
for dp, _, fs in os.walk(OUT):
    for f in fs:
        rel = os.path.relpath(os.path.join(dp, f), OUT)
        if rel not in keep:
            stale.append(rel)

print(f'Source : {SRC}')
print(f'{len(series)} séries, {sum(len(r["it"]) for s in series for r in s["rows"])} médias, vidéo d\'ouverture : {"oui" if opening else "non"}')
for k, v in report:
    print(f'  {k:18} {v}')
if not report:
    print('  aucun changement de fichier')
if stale:
    print(f'  {len(stale)} ancien(s) fichier(s) du site à supprimer')
if DRY:
    print('(--dry-run : rien n\'a été modifié)')
    sys.exit(0)

for rel in stale:
    os.remove(os.path.join(OUT, rel))
for dp, ds, fs in os.walk(OUT, topdown=False):
    if dp != OUT and not os.listdir(dp):
        os.rmdir(dp)
os.makedirs(OUT, exist_ok=True)
json.dump(new, open(MANIFEST, 'w'), ensure_ascii=False, indent=1)
with open(DATA, 'w', encoding='utf-8') as f:
    f.write('/* Généré par outils/portfolio_sync.py depuis le dossier source : ne pas modifier à la main. */\n')
    f.write('window.PORTFOLIO=' + json.dumps({'opening': opening, 'series': series}, ensure_ascii=False) + ';\n')
# numéro de version dans axel.html : le navigateur recharge la liste à chaque mise à jour
import hashlib, re
ver = hashlib.md5(open(DATA, 'rb').read()).hexdigest()[:8]
PAGE = os.path.join(ROOT, 'pages', 'axel.html')
html = open(PAGE, encoding='utf-8').read()
html = re.sub(r'portfolio-data\.js(\?v=\w+)?"', 'portfolio-data.js?v=' + ver + '"', html)
open(PAGE, 'w', encoding='utf-8').write(html)
print('Site mis à jour : pages/portfolio-data.js + assets/portfolio/')
