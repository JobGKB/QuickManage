<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Legplan kunstgras – GKB Realisatie bv</title>
<link rel="icon" type="image/png" href="{{ route('legplan_kunstgras.file', 'assets/logo.png') }}">

<!-- Files are served from resources/claude_apps/Legplan_kunstgras_app via the legplan_kunstgras.file route -->
<!-- Styles: order matters (tokens → base → layout → components → canvas → responsive) -->
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/fonts.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/variables.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/base.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/layout.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/components.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/canvas.css') }}">
<link rel="stylesheet" href="{{ route('legplan_kunstgras.file', 'css/responsive.css') }}">

<!-- Third-party libraries, self-hosted (see tools/fetch-libs.ps1). They expose the globals pdfjsLib and PDFLib. -->
<script src="{{ route('legplan_kunstgras.file', 'libs/pdfjs/pdf.min.js') }}"></script>
<script src="{{ route('legplan_kunstgras.file', 'libs/pdf-lib/pdf-lib.min.js') }}"></script>

<!-- Application entry point (ES module, loaded after the libraries) -->
<script type="module" src="{{ route('legplan_kunstgras.file', 'js/main.js') }}"></script>
</head>
<body>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="i-pdf" viewBox="0 0 24 24"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/><path d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/></symbol>
  <symbol id="i-hand" viewBox="0 0 24 24"><path d="M5 3l13 7.5-5.5 1.6L10 18z"/><path d="M13 12.5l4.5 6"/></symbol>
  <symbol id="i-draw" viewBox="0 0 24 24"><path d="M4 18 7 6l9-2"/><circle cx="4" cy="18" r="1.6"/><circle cx="7" cy="6" r="1.6"/><path d="M13.5 20.5l1-3.5 6-6 2.5 2.5-6 6z"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24"><path d="M5 17 8 6l11 3-3 10z"/><rect x="3" y="15" width="4" height="4" fill="currentColor"/><rect x="6" y="4" width="4" height="4" fill="currentColor"/><rect x="17" y="7" width="4" height="4" fill="currentColor"/><rect x="14" y="17" width="4" height="4" fill="currentColor"/></symbol>
  <symbol id="i-del" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></symbol>
  <symbol id="i-ruler" viewBox="0 0 24 24"><path d="M3 16 16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/></symbol>
  <symbol id="i-ccw" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/></symbol>
  <symbol id="i-cw" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/></symbol>
  <symbol id="i-90" viewBox="0 0 24 24"><path d="M5 4v15h15"/><path d="M5 11a8 8 0 0 1 8 8"/></symbol>
  <symbol id="i-align" viewBox="0 0 24 24"><path d="M3 21 21 3" stroke-width="2.6"/><path d="M3 14 14 3M10 21 21 10"/></symbol>
  <symbol id="i-opt" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></symbol>
  <symbol id="i-snap" viewBox="0 0 24 24"><path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/><path d="M10 3v8a2 2 0 0 0 4 0V3"/></symbol>
  <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></symbol>
</svg>
<div class="app" id="app">

