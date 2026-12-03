/**
 * Canvas rendering and view (zoom/pan) management.
 *
 * Two-layer pdf background:
 *  - S.low: the page rendered once at load (max ~16 Mpx), scaled on the fly while panning/zooming;
 *  - S.hi : a sharp render of exactly the visible area, made 180 ms after the view stops changing.
 * On top: strips, pieces, outlines, badges, the polygon being drawn, calibration line and snap marker.
 *
 * @module canvas/renderer
 */
import { S } from '../state.js';
import { COLORS, RENDER } from '../config.js';
import { cssVar } from '../utils/dom.js';
import { nf } from '../utils/format.js';
import { dist, readableAngle } from '../core/geometry.js';
import { SN, cursorPt } from '../core/snap.js';
import { hitEdgeAll } from '../core/hittest.js';
import { toS } from './view.js';

let cv, ctx, host;
let CW = 0, CH = 0, DPR = 1;

/**
 * Binds the renderer to a canvas and keeps its bitmap size in sync with the container.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} container  element whose size the canvas follows
 */
export function initRenderer(canvas, container) {
  cv = canvas; ctx = cv.getContext('2d'); host = container;
  new ResizeObserver(resize).observe(host);
}

function resize() {
  DPR = window.devicePixelRatio || 1; CW = host.clientWidth; CH = host.clientHeight;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  S.hi = null; scheduleHi(); draw();
}

/* ======================= view operations ======================= */

/** Fits the whole page in the view. */
export function fit() {
  if (!S.vp) return;
  const z = Math.min(CW / S.vp.width, CH / S.vp.height) * 0.94;
  S.view = { z, x: (CW - S.vp.width * z) / 2, y: (CH - S.vp.height * z) / 2 };
  S.hi = null; scheduleHi(); draw();
}

/** Zooms to the bounding box of a set of pdf points. */
export function fitBox(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const z = Math.min(CW / ((x1 - x0) || 1), CH / ((y1 - y0) || 1)) * 0.78;
  S.view = { z, x: CW / 2 - (x0 + x1) / 2 * z, y: CH / 2 - (y0 + y1) / 2 * z };
  S.hi = null; scheduleHi(); draw();
}

/** Zooms by factor f around screen point (sx, sy). */
export function zoomAt(f, sx, sy) {
  const v = S.view, nz = Math.max(RENDER.minZoom, Math.min(RENDER.maxZoom, v.z * f));
  f = nz / v.z;
  S.view = { z: nz, x: sx - (sx - v.x) * f, y: sy - (sy - v.y) * f };
  scheduleHi(); draw();
}

/** Zooms by factor f around the centre of the canvas. */
export const zoomCenter = f => zoomAt(f, CW / 2, CH / 2);

/* ======================= sharp re-render ======================= */

/** Schedules a sharp render of the visible area once the view is idle. */
export function scheduleHi() {
  clearTimeout(S.hiTimer);
  if (S.page) S.hiTimer = setTimeout(renderHi, RENDER.hiResDelay);
}

async function renderHi() {
  const v = { ...S.view };
  if (v.z * DPR <= S.lowScale * 1.05) { S.hi = null; draw(); return; } // low-res bitmap is sharp enough
  if (S.hiTask) { try { S.hiTask.cancel(); } catch (e) { /* already finished */ } }
  if (!cv.width || !cv.height) return;
  const page = S.page, c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const vp = page.getViewport({ scale: v.z * DPR, offsetX: v.x * DPR, offsetY: v.y * DPR });
  const task = page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: 'rgba(0,0,0,0)' });
  S.hiTask = task;
  try { await task.promise; } catch (e) { return; } // cancelled
  if (page === S.page && v.z === S.view.z && v.x === S.view.x && v.y === S.view.y) { S.hi = { c, ...v }; draw(); }
}

/* ======================= drawing ======================= */

