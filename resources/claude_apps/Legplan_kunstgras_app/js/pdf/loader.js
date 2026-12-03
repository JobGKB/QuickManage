/**
 * Loading the source pdf (file picker, drag & drop, page selection) with pdf.js.
 * @module pdf/loader
 */
import { S } from '../state.js';
import { PDF_OPTS, RENDER } from '../config.js';
import { $ } from '../utils/dom.js';
import { SN, extractVectors } from '../core/snap.js';
import { fit } from '../canvas/renderer.js';
import { showTab, toast, update } from '../ui/panels.js';
import { setMode } from '../ui/modes.js';

const setSnapStatus = msg => { $('snapStatus').textContent = msg; };

/**
 * Opens a pdf file. Asks for confirmation when drawn vlakken would be lost.
 * @param {File} file
 */
export async function loadFile(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { toast('Kies een pdf-bestand.', true); return; }
  if (!window.pdfjsLib) { toast('De pdf-lezer kon niet laden. Controleer of de map libs/ op de server staat en herlaad de pagina.', true); return; }
  if (S.vlakken.length && !confirm('Een nieuwe tekening laden wist de getekende vlakken. Doorgaan?')) return;
  try {
    const buf = await file.arrayBuffer();
    // pdf.js transfers its buffer to the worker, so keep a separate copy for the export
    S.bytes = new Uint8Array(buf.slice(0));
    S.fileName = file.name || 'tekening.pdf';
    S.pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf), ...PDF_OPTS }).promise;

    const sel = $('pageSel');
    sel.textContent = '';
    for (let i = 1; i <= S.pdf.numPages; i++) {
      const o = document.createElement('option');
      o.value = i; o.textContent = 'Pagina ' + i;
      sel.appendChild(o);
    }
    sel.disabled = S.pdf.numPages < 2;

    const dt = $('dropText'), b = document.createElement('b');
    dt.textContent = '';
    b.textContent = S.fileName;
    dt.append(b, document.createTextNode(` · ${S.pdf.numPages} pagina${S.pdf.numPages > 1 ? '’s' : ''}`));
    dt.parentElement.title = S.fileName;
    toast('');
    await loadPage(1);
  } catch (e) {
    toast('Deze pdf kon niet worden gelezen. Controleer of het bestand niet beveiligd of beschadigd is.', true);
  }
}

/**
 * Activates page n: renders the background bitmap first, then swaps the state,
 * resets vlakken / calibration and starts the vector extraction for snapping.
 */
export async function loadPage(n) {
  const page = await S.pdf.getPage(n), vp = page.getViewport({ scale: 1 });
  let s = Math.min(RENDER.maxScale, RENDER.maxSide / Math.max(vp.width, vp.height));
  s = Math.min(s, Math.sqrt(RENDER.maxPixels / (vp.width * vp.height)));
  const vps = page.getViewport({ scale: s }), c = document.createElement('canvas');
  c.width = Math.floor(vps.width); c.height = Math.floor(vps.height);
  await page.render({ canvasContext: c.getContext('2d'), viewport: vps }).promise;

  if (S.hiTask) { try { S.hiTask.cancel(); } catch (e) { /* already finished */ } }
  S.pageNum = n; S.page = page; S.vp = vp; S.lowScale = s;
  S.low = c; S.hi = null; S.vlakken = []; S.sel = -1; S.draft = []; S.cal = [];
  $('empty').hidden = true;
  if (S.scaleSrc === 'cal') { S.mPerUnit = null; S.scaleSrc = ''; } // calibration is page specific; 1:N is kept
  fit(); setMode('pan'); update();
  if (!S.mPerUnit) showTab('meet');

  SN.data = null;
  const tok = ++SN.token;
  extractVectors(page, vp, tok, setSnapStatus).catch(() => {
    if (tok === SN.token) setSnapStatus('Lijnen konden niet worden gelezen; snappen werkt alleen op vlakken.');
  });
}

/** Attaches the file input, page selector and window-wide drag & drop. */
export function initLoader() {
  $('file').addEventListener('change', e => { loadFile(e.target.files[0]); e.target.value = ''; });

  $('pageSel').addEventListener('change', e => {
    if (S.vlakken.length && !confirm('Een andere pagina kiezen wist de getekende vlakken. Doorgaan?')) { e.target.value = S.pageNum; return; }
    S.vlakken = [];
    loadPage(+e.target.value);
  });

  let dragDepth = 0;
  window.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dragging');
    const f = e.dataTransfer.files[0];
    if (f) loadFile(f);
  });
}
