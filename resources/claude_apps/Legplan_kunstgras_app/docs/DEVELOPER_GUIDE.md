# Ontwikkelaarshandleiding – Legplan kunstgras

## 1. Lokaal starten

Er is geen build-stap en er zijn geen afhankelijkheden om te installeren.

```powershell
# eenmalig (of na een versiewijziging): bibliotheken en lettertypen ophalen
powershell -ExecutionPolicy Bypass -File tools\fetch-libs.ps1

# lokale webserver starten in de projectmap
python -m http.server 8080 --bind 127.0.0.1
# of: npx http-server -p 8080
```

Open daarna http://127.0.0.1:8080/. Openen via dubbelklik (`file://`) werkt **niet**:
ES-modules en de SVG-sprite vereisen http.

Debuggen: Chrome/Edge DevTools → Sources → `js/`. Breakpoints werken direct in de bronbestanden.

## 2. Conventies

- **Taal**: interface en documentatie in het Nederlands; code, namen en JSDoc in het Engels.
  Vaktermen blijven Nederlands (`vlak`, `snijplan`, `baan`), zie de begrippenlijst in het
  technisch ontwerp.
- **Modules**: één verantwoordelijkheid per bestand, alleen named exports, relatieve imports
  met `.js`-extensie.
- **Afhankelijkheidsrichting**: zie technisch ontwerp §4.1. `core/*` mag nooit de DOM
  gebruiken; geef de schaal mee als parameter in plaats van `S` te lezen.
- **Toestand**: alleen via `S` (`state.js`). Na een wijziging in gegevens: `update()`.
  Na alleen een weergavewijziging: `draw()`.
- **Instellingen**: getallen die iemand zou willen aanpassen horen in `config.js`.
- **Veiligheid**: gebruikerstekst altijd via `textContent` / `el()`, nooit `innerHTML`.
  Tekst voor de pdf altijd via `winAnsi()` of `fitText()`.
- **Stijl**: 2 spaties, puntkomma's, enkele aanhalingstekens.
- **CSS**: kleuren alleen via variabelen uit `variables.css`; nieuwe componenten in
  `components.css`, schermbreedte-afhankelijk gedrag in `responsive.css`.

## 3. Veelvoorkomende wijzigingen

### Standaardwaarde aanpassen (bijv. rolbreedte 4 m → 5 m)
`js/config.js` → `DEFAULT_PARAMS.w = 5` én de `value` van `#pW` in `index.html`.

### Huisstijlkleur aanpassen
`css/variables.css` (`--brand` e.d.). Kleuren op het canvas staan in `COLORS` in `config.js`;
kleuren in de pdf-uitvoer staan bovenaan `buildLegplan` en `buildSpec`.

### Logo vervangen
Vervang `assets/logo.png` (PNG, bij voorkeur ±500 px breed). Het logo wordt op het scherm,
in het titelblok en in de specificatie gebruikt.

### Help-tekst aanpassen
Bewerk `docs/USER_GUIDE.md`; de Help-knop (en F1) toont dit bestand direct in de applicatie.
`js/ui/help.js` ondersteunt alleen: koppen (`#`–`####`), alinea's, lijsten (`-` en `1.`),
tabellen met `|`, **vet**, *cursief* en `code`. Gebruik geen HTML, afbeeldingen, links of codeblokken.

### Nieuwe knop met actie
1. Knop in `index.html` met een `id`.
2. Actie als functie in `ui/actions.js` (of een nieuwe module).
3. Koppelen in `ui/controls.js`.
4. Wijzigt de actie gegevens: eindig met `update()`.

### Nieuwe uitvoer, bijvoorbeeld CSV
```js
// js/export/csv.js
import { S } from '../state.js';

/** Builds a semicolon-separated list of pieces for all vlakken (Excel nl-NL). */
export function buildCsv() {
  const rows = [['Vlak', 'Baan', 'Breedte m', 'Lengte m', 'm2']];
  S.vlakken.filter(v => v.res).forEach(v =>
    v.res.pieces.forEach(p => rows.push([v.id, p.id, p.w, p.len.toFixed(2), p.area.toFixed(2)])));
  return rows.map(r => r.join(';')).join('\r\n');
}
```
Roep `buildCsv()` aan in `export/exporter.js` en bied het aan met een `Blob` van het type `text/csv`.