/** Builds a closed path of a pdf polygon in screen space. */
function pathS(poly) {
  ctx.beginPath();
  poly.forEach((p, i) => { const s = toS(p); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
}

/** Redraws the complete canvas from S. Cheap enough to call on every pointer move. */
export function draw() {
  if (!ctx) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, CW, CH);
  if (!S.page || !S.vp || !(S.low instanceof HTMLCanvasElement)) return;
  const v = S.view;

  // pdf background
  ctx.save(); ctx.translate(v.x, v.y); ctx.scale(v.z, v.z);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S.vp.width, S.vp.height);
  ctx.drawImage(S.low, 0, 0, S.vp.width, S.vp.height);
  ctx.restore();
  if (S.hi && S.hi.z === v.z && S.hi.x === v.x && S.hi.y === v.y) ctx.drawImage(S.hi.c, 0, 0, CW, CH);

  const mark = cssVar('--mark'), brand = cssVar('--brand');

  // strips and pieces
  S.vlakken.forEach(vl => {
    if (!vl.res) return;
    vl.res.strips.forEach((st, i) => {
      ctx.fillStyle = i % 2 ? COLORS.stripOdd : COLORS.stripEven;
      st.clip.forEach(pp => { pathS(pp); ctx.fill(); });
    });
    ctx.setLineDash([6, 4]); ctx.lineWidth = 1; ctx.strokeStyle = COLORS.pieceOutline;
    vl.res.pieces.forEach(pc => { pathS(pc.rect); ctx.stroke(); });
    ctx.setLineDash([]);
    drawLabels(vl.res);
  });

  // outlines and handles
  S.vlakken.forEach((vl, i) => {
    const on = i === S.sel;
    pathS(vl.poly); ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = on ? brand : mark; ctx.stroke();
    if (on && (S.mode === 'edit' || S.mode === 'pan')) vl.poly.forEach(p => handle(p, '#fff', brand));
  });
  S.vlakken.forEach((vl, i) => badge(vl, i === S.sel, brand));

  // polygon being drawn
  if (S.draft.length) {
    ctx.lineWidth = 2; ctx.strokeStyle = mark; ctx.beginPath();
    S.draft.forEach((p, i) => { const s = toS(p); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
    if (S.mode === 'draw' && S.hover) { const h = toS(cursorPt(S.hover)); ctx.lineTo(h[0], h[1]); }
    ctx.stroke();
    S.draft.forEach((p, i) => handle(p, i === 0 ? brand : '#fff', mark));
    if (S.mode === 'draw' && S.hover && S.mPerUnit) {
      const a = S.draft[S.draft.length - 1], b = cursorPt(S.hover);
      tag(toS(b), nf(dist(a, b) * S.mPerUnit) + ' m');
    }
  }

  // edge highlight in align mode
  if (S.mode === 'align' && S.hover) {
    const h = hitEdgeAll(toS(S.hover));
    if (h) {
      const pl = S.vlakken[h.v].poly, a = toS(pl[h.e]), b = toS(pl[(h.e + 1) % pl.length]);
      ctx.lineWidth = 6; ctx.strokeStyle = brand; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
  }

  // calibration line
  if (S.cal.length) {
    const pts = S.cal.slice();
    if (S.mode === 'cal' && S.cal.length === 1 && S.hover) pts.push(cursorPt(S.hover));
    ctx.strokeStyle = COLORS.calibration; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach((p, i) => { const s = toS(p); i ? ctx.lineTo(...s) : ctx.moveTo(...s); });
    ctx.stroke();
    pts.forEach(p => { const s = toS(p); ctx.beginPath(); ctx.arc(s[0], s[1], 4, 0, 7); ctx.fillStyle = COLORS.calibration; ctx.fill(); });
  }

  drawSnap();
}

/** Square vertex handle. */
function handle(p, fill, stroke) {
  const s = toS(p);
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
  ctx.fillRect(s[0] - 4, s[1] - 4, 8, 8); ctx.strokeRect(s[0] - 4, s[1] - 4, 8, 8);
}

/** Round number badge of a vlak, size relative to the vlak on screen. */
function badge(vl, on, brand) {
  if (!vl.label) return;
  const c = toS(vl.label), r = Math.max(13, Math.min(30, vl.size * S.view.z * 0.06));
  ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 7);
  ctx.fillStyle = on ? brand : '#fff'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = on ? brand : COLORS.badgeInk; ctx.stroke();
  ctx.fillStyle = on ? '#fff' : COLORS.badgeInk;
  ctx.font = `600 ${Math.round(r * 1.15)}px "Barlow Condensed", Barlow, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(vl.id), c[0], c[1] + 1);
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

/** Dark label next to the cursor (e.g. segment length while drawing). */
function tag(s, text) {
  ctx.font = '600 12px Barlow, sans-serif';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(23,34,28,0.88)'; ctx.fillRect(s[0] + 12, s[1] + 10, w, 20);
  ctx.fillStyle = '#fff'; ctx.fillText(text, s[0] + 17, s[1] + 24);
}

/** Piece labels ("3a  12,40 m") along the strip direction, only when they fit. */
function drawLabels(r) {
  const wS = r.wUnits * S.view.z;
  if (wS < 9) return;
  const fs = Math.max(9, Math.min(15, wS * 0.32)), t = readableAngle(r.th);
  ctx.font = `600 ${fs}px "Barlow Condensed", Barlow, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  r.pieces.forEach(pc => {
    const c = toS(pc.center), txt = `${pc.id}   ${nf(pc.len)} m`;
    if (ctx.measureText(txt).width > pc.lenUnits * S.view.z - 6) return;
    ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(t);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = COLORS.pieceLabel; ctx.fillText(txt, 0, 0);
    ctx.restore();
  });
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

/** Snap marker (shape depends on the snap type) plus highlight of the involved pdf lines. */
function drawSnap() {
  const sn = S.snap;
  if (!sn) return;
  const D = SN.data, col = COLORS.snap;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
  if (D) sn.segs.forEach(k => {
    const a = toS([D.s[4 * k], D.s[4 * k + 1]]), b = toS([D.s[4 * k + 2], D.s[4 * k + 3]]);
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  });
  ctx.globalAlpha = 1; ctx.lineWidth = 2;
  const [x, y] = toS(sn.p), m = 7;
  ctx.beginPath();
  if (sn.type === 'Snijpunt') { ctx.moveTo(x - m, y - m); ctx.lineTo(x + m, y + m); ctx.moveTo(x + m, y - m); ctx.lineTo(x - m, y + m); }
  else if (sn.type === 'Midden') { ctx.moveTo(x, y - m); ctx.lineTo(x + m, y + m * 0.8); ctx.lineTo(x - m, y + m * 0.8); ctx.closePath(); }
  else if (sn.prio === 3) { ctx.moveTo(x - m, y - m); ctx.lineTo(x + m, y - m); ctx.lineTo(x - m, y + m); ctx.lineTo(x + m, y + m); ctx.closePath(); }
  else ctx.rect(x - m, y - m, 2 * m, 2 * m);
  ctx.stroke();
  ctx.font = '600 11.5px Barlow, sans-serif';
  const w = ctx.measureText(sn.type).width + 10;
  ctx.fillStyle = col; ctx.fillRect(x + 10, y - 30, w, 18);
  ctx.fillStyle = '#fff'; ctx.fillText(sn.type, x + 15, y - 17);
  ctx.restore();
}
