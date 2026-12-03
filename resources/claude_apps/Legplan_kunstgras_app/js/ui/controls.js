/**
 * Wires buttons, inputs and tabs of the title bar and side panels to actions.
 * Pointer and keyboard handling of the canvas lives in ui/interaction.js.
 * @module ui/controls
 */
import { S, selV, cur } from '../state.js';
import { RENDER } from '../config.js';
import { $ } from '../utils/dom.js';
import { nf } from '../utils/format.js';
import { normAng } from '../core/geometry.js';
import { SN } from '../core/snap.js';
import { fit, fitBox, zoomCenter } from '../canvas/renderer.js';
import { showTab, syncInputs, toast, togglePanel, update } from './panels.js';
import { requirePdf, setMode, toggleMode } from './modes.js';
import {
  applyCal, applyScaleN, deleteSelected, optimizeSelected, paramsChanged, setSnapOn, turnBy
} from './actions.js';

/** Attaches all control event handlers. Call once at start-up. */
export function initControls() {
  initToolbar();
  initZoomButtons();
  initLayoutInputs();
  initMeasureTab();
  initTabsAndPanels();
}

/* ---------- title bar tools ---------- */
function initToolbar() {
  $('tPan').onclick = () => setMode('pan');
  $('tDraw').onclick = () => { if (requirePdf()) toggleMode('draw'); };
  $('tEdit').onclick = () => { if (requirePdf()) toggleMode('edit'); };
  $('tDel').onclick = deleteSelected;
  $('tSnap').onclick = () => setSnapOn(!SN.on);
}

/* ---------- zoom buttons on the canvas ---------- */
function initZoomButtons() {
  $('zIn').onclick = () => zoomCenter(RENDER.zoomStep);
  $('zOut').onclick = () => zoomCenter(1 / RENDER.zoomStep);
  $('zFit').onclick = fit;
  $('zSel').onclick = () => {
    const v = selV();
    if (v) fitBox(v.poly);
    else if (S.vlakken.length) fitBox(S.vlakken.flatMap(x => x.poly));
  };
}

/* ---------- "Legplan" tab: strip parameters ---------- */
function initLayoutInputs() {
  $('pW').addEventListener('input', () => {
    const v = +$('pW').value;
    if (v >= 0.5) { const p = cur(); p.w = v; p.off = Math.min(p.off, v); $('pO').max = v; paramsChanged(); }
  });
  $('pM').addEventListener('input', () => { const v = +$('pM').value; if (v >= 0) { cur().marg = v; paramsChanged(); } });
  $('pR').addEventListener('input', () => { const v = +$('pR').value; if (v >= 0) { S.rollLen = v; update(); } });
  $('pA').addEventListener('change', () => { cur().ang = normAng(+$('pA').value || 0); syncInputs(); paramsChanged(); });
  $('pAr').addEventListener('input', () => { cur().ang = normAng(+$('pAr').value); $('pA').value = cur().ang; paramsChanged(); });
  $('pO').addEventListener('input', () => { cur().off = +$('pO').value; $('offVal').textContent = nf(cur().off) + ' m'; paramsChanged(); });

  $('aM1').onclick = () => turnBy(-1);
  $('aP1').onclick = () => turnBy(1);
  $('aP90').onclick = () => turnBy(90);
  $('tAlign').onclick = () => {
    if (!requirePdf()) return;
    if (!S.mPerUnit) { showTab('meet'); return toast('Stel eerst de schaal in.', true); }
    toggleMode('align');
  };
  $('tOpt').onclick = optimizeSelected;
}

/* ---------- "Meten" tab: scale, calibration, snap settings ---------- */
function initMeasureTab() {
  $('applyScale').onclick = applyScaleN;
  $('scaleN').addEventListener('keydown', e => { if (e.key === 'Enter') applyScaleN(); });
  $('calDraw').onclick = () => {
    if (!requirePdf()) return;
    if (S.mode !== 'cal') S.cal = [];
    toggleMode('cal');
  };
  $('calApply').onclick = applyCal;
  $('calLen').addEventListener('keydown', e => { if (e.key === 'Enter') applyCal(); });

  [['snEnd', 'end'], ['snInt', 'int'], ['snMid', 'mid'], ['snNear', 'near'], ['snVlak', 'vlak']]
    .forEach(([id, k]) => $(id).addEventListener('change', e => { SN[k] = e.target.checked; }));
  $('snTol').addEventListener('change', e => { SN.tol = +e.target.value; });
}

/* ---------- tabs and panel toggles ---------- */
function initTabsAndPanels() {
  $('tabLeg').onclick = () => showTab('leg');
  $('tabMeet').onclick = () => showTab('meet');
  document.querySelector('.tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const leg = $('tabLeg').getAttribute('aria-selected') === 'true';
    showTab(leg ? 'meet' : 'leg');
    (leg ? $('tabMeet') : $('tabLeg')).focus();
  });
  $('togL').onclick = () => togglePanel('l');
  $('togR').onclick = () => togglePanel('r');
}
