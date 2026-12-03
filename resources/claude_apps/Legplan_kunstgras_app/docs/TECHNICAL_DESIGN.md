# Technisch ontwerp – Legplan kunstgras

Versie 2.0 (modulaire opbouw) · GKb Realisatie bv

## 1. Doel en scope

Webapplicatie waarmee een werkvoorbereider op een pdf-tekening kunstgrasvlakken intekent.
De applicatie berekent per vlak het **legplan** (banen op rolbreedte), de **hoeveelheden**
(bruto, netto, snijverlies) en een **snijplan** (indeling op rollen). Uitvoer:

1. de oorspronkelijke pdf met het legplan in een aparte pdf-laag plus titelblok;
2. per vlak een A4-specificatie (uitsnede, hoeveelheden, baanstukken, snijplan).

De applicatie draait volledig in de browser (client-side). Er is geen backend en er gaan
geen tekeningen naar een server: alle bestanden blijven op de pc van de gebruiker.

## 2. Uitgangspunten

| Uitgangspunt | Invulling |
|---|---|
| Geen build-stap | Native ES-modules (`<script type="module">`), plain CSS. Bestanden kunnen zo op elke webserver. |
| Zelf gehost | pdf.js, pdf-lib en lettertypen staan in `libs/` (script: `tools/fetch-libs.ps1`). Geen CDN. |
| Onderhoudbaar | Eén verantwoordelijkheid per module; rekenkern (`js/core`) zonder DOM en daardoor los te testen. |
| Uitbreidbaar | Instellingen centraal in `config.js`; nieuwe meetfuncties als nieuwe modules (zie §9). |
| Desktop-geschikt | Dezelfde map kan in Electron of Tauri worden verpakt. |

## 3. Mappenstructuur

```
index.html              opmaak (HTML), laadt css, libs en js/main.js
css/
  fonts.css             @font-face voor de zelf gehoste Barlow-lettertypen
  variables.css         huisstijl-tokens (kleuren, paneelbreedtes), licht/donker thema
  base.css              reset, typografie, formulierelementen, iconen, tabellen, hulpclasses
  layout.css            grid van de pagina, titelbalk, linker- en rechterpaneel
  components.css        knoppen, velden, kaarten per vlak, kengetallen, rolbalken
  canvas.css            tekenvlak, zoomknoppen, meldingen, lege toestand
  responsive.css        smalle schermen (< 980 px)
assets/
  logo.png              bedrijfslogo (scherm, titelblok, specificatie)
  icons.svg             SVG-sprite met alle iconen
libs/                   externe bibliotheken (niet aanpassen, alleen vervangen via script)
  pdfjs/                pdf.js 3.11.174 + worker
  pdf-lib/              pdf-lib 1.17.1
  fonts/                Barlow / Barlow Condensed (woff2)
js/
  main.js               opstarten en koppelen van modules
  config.js             constanten, standaardwaarden, paden, teksten
  state.js              centrale toestand S + selectors
  utils/dom.js          $, el, cssVar
  utils/format.js       getal-/datumnotatie (nl-NL), WinAnsi-filter, tekst inkorten
  core/geometry.js      pure 2D-meetkunde
  core/layout.js        legplan, snijplan, optimalisatie, uitlijnen op zijde
  core/snap.js          vectoren uit de pdf halen, ruimtelijke index, snappunten
  core/hittest.js       welk punt / welke zijde / welk vlak ligt onder de muis
  canvas/view.js        omrekening pdf-eenheden ↔ schermpixels
  canvas/renderer.js    tekenen op canvas, zoom/pan, scherp hertekenen
  ui/panels.js          meldingen, tabbladen, invoervelden, paneel Hoeveelheden, update()
  ui/modes.js           interactiemodi en moduswissel
  ui/actions.js         gedeelde acties (vlak afronden/wissen, schaal, draaien, optimaliseren)
  ui/controls.js        koppeling knoppen/velden → acties
  ui/interaction.js     muis, wiel, toetsenbord op het tekenvlak
  ui/help.js            Help-venster: toont docs/USER_GUIDE.md (eigen Markdown-subset)
  pdf/loader.js         pdf openen, pagina kiezen, slepen en neerzetten
  export/pdf-helpers.js pdf-laag (OCG) en "pen" die rekening houdt met paginarotatie
  export/legplan.js     uitvoer 1: tekening + legplan + titelblok
  export/spec.js        uitvoer 2: specificatie per vlak
  export/exporter.js    knop "Pdf’s maken": samenstellen en downloaden
tools/fetch-libs.ps1    bibliotheken en lettertypen (opnieuw) downloaden
legacy/                 oorspronkelijke versie in één bestand (alleen ter referentie)
docs/                   deze documentatie; USER_GUIDE.md wordt ook als Help in de applicatie getoond
```