<!-- ============ Title bar: file, project data, drawing tools ============ -->
<header class="bar">
  <img class="logo" src="{{ route('legplan_kunstgras.file', 'assets/logo.png') }}" alt="GKB realisatie">
  <h1>Legplan kunstgras app </h1>
  <div class="sep"></div>
  <div class="r">
    <label class="drop" title="Sleep een pdf hierheen of klik om te kiezen">
      <svg class="i"><use href="{{ route('legplan_kunstgras.file', 'assets/icons.svg') }}#i-pdf"/></svg>
      <span class="t" id="dropText"><b>Pdf hierheen slepen</b> of klik</span>
      <input type="file" id="file" accept="application/pdf,.pdf" aria-label="Pdf-tekening kiezen">
    </label>
    <select id="pageSel" disabled aria-label="Pagina"></select>
  </div>
  <div class="r">
    <input type="text" id="pCode" placeholder="Projectcode" aria-label="Projectcode">
    <input type="text" id="pDesc" placeholder="Omschrijving" aria-label="Omschrijving">
  </div>
  <div class="sep"></div>
  <div class="tools" role="group" aria-label="Speelondergronden">
    <button class="ico" id="tPan" aria-pressed="true" title="Verschuiven en vlak selecteren (Esc)"><svg class="i"><use href="#i-hand"/></svg>Selecteren</button>
    <button class="ico" id="tDraw" aria-pressed="false" title="Nieuw vlak tekenen"><svg class="i"><use href="#i-draw"/></svg>Tekenen</button>
    <button class="ico" id="tEdit" aria-pressed="false" title="Punten verslepen, toevoegen (dubbelklik op zijde) of verwijderen (Alt-klik)"><svg class="i"><use href="#i-edit"/></svg>Punten bewerken</button>
    <button class="ico del" id="tDel" title="Geselecteerd vlak wissen"><svg class="i"><use href="#i-del"/></svg>Wissen</button>
    <button class="ico" id="tSnap" aria-pressed="true" title="Snappen op lijnen en punten van de pdf aan/uit (F3). Ctrl ingedrukt houden: tijdelijk uit"><svg class="i"><use href="#i-snap"/></svg>Snappen</button>
  </div>
  <div class="spacer"></div>
  <button class="ico" id="tHelp" aria-haspopup="dialog" title="Handleiding openen (F1)"><svg class="i"><use href="{{ route('legplan_kunstgras.file', 'assets/icons.svg') }}#i-help"/></svg>Help</button>
</header>

<!-- ============ Left panel: layout parameters and measuring ============ -->
<section id="left" aria-label="Gegevens">
  <div class="tabs" role="tablist">
    <button role="tab" id="tabLeg" aria-selected="true" aria-controls="panLeg">Legplan</button>
    <button role="tab" id="tabMeet" aria-selected="false" aria-controls="panMeet">Meten</button>
  </div>

  <div class="tabpanel" id="panLeg" role="tabpanel" aria-labelledby="tabLeg">
    <div class="target">Instellingen voor <b id="target">nieuwe vlakken</b></div>
    <div class="sec">Kunstgras</div>
    <label class="fld">Baanbreedte (rolbreedte)<span class="r"><input type="number" id="pW" min="0.5" step="0.05" value="4"><span class="unit">m</span></span></label>
    <label class="fld">Snijmarge per baaneinde<span class="r"><input type="number" id="pM" min="0" step="0.05" value="0.10"><span class="unit">m</span></span></label>
    <label class="fld" title="0 is geen rolindeling">Rollengte<span class="r"><input type="number" id="pR" min="0" step="1" value="40"><span class="unit">m</span></span></label>
    <div class="sec">Draaien</div>
    <label class="fld">Richting (met de klok mee)<span class="r"><input type="number" id="pA" step="0.1" value="0"><span class="unit">°</span></span></label>
    <input type="range" id="pAr" min="0" max="180" step="0.5" value="0" aria-label="Richting">
    <div class="btngrid mt-8">
      <button class="ico" id="aM1" title="1° tegen de klok in"><svg class="i"><use href="#i-ccw"/></svg>−1°</button>
      <button class="ico" id="aP1" title="1° met de klok mee"><svg class="i"><use href="#i-cw"/></svg>+1°</button>
      <button class="ico" id="aP90" title="Banen 90° draaien"><svg class="i"><use href="#i-90"/></svg>Haaks</button>
      <button class="ico" id="tAlign" aria-pressed="false" title="Klik een zijde: banen lopen daar evenwijdig aan"><svg class="i"><use href="#i-align"/></svg>Op zijde</button>
    </div>
    <button class="ico wide" id="tOpt" title="Zoek richting en verschuiving met het minste snijverlies"><svg class="i"><use href="#i-opt"/></svg>Minste snijverlies zoeken</button>
    <div class="sec">Verschuiven</div>
    <label class="fld">Verschuiving dwars op de banen: <span id="offVal">0,00 m</span>
      <input type="range" id="pO" min="0" max="4" step="0.01" value="0"></label>
  </div>

  <div class="tabpanel" id="panMeet" role="tabpanel" aria-labelledby="tabMeet" hidden>
    <div class="sec">Schaal</div>
    <label class="fld">Schaal van de tekening<span class="r"><span class="unit">1 :</span><input type="number" id="scaleN" min="1" step="1" value="500"></span></label>
    <button class="wide" id="applyScale">Schaal toepassen</button>
    <p class="hint">Alleen juist als de pdf op ware papiergrootte is gemaakt.</p>
    <div class="sec">Kalibreren</div>
    <button class="ico wide" id="calDraw" aria-pressed="false" title="Klik twee punten met een bekende afstand"><svg class="i"><use href="#i-ruler"/></svg>Maat meten op tekening</button>
    <label class="fld mt-8">Werkelijke lengte<span class="r"><input type="number" id="calLen" min="0" step="0.01" placeholder="bijv. 105"><span class="unit">m</span></span></label>
    <button class="wide" id="calApply">Kalibreren</button>
    <p class="hint">Klik het begin- en eindpunt van een bekende maat, zoals een maatvoering of de veldlengte.</p>
    <div class="sec">Snappen</div>
    <label class="chk"><input type="checkbox" id="snEnd" checked> Eindpunt</label>
    <label class="chk"><input type="checkbox" id="snInt" checked> Snijpunt</label>
    <label class="chk"><input type="checkbox" id="snMid" checked> Midden van lijn</label>
    <label class="chk"><input type="checkbox" id="snNear"> Op lijn</label>
    <label class="chk"><input type="checkbox" id="snVlak" checked> Hoekpunten en zijden van vlakken</label>
    <label class="fld mt-6">Vangafstand
      <select id="snTol"><option value="8">klein (8 px)</option><option value="12" selected>normaal (12 px)</option><option value="18">groot (18 px)</option></select></label>
    <p class="hint" id="snapStatus">Laad een pdf om lijnen te herkennen.</p>
    <div class="sec">Huidige schaal</div>
    <p class="scalestat" id="scaleStatus">Nog niet ingesteld</p>
  </div>
