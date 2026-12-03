# Legplan kunstgras – GKb Realisatie bv

Webapplicatie om op een pdf-tekening kunstgrasvlakken in te tekenen en daarvan automatisch
een legplan, hoeveelheden en een snijplan te maken. Uitvoer: de tekening met het legplan in
een pdf-laag, plus een A4-specificatie per vlak.

- Volledig client-side: tekeningen verlaten de pc van de gebruiker niet.
- Geen build-stap, geen CDN: alle bibliotheken en lettertypen staan in `libs/`.

## Snel starten

```powershell
powershell -ExecutionPolicy Bypass -File tools\fetch-libs.ps1   # alleen als libs/ leeg is
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/.

## Op de webserver zetten

Kopieer `index.html`, `css/`, `js/`, `assets/`, `libs/` en `docs/USER_GUIDE.md` (de Help in de
applicatie) naar een map op de webserver.
De applicatie moet via http(s) worden geopend. Zie [docs/TECHNICAL_DESIGN.md](docs/TECHNICAL_DESIGN.md) §8.

## Documentatie

| Document | Voor |
|---|---|
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | gebruikers |
| [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) | ontwikkelaars: starten, conventies, uitbreiden, testen |
| [docs/TECHNICAL_DESIGN.md](docs/TECHNICAL_DESIGN.md) | architectuur, algoritmen, beveiliging, hosting, roadmap |

## Gebruikte bibliotheken

| Bibliotheek | Versie | Licentie | Doel |
|---|---|---|---|
| [pdf.js](https://github.com/mozilla/pdf.js) | 3.11.174 | Apache-2.0 | pdf weergeven en lijnen uitlezen |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | 1.17.1 | MIT | uitvoer-pdf’s schrijven |
| [Barlow](https://github.com/jpt/barlow) | – | SIL OFL 1.1 | lettertype |