## 4. Architectuur

### 4.1 Lagen en afhankelijkheden

Afhankelijkheden lopen van boven naar beneden; er zijn **geen kringverwijzingen**.

```mermaid
graph TD
  main[main.js] --> controls[ui/controls]
  main --> interaction[ui/interaction]
  main --> loader[pdf/loader]
  main --> exporter[export/exporter]
  main --> help[ui/help]
  interaction --> help
  controls --> actions[ui/actions]
  interaction --> actions
  actions --> modes[ui/modes]
  actions --> panels[ui/panels]
  modes --> panels
  loader --> panels
  exporter --> panels
  exporter --> legplan[export/legplan]
  exporter --> spec[export/spec]
  legplan --> helpers[export/pdf-helpers]
  panels --> renderer[canvas/renderer]
  panels --> layout[core/layout]
  renderer --> snap[core/snap]
  renderer --> hittest[core/hittest]
  renderer --> view[canvas/view]
  hittest --> view
  layout --> geometry[core/geometry]
  snap --> geometry
  hittest --> geometry
  subgraph Basis
    state[state.js]
    config[config.js]
    utils[utils/*]
  end
```

| Laag | Modules | Mag gebruiken | Mag niet |
|---|---|---|---|
| Basis | `config`, `state`, `utils/*` | niets (behalve `config`) | — |
| Rekenkern | `core/*` | basis | DOM, canvas, ui |
| Weergave | `canvas/*` | basis, kern | ui |
| Bediening | `ui/*`, `pdf/loader` | alles hierboven | export |
| Uitvoer | `export/*` | basis, kern, `ui/panels` | — |

`core/geometry.js` en `core/layout.js` zijn **puur**: ze krijgen de schaal als parameter mee
en lezen niets uit de toestand. Ze zijn daardoor los te testen (zie de ontwikkelaarshandleiding).

### 4.2 Toestand en gegevensstroom

Er is één toestandsobject `S` (`state.js`). Bewust geen framework of event-bus: de
applicatie is klein en de stroom is altijd hetzelfde:

```
gebruikersactie ─► wijzig S ─► update() ─► computeVlak() per vlak
                                        ├► paneel Hoeveelheden opnieuw opbouwen
                                        └► draw() canvas opnieuw tekenen
```

- `update()` (ui/panels.js) is het centrale "gegevens gewijzigd"-punt.
- `draw()` (canvas/renderer.js) tekent alles opnieuw vanuit `S`; snel genoeg voor elke muisbeweging.
- Alleen weergave (zoom, pan, hover, snap) roept direct `draw()` aan zonder herberekening.

### 4.3 Gegevensmodel

```js
Vlak = {
  id: 1,                         // nummer in de badge (1..n, hernummerd na wissen)
  poly: [[x, y], ...],           // omtrek in pdf-eenheden
  p: { w, ang, off, marg },      // baanbreedte m, richting °, verschuiving m, snijmarge m
  // berekend door computeVlak():
  label: [x, y], size,           // positie en grootte van de badge
  res: LayoutResult | null,      // null zolang de schaal ontbreekt
  plan: CutPlan | null           // null bij rollengte 0
}
```

`LayoutResult` en `CutPlan` zijn met JSDoc beschreven in `core/layout.js`.

### 4.4 Coördinatenstelsels

| Stelsel | Eenheid | Gebruik |
|---|---|---|
| pdf-eenheden (view space) | pt, y omlaag | opslag van alle geometrie; = pdf.js-viewport op schaal 1 |
| scherm | css-px op het canvas | muis, hit-tests, tekenen. `scherm = pdf × z + (x, y)` (`canvas/view.js`) |
| meters | m | berekeningen. `m = pdf-eenheden × S.mPerUnit` |
| gedraaid metrisch (u, v) | m | binnen `layout()`: u dwars op de banen, v langs de banen |
| pdf user space | pt, y omhoog, evt. geroteerd | alleen bij uitvoer; `viewerPen()` rekent om via `vp.convertToPdfPoint` |

Schaal: bij 1:N geldt `mPerUnit = N × 0,0254 / 72` (1 pt = 1/72 inch). Bij kalibreren:
`mPerUnit = werkelijke lengte / gemeten lengte in pdf-eenheden`.

