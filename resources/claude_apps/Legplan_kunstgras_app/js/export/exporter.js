/**
 * "Pdf's maken": builds the legplan pdf and one spec pdf per vlak and offers them as downloads.
 * @module export/exporter
 */
import { S, baseName } from '../state.js';
import { DEFAULT_LAYER_NAME, PDF_OPTS, URLS } from '../config.js';
import { $ } from '../utils/dom.js';
import { today } from '../utils/format.js';
import { renderPanel, showTab, toast } from '../ui/panels.js';
import { buildLegplan } from './legplan.js';
import { buildSpec, renderCrop } from './spec.js';

let logoBytes = null;

/** Logo PNG bytes, fetched once from the server. */
async function getLogo() {
  if (!logoBytes) {
    const res = await fetch(URLS.logo);
    if (!res.ok) throw new Error('logo niet gevonden (' + res.status + ')');
    logoBytes = new Uint8Array(await res.arrayBuffer());
  }
  return logoBytes;
}

/** Offers a file as download and remembers it in the "Gemaakte bestanden" list. */
function saveFile(name, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  S.urls.push({ name, url });
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
}

/** Validates the state, then creates and downloads all output pdf's. */
export async function exportAll() {
  if (!S.bytes) return toast('Laad eerst een pdf-tekening.', true);
  if (!S.mPerUnit) { showTab('meet'); return toast('Stel eerst de schaal in.', true); }
  const vl = S.vlakken.filter(v => v.res);
  if (!vl.length) return toast('Teken minimaal één speelondergrond.', true);
  if (!window.PDFLib) return toast('De pdf-bibliotheek kon niet laden. Herlaad de pagina.', true);

  const btn = $('exportBtn');
  btn.disabled = true;
  S.urls.forEach(u => URL.revokeObjectURL(u.url));
  S.urls = [];
  try {
    const meta = {
      code: $('pCode').value.trim(),
      desc: $('pDesc').value.trim(),
      date: today(),
      layerName: $('layerName').value.trim() || DEFAULT_LAYER_NAME,
      tbPos: $('tbPos').value,
      logo: await getLogo()
    };

    toast('Legplan-pdf maken…');
    const lp = await buildLegplan(meta);
    saveFile(`${baseName()}_legplan.pdf`, lp);

    // the spec sheets show a cut-out of the legplan pdf, so render that one
    const lpDoc = await window.pdfjsLib.getDocument({ data: lp.slice(0), ...PDF_OPTS }).promise;
    const lpPage = await lpDoc.getPage(S.pageNum);
    for (const v of vl) {
      toast(`Specificatie vlak ${v.id} maken…`);
      const img = await renderCrop(lpPage, v);
      const sp = await buildSpec(v, img, meta);
      await new Promise(r => setTimeout(r, 350)); // browsers block rapid successive downloads
      saveFile(`${baseName()}_legplan_vlak${v.id}.pdf`, sp);
    }
    lpDoc.destroy();
    toast(`${vl.length + 1} pdf’s gemaakt. Ze staan ook onder “Gemaakte bestanden” rechts.`);
  } catch (e) {
    console.error(e);
    toast('De pdf’s konden niet worden gemaakt: ' + (e.message || e), true);
  }
  btn.disabled = false;
  renderPanel();
}