</section>

<!-- ============ Drawing area ============ -->
<main id="main">
  <canvas id="cv"></canvas>
  <div class="zoom">
    <button id="togL" aria-pressed="false" title="Linkerpaneel verbergen of tonen">◧ Gegevens</button>
    <button id="zIn" aria-label="Inzoomen">+</button>
    <button id="zOut" aria-label="Uitzoomen">−</button>
    <button id="zFit">Hele blad</button>
    <button id="zSel">Naar vlak</button>
  </div>
  <div class="zoom2"><button id="togR" aria-pressed="false" title="Rechterpaneel verbergen of tonen">Hoeveelheden ◨</button></div>
  <div class="hintbar"><span id="toast"></span><span id="modeHint"></span></div>
  <div class="empty" id="empty"><div><strong>Nog geen tekening</strong>Sleep een pdf naar dit venster of kies er een in de titelbalk.</div></div>
</main>

<!-- ============ Right panel: quantities and output ============ -->
<aside id="right">
  <div id="quant"></div>
  <div class="out">
    <h2>Uitvoer</h2>
    <label class="fld">Laagnaam in de pdf
      <input type="text" id="layerName" value="GKB Legplan kunstgras" class="full"></label>
    <label class="fld">Titelblok op de tekening
      <select id="tbPos"><option value="rt">rechtsboven</option><option value="lt">linksboven</option><option value="rb">rechtsonder</option><option value="lb">linksonder</option><option value="none">geen</option></select>
    </label>
    <p class="stat mb-8" id="dateStat"></p>
    <button class="primary ico" id="exportBtn"><svg class="i"><use href="#i-down"/></svg>Pdf’s maken</button>
    <div class="files" id="files"></div>
  </div>
</aside>
</div>

<!-- ============ Help: shows docs/USER_GUIDE.md (js/ui/help.js) ============ -->
<dialog class="help" id="helpDlg" aria-labelledby="helpTitle">
  <div class="help-head">
    <h2 id="helpTitle">Handleiding</h2>
    <button id="helpClose" aria-label="Sluiten" title="Sluiten (Esc)">✕</button>
  </div>
  <div class="help-body" id="helpBody"><p>Handleiding laden…</p></div>
</dialog>
<script src="/js/visitor-heartbeat.js"></script> 
</body>

</html>