## 5. Algoritmen

### 5.1 Legplan (`core/layout.js → layout`)
1. Draai de polygoon naar het (u, v)-stelsel en zet om naar meters.
2. Leg banen met breedte `w` vanaf `umin − verschuiving`.
3. Bemonster per baan de polygoon op beide baanranden en vlak links/rechts van elk hoekpunt
   binnen de baan; dat levert de v-intervallen die de baan bedekt.
4. Voeg overlappende intervallen samen tot **baanstukken**; verleng elk stuk aan beide
   einden met de snijmarge. Meerdere stukken in één baan krijgen een letter (3a, 3b).
5. Bruto = Σ breedte × lengte; netto = polygoonoppervlak; snijverlies = bruto − netto.
6. Voor weergave wordt elke baan met Sutherland–Hodgman op de polygoon geknipt.

### 5.2 Snijplan (`snijplan`)
Stukken langer dan een rol worden opgeknipt (dwarsnaad). Daarna *first-fit decreasing*:
langste stuk eerst, op de eerste rol waar het nog past.

### 5.3 Minste snijverlies (`optimizeLayout`)
Rasterzoektocht: richting 0–180° per 0,5° × 12 verschuivingen, daarna verfijning ±0,5° per
0,1° × 40 verschuivingen rond het beste resultaat. Gebruikt de snelle variant van `layout`
(`full = false`, alleen totalen).

### 5.4 Snappen (`core/snap.js`)
Bij het laden van een pagina leest `extractVectors` de operatorlijst van pdf.js uit en houdt
de transformatiematrix (save/restore/transform/form-XObjects) bij. Lijnen, rechthoeken en
Bézier-curves (8 lijnstukken) worden opgeslagen in een `Float64Array` met een uniform raster
(300 cellen langs de langste zijde) als ruimtelijke index. Maximum 1,5 mln lijnstukken.
Het werk wordt elke 16k operatoren onderbroken zodat de pagina bruikbaar blijft; een
`token` breekt een oude extractie af als er intussen een andere pagina is gekozen.

Prioriteit bij `findSnap`: hoekpunt vlak → eindpunt/snijpunt → midden → op lijn; bij
gelijke prioriteit wint de kortste afstand. Snijpunten worden alleen tussen de 80 dichtstbij
gelegen lijnstukken gezocht.

### 5.5 Weergave (`canvas/renderer.js`)
Twee lagen voor de pdf-achtergrond: een bitmap die eenmalig bij het laden wordt gemaakt
(max. 16 Mpx, gebruikt tijdens zoomen/pannen) en een scherpe render van precies het zichtbare
deel, 180 ms nadat het beeld stilstaat. Lopende renders worden geannuleerd.

## 6. Uitvoer

| Bestand | Inhoud | Module |
|---|---|---|
| `<naam>_legplan.pdf` | oorspronkelijke pdf (vectoren blijven behouden) + banen, stukken, labels, vlaknummers en titelblok in de laag *Laagnaam* | `export/legplan.js` |
| `<naam>_legplan_vlak<n>.pdf` | A4 met uitsnede van het legplan, hoeveelheden, tabel baanstukken, snijplan; meerdere pagina's als het nodig is | `export/spec.js` |

- De laag is een *Optional Content Group*; bestaande CAD-lagen blijven behouden en de laag
  is in Bluebeam Revu en Acrobat aan en uit te zetten.
- Tekst gaat via `winAnsi()`, omdat de standaardlettertypen van pdf alleen WinAnsi kennen.
- Geroteerde pagina's: `viewerPen()` tekent in kijkruimte en rekent om naar pdf user space.
- De uitsnede in de specificatie wordt gemaakt van de **gegenereerde** legplan-pdf, zodat
  banen en labels zichtbaar zijn.

## 7. Beveiliging

| Onderwerp | Maatregel |
|---|---|
| Kwaadaardige pdf (CVE-2024-4367, pdf.js < 4.2.67) | `isEvalSupported: false` in `PDF_OPTS` (de door Mozilla geadviseerde mitigatie). Upgrade naar pdf.js 4.x staat op de roadmap. |
| XSS | Alle gebruikersinvoer (bestandsnaam, projectcode, omschrijving) gaat via `textContent`, nooit via `innerHTML`. Ook de Help wordt als tekstknopen opgebouwd, niet als HTML. |
| Gegevenslek | Geen backend, geen telemetrie, geen externe verzoeken: alles komt van de eigen server. |
| Supply chain | Bibliotheken staan vast op een versie en worden met `tools/fetch-libs.ps1` opgehaald; het script toont SHA-256-hashes om te controleren. |

