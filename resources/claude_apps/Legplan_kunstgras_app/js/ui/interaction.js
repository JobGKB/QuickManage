/**
 * Pointer, wheel and keyboard handling on the drawing area.
 *
 * Pointer gestures per mode:
 *   any   middle/right button or Space+drag → pan
 *   pan   drag → pan; click without moving → select vlak under cursor
 *   cal   click two points
 *   draw  click vertices; click first point / double click / Enter closes
 *   edit  drag vertex; Alt+click removes vertex; double click on edge adds vertex
 *   align click an edge
 *
 * F1 opens the help dialog; while a dialog is open the other shortcuts are disabled.
 *
 * @module ui/interaction
 */
import { S, selV } from '../state.js';
import { HIT_PX } from '../config.js';
import { $ } from '../utils/dom.js';
import { dist } from '../core/geometry.js';
import { alignToEdge } from '../core/layout.js';
import { SN, cursorPt, findSnap, snapModes } from '../core/snap.js';
import { hitEdgeAll, hitVertexAll, hitVlak } from '../core/hittest.js';
import { toP, toS } from '../canvas/view.js';
import { draw, scheduleHi, zoomAt } from '../canvas/renderer.js';
import { recompute, select, update } from './panels.js';
import { setMode } from './modes.js';
import { deleteSelected, finishDraft, setSnapOn } from './actions.js';
import { openHelp } from './help.js';

let cv;

/** Screen coordinates of a pointer event relative to the canvas. */
const screenPt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

/** Attaches all canvas and keyboard handlers. */
export function initInteraction(canvas) {
  cv = canvas;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', () => endDrag(null));
  cv.addEventListener('pointerleave', () => { S.hover = null; S.snap = null; draw(); });
  cv.addEventListener('dblclick', onDoubleClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
}

function onWheel(e) {
  e.preventDefault();
  const [sx, sy] = screenPt(e);
  zoomAt(Math.pow(1.0018, -e.deltaY * (e.deltaMode === 1 ? 30 : 1)), sx, sy);
}

function onPointerDown(e) {
  if (!S.page) return;
  cv.setPointerCapture(e.pointerId);
  const s = screenPt(e), p = toP(...s);
  S.shift = e.shiftKey;
  /** Starts a pan drag; click=true means "select on release if the pointer did not move". */
  const pan = (click, grab = true) => {
    S.drag = { type: 'pan', sx: s[0], sy: s[1], vx: S.view.x, vy: S.view.y, click };
    if (grab) cv.style.cursor = 'grabbing';
  };

  if (e.button === 1 || e.button === 2 || S.space) return pan(false);
  if (S.mode === 'pan') return pan(true);

  if (S.mode === 'cal') {
    S.cal.push(cursorPt(p));
    if (S.cal.length >= 2) { S.cal = S.cal.slice(0, 2); setMode('pan'); $('calLen').focus(); }
    draw();
    return;
  }

  if (S.mode === 'draw') {
    const q = cursorPt(p);
    if (S.draft.length >= 3) { // click on (or snap to) the first point closes the polygon
      const f = toS(S.draft[0]), fq = toS(q);
      if (Math.hypot(f[0] - s[0], f[1] - s[1]) < HIT_PX || Math.hypot(f[0] - fq[0], f[1] - fq[1]) < 0.5) { finishDraft(); return; }
    }
    S.draft.push(q); S.snap = null; draw();
    return;
  }

  if (S.mode === 'edit') {
    const h = hitVertexAll(s);
    if (h && e.altKey) {
      const P = S.vlakken[h.v].poly;
      if (P.length > 3) { P.splice(h.i, 1); select(h.v); update(); }
      return;
    }
    if (h) { select(h.v); S.drag = { type: 'vtx', v: h.v, i: h.i }; return; }
    return pan(true, false); // keep the crosshair cursor in edit mode
  }

  if (S.mode === 'align') {
    if (!S.mPerUnit) return;
    const h = hitEdgeAll(s);
    if (!h) return;
    const vl = S.vlakken[h.v];
    Object.assign(vl.p, alignToEdge(vl.poly, h.e, vl.p.w, S.mPerUnit));
    select(h.v); setMode('pan'); update();
  }
}

function onPointerMove(e) {
  if (!S.page) return;
  const s = screenPt(e);
  S.hover = toP(...s); S.shift = e.shiftKey; S.ctrl = e.ctrlKey || e.metaKey;
  const d = S.drag;
  const ortho = S.mode === 'draw' && S.shift && S.draft.length;
  S.snap = snapModes() && !ortho ? findSnap(S.hover, d && d.type === 'vtx' ? { v: d.v, i: d.i } : null) : null;

  if (d && d.type === 'pan') {
    if (Math.hypot(s[0] - d.sx, s[1] - d.sy) > 4) d.click = false;
    S.view.x = d.vx + s[0] - d.sx; S.view.y = d.vy + s[1] - d.sy;
    scheduleHi();
  } else if (d && d.type === 'vtx') {
    const vl = S.vlakken[d.v];
    vl.poly[d.i] = S.snap ? S.snap.p : S.hover;
    recompute(vl);
  }
  if (S.mode === 'edit' && !d) cv.style.cursor = hitVertexAll(s) ? 'move' : 'crosshair';
  draw();
}

function endDrag(e) {
  const d = S.drag;
  S.drag = null;
  if (!d) return;
  if (d.type === 'vtx') { S.snap = null; update(); }
  if (d.type === 'pan' && d.click && e) { select(hitVlak(toP(...screenPt(e)))); update(); }
  if (S.mode === 'pan') cv.style.cursor = 'grab';
}

function onDoubleClick(e) {
  const s = screenPt(e);
  if (S.mode === 'draw') {
    // a double click also produced two clicks: drop the duplicate points
    while (S.draft.length >= 2 && dist(toS(S.draft[S.draft.length - 1]), toS(S.draft[S.draft.length - 2])) < 6) S.draft.pop();
    if (S.draft.length >= 3) finishDraft();
    return;
  }
  if (S.mode === 'edit' && !hitVertexAll(s)) {
    const h = hitEdgeAll(s);
    if (h) { S.vlakken[h.v].poly.splice(h.e + 1, 0, toP(...s)); select(h.v); update(); }
  }
}

function onKeyDown(e) {
  if (e.key === 'F1') { e.preventDefault(); openHelp(); return; }
  if (document.querySelector('dialog[open]')) return; // no drawing shortcuts while a dialog is open
  if (e.target.matches('input,select,textarea')) return;
  if (e.code === 'Space') { S.space = true; e.preventDefault(); }
  if (e.key === 'Escape') setMode('pan');
  if (e.key === 'F3') { e.preventDefault(); setSnapOn(!SN.on); }
  if (e.key === 'Control' || e.key === 'Meta') { S.ctrl = true; S.snap = null; draw(); }
  if (S.mode === 'draw') {
    if (e.key === 'Enter') finishDraft();
    if (e.key === 'Backspace') { S.draft.pop(); draw(); e.preventDefault(); }
  } else if (e.key === 'Delete' && selV()) deleteSelected();
  if (e.key === 'Shift') { S.shift = true; draw(); }
}

function onKeyUp(e) {
  if (e.code === 'Space') S.space = false;
  if (e.key === 'Control' || e.key === 'Meta') S.ctrl = false;
  if (e.key === 'Shift') { S.shift = false; draw(); }
}
