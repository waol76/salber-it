"""Costruisce la pagina di un album di viaggio per salber.it/viaggi/.

Uso (dalla radice del repo):
    python3 _tools/build_album.py viaggi/AAAA-MM-luogo

La cartella dell'album deve contenere:
    config.json   testi, tappe e giorni (vedi _tools/esempio-config-ronda.json)
    photos.json   elenco foto [{id, day, cap, t, w, h, lat, lon}]
    foto/         <id>.webp (1800 px) e <id>-t.webp (720 px), senza EXIF

Ogni testo puo' essere una stringa (solo italiano) oppure {"it": ..., "en": ...}:
Per i viaggi in barca, "routing": false in trip lascia il percorso come linea
tra i punti di "route" invece di seguire le strade.
La pagina ha il selettore IT / EN e mostra la lingua scelta (default: italiano,
inglese se il browser e' in inglese; ?lang=en forza la lingua).
"hero_slides" (facoltativo): elenco di id di foto per il carosello in copertina; la prima
foto e' sempre "hero", senza l'elenco la copertina resta fissa.
Lo stile e' in _tools/album_style.css, uguale per tutti gli album.
"""
import html, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
album = os.path.join(ROOT, sys.argv[1].strip('/'))
cfg = json.load(open(os.path.join(album, 'config.json')))
photos = open(os.path.join(album, 'photos.json')).read()

style = '<style>\n' + open(os.path.join(ROOT, '_tools/album_style.css')).read() + '</style>'
it = lambda v: v.get('it', '') if isinstance(v, dict) else v

skel = ('<!doctype html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)} '
        'body{margin:0} img{max-width:100%} [hidden]{display:none!important}</style>\n')
head = ('<title>' + it(cfg['pagetitle']) + '</title>\n<meta name="robots" content="noindex, nofollow">\n'
        '<meta name="description" content="' + html.escape(it(cfg['sub'])) + '">\n'
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800'
        '&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=DM+Mono:wght@400;500&display=swap">\n'
        '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">\n'
        '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>\n')
body = open(os.path.join(ROOT, '_tools/album_template.html')).read()
ids = {p['id'] for p in json.loads(photos)}
missing = [i for i in cfg.get('hero_slides', []) if i not in ids]
if missing:
    sys.exit('hero_slides: foto non trovate in photos.json: ' + ', '.join(missing))
for k, v in {'__HERO__': cfg['hero'], '__HEROALT__': it(cfg['heroalt']), '__DATES__': it(cfg['dates']),
             '__REGION__': it(cfg['region']), '__TITLE__': it(cfg['title']), '__SUB__': it(cfg['sub']),
             '__MAPTITLE__': it(cfg['maptitle']), '__FOOTER__': it(cfg['footer']),
             '__CFG__': json.dumps(cfg, ensure_ascii=False), '__PHOTOS__': photos}.items():
    body = body.replace(k, v)

out = skel + head + style + '\n</head>\n<body>\n' + body + '\n</body>\n</html>\n'
open(os.path.join(album, 'index.html'), 'w').write(out)
print('ok:', os.path.relpath(album, ROOT))