Aanbevolen headers op de webserver (optioneel):

```
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'
X-Content-Type-Options: nosniff
```

`'unsafe-inline'` bij `style-src` is nodig omdat de applicatie breedtes van balken via
`element.style` zet.

## 8. Hosting en deployment

- Zet de hele map (zonder `legacy/` en `tools/` als je wilt) op de webserver. Van `docs/` is
  alleen `USER_GUIDE.md` nodig (Help-knop).
- De applicatie moet via **http(s)** draaien; vanaf `file://` werken ES-modules en de
  SVG-sprite niet.
- MIME-typen: `.js` → `text/javascript`, `.svg` → `image/svg+xml`, `.woff2` → `font/woff2`,
  `.md` → `text/markdown` (IIS levert `.md` standaard niet; voeg dan een MIME-type toe).
- Paden zijn relatief, dus een submap (bijv. `/tools/legplan/`) werkt ook.
- Caching: bij een nieuwe versie zorgen dat browsers de nieuwe `js/`-bestanden ophalen
  (korte cache op `.js`/`.css`, of een versienummer in de map).

**Desktop-app:** de map kan ongewijzigd in Tauri (`frontendDist`) of Electron (`loadFile`
met een eigen protocol of lokale server) worden verpakt.

## 9. Uitbreidbaarheid

### 9.1 Huidige uitbreidingspunten
| Wens | Waar |
|---|---|
| Huisstijl / kleuren | `css/variables.css`, `COLORS` in `config.js` |
| Standaardwaarden (breedte, marge, rol) | `DEFAULT_PARAMS`, `DEFAULT_ROLL_LENGTH` in `config.js` |
| Teksten en hints | `HINTS` in `config.js`; overige teksten in de ui-modules |
| Nieuwe uitvoer (CSV, Excel, JSON) | nieuwe module in `export/`, aanroepen vanuit `exporter.js` |
| Nieuw snaptype | `findSnap()` in `core/snap.js` + vinkje in `index.html` + `SN` |
| Nieuwe interactiemodus | `HINTS`, `MODE_BUTTONS` (`ui/modes.js`), tak in `ui/interaction.js`, tekenen in `renderer.js` |

### 9.2 Roadmap: algemene meettool
Doel: naast kunstgrasvlakken ook lijnen, punten en polygonen meten, met onderwerp,
omschrijving en opmaak per meting. Voorgestelde aanpak (nog niet gebouwd):

1. **Gegevensmodel** – `S.vlakken` generaliseren naar `S.items` met
   `{ id, type: 'legplan'|'polygon'|'line'|'point', geom, meta: {subject, description}, style: {stroke, fill, width} }`.
2. **Typeregister** – `js/measure/registry.js` met per type een object
   `{ compute(item, m), draw(ctx, item), panel(item), exportPdf(pen, item) }`.
   Het huidige legplan wordt het type `legplan` en gebruikt `core/layout.js` ongewijzigd.
3. **Nieuwe modi** – `line` (2 klikken, lengte), `polyline` (lengte), `point` (coördinaat).
   De bestaande snap- en hit-test-code is daarvoor al bruikbaar.
4. **Opslaan/openen** – project als JSON (items + schaal + pdf-naam) downloaden en weer
   inlezen; geen backend nodig.
5. **Uitvoer** – meetstaat als CSV en als pdf-laag per onderwerp.

## 10. Bekende beperkingen

- Vlakken worden niet bewaard bij herladen (geen projectbestand, zie roadmap).
- Gescande tekeningen hebben geen vectoren; snappen werkt dan alleen op vlakken.
- Zelfdoorsnijdende polygonen geven onbetrouwbare oppervlakken.
- pdf.js 3.11 is niet de nieuwste versie (zie §7).

## 11. Begrippenlijst

| Term | Betekenis |
|---|---|
| vlak | ingetekende speelondergrond (polygoon) |
| baan | strook kunstgras met de rolbreedte |
| baanstuk | deel van een baan binnen het vlak |
| snijmarge | extra lengte per baaneinde om op maat te snijden |
| bruto / netto | te bestellen oppervlak / werkelijk oppervlak van het vlak |
| snijverlies | bruto − netto |
| snijplan | indeling van de baanstukken op rollen |
| dwarsnaad | naad dwars op de baan als een stuk langer is dan een rol |
| strekkende meter | totale lengte van alle baanstukken |
