"""Costruisce la pagina di un album di viaggio per salber.it/viaggi/.

Uso (dalla radice del repo):
    python3 _tools/build_album.py viaggi/AAAA-MM-luogo

La cartella dell'album deve contenere:
    config.json   testi, tappe e giorni
    photos.json   elenco foto [{id, day, cap, t, w, h, lat, lon, ext?}]
    foto/         <id>.webp (1800 px) e <id>-t.webp (720 px) [o .<ext>], senza EXIF

Ogni testo puo' essere una stringa (solo italiano) oppure {"it": ..., "en": ...}.
Per i viaggi in barca, "routing": false in trip traccia il percorso nautico tra i
punti di "route"; per i viaggi su strada usa il routing stradale reale (OSRM).
"hero_slides" (facoltativo): elenco di id di foto per il carosello in copertina; la prima
foto e' sempre "hero", senza l'elenco la copertina resta fissa.
Lo stile e' in _tools/album_style.css, uguale per tutti gli album.
"""
import html, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
album = os.path.join(ROOT, sys.argv[1].strip('/'))
cfg = json.load(open(os.path.join(album, 'config.json'), encoding='utf-8'))
photos_raw = open(os.path.join(album, 'photos.json'), encoding='utf-8').read()
photos_list = json.loads(photos_raw)
by_id = {p['id']: p for p in photos_list}

style = '<style>\n' + open(os.path.join(ROOT, '_tools/album_style.css'), encoding='utf-8').read() + '</style>'
it = lambda v: v.get('it', '') if isinstance(v, dict) else v

hero_ext = by_id.get(cfg['hero'], {}).get('ext', 'webp')

skel = (
    '<!doctype html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)} '
    'body{margin:0} img{max-width:100%} [hidden]{display:none!important}</style>\n'
)
head = (
    '<title>' + html.escape(it(cfg['pagetitle'])) + '</title>\n'
    '<meta name="robots" content="noindex, nofollow">\n'
    '<meta name="description" content="' + html.escape(it(cfg['sub'])) + '">\n'
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
    'family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600'
    '&family=IBM+Plex+Mono:wght@400;500'
    '&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap">\n'
    '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">\n'
    '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>\n'
)
body = open(os.path.join(ROOT, '_tools/album_template.html'), encoding='utf-8').read()

missing = [i for i in cfg.get('hero_slides', []) if i not in by_id]
if missing:
    sys.exit('hero_slides: foto non trovate in photos.json: ' + ', '.join(missing))

for k, v in {
    '__HERO__': cfg['hero'],
    '__HEROEXT__': hero_ext,
    '__HEROALT__': html.escape(it(cfg['heroalt'])),
    '__DATES__': html.escape(it(cfg['dates'])),
    '__REGION__': html.escape(it(cfg['region'])),
    '__TITLE__': html.escape(it(cfg['title'])),
    '__SUB__': html.escape(it(cfg['sub'])),
    '__MAPTITLE__': html.escape(it(cfg['maptitle'])),
    '__FOOTER__': html.escape(it(cfg['footer'])),
    '__CFG__': json.dumps(cfg, ensure_ascii=False),
    '__PHOTOS__': photos_raw,
}.items():
    body = body.replace(k, v)

out = skel + head + style + '\n</head>\n<body>\n' + body + '\n</body>\n</html>\n'
open(os.path.join(album, 'index.html'), 'w', encoding='utf-8').write(out)
print('ok:', os.path.relpath(album, ROOT))