### Nieuwe interactiemodus
1. Tekst in `HINTS` (`config.js`).
2. Knop-id → modus in `MODE_BUTTONS` (`ui/modes.js`).
3. Tak in `onPointerDown` (`ui/interaction.js`).
4. Eventueel tekenen in `draw()` (`canvas/renderer.js`).
5. Snappen gewenst? Voeg de modus toe aan `snapModes()` in `core/snap.js`.

## 4. Testen

### Rekenkern los testen
`core/geometry.js` en `core/layout.js` hebben geen DOM nodig. In de browserconsole
(op de geopende applicatie):

```js
const { layout, snijplan } = await import('./js/core/layout.js');
// rechthoek 100 × 60 m bij schaal 1 m per eenheid, baanbreedte 4 m, marge 0
const vl = { poly: [[0,0],[100,0],[100,60],[0,60]], p: { w: 4, ang: 0, off: 0, marg: 0 } };
const r = layout(vl, 0, 0, true, 1);
console.assert(r.strips.length === 15, 'expected 15 strips');
console.assert(Math.abs(r.net - 6000) < 1e-6, 'net area');
console.assert(Math.abs(r.waste) < 1e-6, 'no waste for an exact fit');
console.log(snijplan(r.pieces, 40));
```

Voor geautomatiseerde tests is later bijv. Vitest of `node --test` toe te voegen; de
modules zijn er al geschikt voor.

### Handmatige testlijst (voor elke release)
- [ ] Pdf openen via knop en via slepen; meerpagina-pdf: pagina wisselen.
- [ ] Schaal 1:N toepassen; kalibreren met twee punten.
- [ ] Vlak tekenen (sluiten via eerste punt, dubbelklik en Enter); Shift = haaks; Backspace.
- [ ] Snappen: eindpunt, snijpunt, midden, op lijn; F3 aan/uit; Ctrl tijdelijk uit.
- [ ] Punten bewerken: slepen, dubbelklik op zijde, Alt-klik.
- [ ] Richting: ±1°, haaks, schuifregelaar, *Op zijde*, *Minste snijverlies zoeken*.
- [ ] Vlak wissen (knop en Delete-toets), hernummering.
- [ ] Pdf’s maken: legplan-pdf met laag en titelblok (alle 4 posities), specificatie per vlak.
- [ ] Uitvoer controleren in Bluebeam Revu / Acrobat: laag aan/uit, geroteerde pagina.
- [ ] Donker thema en smal scherm (< 980 px).
- [ ] Help via knop en F1: handleiding volledig zichtbaar, sluiten met ✕, Esc en klik ernaast.
- [ ] Console zonder fouten; netwerk-tab: geen externe verzoeken.

## 5. Bibliotheken bijwerken

1. Versienummer aanpassen in `tools/fetch-libs.ps1`.
2. Script uitvoeren en de handmatige testlijst doorlopen.
3. Bestanden in `libs/` committen.

**Let op bij pdf.js 4.x of hoger:** die versie wordt als ES-module (`.mjs`) geleverd in plaats
van de globale `pdfjsLib`, en het formaat van `constructPath` in de operatorlijst is in
latere versies gewijzigd. Pas dan aan:
- `index.html`: `pdf.min.js` niet meer als klassiek script laden;
- `main.js`: `import * as pdfjsLib from '../libs/pdfjs/pdf.min.mjs'` en `window.pdfjsLib = pdfjsLib`
  (of de modules die `window.pdfjsLib` gebruiken laten importeren);
- `config.js`: pad van de worker (`pdf.worker.min.mjs`);
- `core/snap.js`: de `constructPath`-tak controleren.

## 6. Oorspronkelijke versie

`legacy/index.single-file.html` is de oorspronkelijke versie in één bestand. Die is alleen
bewaard als referentie bij twijfel over gedrag en kan na acceptatie worden verwijderd
(staat ook in git).
