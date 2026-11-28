"""Costruisce la pagina di un album di viaggio per salber.it/viaggi/.

Uso (dalla radice del repo):
    python3 _tools/build_album.py viaggi/AAAA-MM-luogo

La cartella dell'album deve contenere:
    config.json   testi, tappe e giorni (vedi _tools/esempio-config-ronda.json)
    photos.json   elenco foto [{id, day, cap, t, w, h, lat, lon}]
    foto/         <id>.webp (1800 px) e <id>-t.webp (720 px), senza EXIF

Lo stile viene preso dall'album della Tuscia, cosi' tutti gli album restano uguali.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
album = os.path.join(ROOT, sys.argv[1].strip('/'))
cfg = json.load(open(os.path.join(album, 'config.json')))
photos = open(os.path.join(album, 'photos.json')).read()

ref = open(os.path.join(ROOT, 'viaggi/2026-10-tuscia/index.html')).read()
style = max(re.findall(r'<style>.*?</style>', ref, re.S), key=len)

skel = ('<!doctype html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)} '
        'body{margin:0} img{max-width:100%} [hidden]{display:none!important}</style>\n')
head = ('<title>' + cfg['pagetitle'] + '</title>\n<meta name="robots" content="noindex, nofollow">\n'
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800'
        '&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=DM+Mono:wght@400;500&display=swap">\n'
        '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">\n'
        '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>\n')
body = open(os.path.join(ROOT, '_tools/album_template.html')).read()
for k, v in {'__HERO__': cfg['hero'], '__HEROALT__': cfg['heroalt'], '__DATES__': cfg['dates'],
             '__REGION__': cfg['region'], '__TITLE__': cfg['title'], '__SUB__': cfg['sub'],
             '__MAPTITLE__': cfg['maptitle'], '__FOOTER__': cfg['footer'],
             '__TRIP__': json.dumps(cfg['trip'], ensure_ascii=False), '__PHOTOS__': photos}.items():
    body = body.replace(k, v)

out = skel + head + style + '\n</head>\n<body>\n' + body + '\n</body>\n</html>\n'
open(os.path.join(album, 'index.html'), 'w').write(out)
print('ok:', os.path.relpath(album, ROOT))
