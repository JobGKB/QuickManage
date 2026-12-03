/**
 * User actions shared by toolbar buttons, inputs and keyboard shortcuts.
 * @module ui/actions
 */
import { S, selV, cur } from '../state.js';
import { PT_M } from '../config.js';
import { $ } from '../utils/dom.js';
import { nf } from '../utils/format.js';
import { dist, normAng } from '../core/geometry.js';
import { optimizeLayout } from '../core/layout.js';
import { SN } from '../core/snap.js';
import { draw } from '../canvas/renderer.js';
import { recompute, select, showTab, syncInputs, toast, update } from './panels.js';
import { setMode } from './modes.js';

/* ======================= vlakken ======================= */

/** Closes the polygon being drawn and adds it as a new vlak with the default parameters. */
export function finishDraft() {
  if (S.draft.length < 3) return;
  const vl = { id: S.vlakken.length + 1, poly: S.draft.slice(), p: { ...S.defaults } };
  recompute(vl);
  S.vlakken.push(vl);
  S.draft = [];
  select(S.vlakken.length - 1);
  setMode('pan');
  update();
}

/** Deletes the selected vlak (after confirmation) and renumbers; in draw mode discards the draft. */
export function deleteSelected() {
  if (S.mode === 'draw' && S.draft.length) { S.draft = []; draw(); return; }
  const v = selV();
  if (!v) return toast('Selecteer eerst het vlak dat je wilt wissen.', true);
  if (!confirm(`Vlak ${v.id} wissen?`)) return;
  S.vlakken.splice(S.sel, 1);
  S.vlakken.forEach((x, i) => { x.id = i + 1; });
  S.sel = -1;
  syncInputs();
  update();
}

/* ======================= layout parameters ======================= */

/** Call after changing parameters of the selected vlak (or the defaults). */
export function paramsChanged() {
  const v = selV();
  if (v) recompute(v);
  update();
}

/** Rotates the strips by d degrees. */
export function turnBy(d) {
  cur().ang = normAng(cur().ang + d);
  syncInputs();
  paramsChanged();
}

/** Finds the direction and offset with the least waste for the selected vlak. */
export function optimizeSelected() {
  const vl = selV();
  if (!vl) return toast('Selecteer eerst een vlak.', true);
  if (!S.mPerUnit) { showTab('meet'); return toast('Stel eerst de schaal in.', true); }
  Object.assign(vl.p, optimizeLayout(vl, S.mPerUnit));
  syncInputs();
  paramsChanged();
  toast(`Vlak ${vl.id}: richting ${nf(vl.p.ang, 1)}° geeft het minste snijverlies.`);
}

/* ======================= scale ======================= */

/** Applies the scale 1:N from the input field. */
export function applyScaleN() {
  const n = +$('scaleN').value;
  if (!(n > 0)) return toast('Vul een geldig schaalgetal in.', true);
  S.mPerUnit = n * PT_M;
  S.scaleSrc = 'n';
  toast(`Schaal 1:${n} toegepast.`);
  update();
}

/** Calibrates the scale from the two measured points and the real length. */
export function applyCal() {
  const L = +$('calLen').value;
  if (S.cal.length < 2) return toast('Meet eerst een maat op de tekening met “Maat meten”.', true);
  if (!(L > 0)) return toast('Vul de werkelijke lengte in meters in.', true);
  S.mPerUnit = L / dist(S.cal[0], S.cal[1]);
  S.scaleSrc = 'cal';
  $('scaleN').value = Math.round(S.mPerUnit / PT_M);
  toast('');
  update();
}

/* ======================= snapping ======================= */

/** Switches snapping on or off (toolbar button / F3). */
export function setSnapOn(v) {
  SN.on = v;
  $('tSnap').setAttribute('aria-pressed', v);
  if (!v) S.snap = null;
  draw();
}
