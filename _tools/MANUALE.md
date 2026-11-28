# salber.it — manuale per Claude

Sito di famiglia di Salvo. Questo file spiega com'è fatto e come si lavora, così ogni nuova chat riparte da qui.

## Dove sta

- **Codice:** repository GitHub `waol76/salber-it`, branch `main`, radice del repo.
- **Pubblicazione:** GitHub Pages, dominio `salber.it` (file `CNAME`), HTTPS attivo. Dopo un push il sito si aggiorna in circa 40 secondi.
- **DNS:** EuroDNS. Record A per `@` verso 185.199.108.153, .109, .110, .111; CNAME `www` verso `waol76.github.io.`
- **Commit:** autore `Salvo <waol76@users.noreply.github.com>`. Mai mettere l'indirizzo Gmail nei commit.
- Per lavorarci da una nuova chat: aggiungere il repo `waol76/salber-it` con accesso in scrittura, clonarlo, modificare, fare commit e push.

## Struttura

```
index.html                 Home della Salber Family Travel House (Giappone 2027 attivo, link a Prossime Mete, ultimi diari, atlante unificato)
planner/index.html         Planner Attivo Giappone 2027 (23 lug – 20 ago, 8 adulti, voli AGP→NRT / KIX→AGP, itinerario a 12 tappe trascinabili, scelte aperte, idee, discussione, checklist; zero prezzi)
next/index.html            Bacheca separata Prossime Mete & Voti (proposta nuove destinazioni, spunti 1-clic, voti aperti, brainstorming; zero prezzi)
login/index.html           Pagina di accesso con Google Identity Services + banner inviti personali (?invite=<token>)
assets/family-app.js       Client condiviso auth/inviti/planner (usa /api/* su Cloudflare Pages + D1, fallback localStorage in anteprima statica)
functions/                 Cloudflare Pages Functions: _middleware.js, api/auth.js, api/invites.js, api/planner.js
schema.sql                 Schema Cloudflare D1 (allowed_users, invites, planner_votes, planner_ideas, planner_comments, planner_checklist, planner_meta)
wrangler.toml              Configurazione Cloudflare Pages + binding D1 `DB`
estate-2027/               vecchie schede opzione (archivio di riferimento)
viaggi/                    album dei viaggi passati
  index.html               elenco degli album (carosello, griglia 2×2, atlante Sud Europa)
  2026-10-tuscia/          index.html, config.json, photos.json, foto/
  2026-07-provenza/        index.html, config.json, photos.json, foto/
  2026-08-ibiza-formentera/ index.html, config.json, photos.json, foto/
  2026-09-ronda/           index.html, config.json, photos.json, foto/
  2024-07-usa-coast-to-coast/ index.html, config.json, photos.json, foto/ (208 foto, 12 capitoli)
_tools/                    modello e script per costruire gli album
robots.txt                 Disallow: /
```

## Accesso Google & Cloudflare Pages + D1

Per attivare l'accesso reale con Google, la sincronizzazione condivisa del Planner e gli inviti live:
1. Collegare il repo `waol76/salber-it` a **Cloudflare Pages** (build command vuoto, output directory `.`).
2. Creare il database D1 `salber-family`, associarlo come binding `DB` in Pages e inizializzarlo con `wrangler d1 execute salber-family --remote --file=schema.sql`.
3. Impostare le variabili d'ambiente su Cloudflare Pages:
   - `GOOGLE_CLIENT_ID` (OAuth 2.0 Web Client ID su Google Cloud Console con origine autorizzata `https://salber.it`)
   - `SESSION_SECRET` (stringa casuale lunga, es. `openssl rand -hex 32`)
   - `ADMIN_EMAIL` (`waol76@gmail.com`)
   - `RESEND_API_KEY` (facoltativo, per inviare anche l'email automatica quando si crea un invito; in ogni caso l'app genera subito il link personale copiabile o condivisibile via WhatsApp/email).

Finché il sito gira su GitHub Pages (o in locale), `assets/family-app.js` passa automaticamente in modalità anteprima locale con `localStorage`, così si può testare tutta l'interfaccia senza errori.

Gli album sono pubblici ma nascosti: `noindex, nofollow` in ogni pagina e `robots.txt`. Chi ha il link li vede.

## Come si fa un album

1. **Date del viaggio da Salvo.** Le foto sono in Google Photos (account di Salvo).
2. **Scaricare le foto.** Dal browser di Salvo (Claude in Chrome o browser integrato), su photos.google.com:
   - lavorare dalla timeline principale (le pagine di ricerca mostrano solo una parte delle foto);
   - per ogni giorno, la casella "Seleziona tutte le foto del giorno"; togliere i video;
   - Maiusc+D per scaricare, e restare sulla pagina finché sparisce "Preparing to download", altrimenti il download si annulla;
   - gli zip arrivano in `~/Downloads` del Mac di Salvo come `Photos-1-001 (N).zip`; si leggono con gli strumenti del computer collegato.
   - **Alternativa più rapida (usata per Ibiza):** Salvo mette le foto della macchina fotografica in cartelle in `~/Downloads` e le collega alla chat; le foto del telefono si trovano nella libreria Foto del Mac (`~/Pictures/Photos Library.photoslibrary`, da collegare come cartella). Dal database `database/Photos.sqlite` (tabella `ZASSET`, data = `ZDATECREATED` + 978307200, `ZLATITUDE`/`ZLONGITUDE`) si leggono data e GPS anche se gli originali sono solo su iCloud; le anteprime a 1024 px sono in `resources/derivatives/<ZDIRECTORY>/<uuid>_1_*.jpeg`. Mai scrivere dentro la libreria Foto.
   - Le foto della macchina fotografica e del drone non hanno GPS: le posizioni si ricavano dalle foto del telefono vicine nel tempo. Nel viaggio di Ibiza l'orologio della macchina e del drone era indietro di un'ora.
3. **Leggere data e GPS** da ogni foto (pillow-heif, EXIF 36867 e GPS) e fare un foglio di anteprime per scegliere.
4. **Scegliere le foto.** Regole di Salvo:
   - niente foto di gruppo con troppe persone a occhi chiusi;
   - tra foto quasi uguali tenerne una;
   - niente video per ora;
   - le posizioni esatte sulla mappa vanno bene.
5. **Convertire** in WebP senza EXIF: `<id>.webp` a 1800 px (qualità 74) e `<id>-t.webp` a 720 px (qualità 70), in `foto/`.
6. **Scrivere** `photos.json` (id, giorno, didascalia, ora, larghezza, altezza, lat, lon) e `config.json` (titoli, fatti, tappe con coordinate, giorni con testo). Usare come esempio `viaggi/2026-09-ronda/config.json`. Ogni testo (titoli, fatti, tappe, giorni, didascalie) si scrive in due lingue: `{"it": "...", "en": "..."}`; i nomi di luogo uguali nelle due lingue restano stringhe semplici.
7. Facoltativo: `"hero_slides"` in `config.json`, 4–5 id di foto orizzontali per il carosello in copertina (la prima è sempre `hero`). Scorre da solo ogni 6 secondi, si ferma col mouse sopra o dopo un clic, e resta fermo se il sistema chiede meno animazioni. Senza l'elenco la copertina resta fissa.
8. Per i viaggi in barca mettere `"routing": false` in `trip`, così il percorso resta una linea in mare invece di seguire le strade.
9. **Costruire:** `python3 _tools/build_album.py viaggi/AAAA-MM-luogo`.
10. **Aggiungere la card** in `viaggi/index.html`, controllare la pagina (desktop e telefono, apertura delle foto a schermo intero), poi commit e push.

La pagina album ha: foto di copertina, mappa Leaflet (stradale OSM e satellite Esri, percorso, punto per ogni foto, tappe numerate), capitoli per giorno, griglia di foto e visualizzatore a schermo intero. Stile (da novembre 2026): font Cormorant Garamond, Plus Jakarta Sans e IBM Plex Mono; barra in alto con ritorno ai viaggi, giorni, Racconto/Galleria e IT/EN; mappa con percorso stradale reale (OSRM) nei viaggi in auto e traccia tratteggiata nei viaggi in barca; visualizzatore con striscia di miniature. La pagina `viaggi/` ha copertina a carosello, archivio 2×2 e atlante. Le foto possono avere `"ext"` in photos.json, ma si usa sempre WebP senza EXIF.

## Lingua e tono

Gli album sono in italiano e in inglese, con il selettore IT / EN in alto a destra (anche nell'elenco dei viaggi). Lingua iniziale: quella scelta l'ultima volta; altrimenti inglese se il browser è in inglese, italiano negli altri casi; `?lang=en` nel link la forza. Lo stile comune degli album è in `_tools/album_style.css`. Didascalie brevi e concrete. In famiglia non si parla di soldi: nelle pagine che leggono i ragazzi niente cifre.

## In sospeso

- Ibiza e Formentera (60 foto, 7 capitoli): barca confermata "Dufour · Acrux Vela". Video dell'Insta360 ancora da aggiungere. Le foto del telefono sono anteprime a 1024 px: se servono più grandi, scaricare gli originali da iCloud. Le foto Insta360 hanno il GPS vuoto: posizioni messe a mano (Cala Saona, Altea).

- Nomi della sorella e del cognato di Salvo per le didascalie della Provenza.
- Di chi era il cinquantesimo compleanno nella Tuscia, e il nome della festa di San Martino.
- Spostare il sito su Cloudflare Pages con accesso tramite Google: rimandato da Salvo a quando sarà soddisfatto del risultato.
- La pagina `estate-2027` mostra ancora tre opzioni (safari, Perù, Cina e Giappone) e i costi: va aggiornata con il piano Giappone definitivo e senza cifre.
