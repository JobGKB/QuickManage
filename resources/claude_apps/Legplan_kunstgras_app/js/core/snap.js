/**
 * Snapping to the vector content of the pdf (CAD-like object snaps).
 *
 * On page load, `extractVectors` walks the pdf.js operator list, converts every
 * line, rectangle and Bézier curve to straight segments in pdf units and stores
 * them in a uniform grid index. `findSnap` queries that index around the cursor.
 *
 * Snap priority (lower wins, then distance): 0 vertex of a vlak,
 * 1 end point / intersection, 2 midpoint, 3 nearest point on a line.
 *
 * @module core/snap
 */
import { S } from '../state.js';
import { SNAP } from '../config.js';
import { dist, orthoSnap, projSeg, segDist, segInter } from './geometry.js';

/** Snap settings (toggled in the "Meten" tab) and extracted data. */
export const SN = {
  on: true,      // master switch (toolbar / F3)
  end: true,     // end points
  int: true,     // intersections
  mid: true,     // midpoints
  near: false,   // nearest point on line
  vlak: true,    // vertices / edges of drawn vlakken
  tol: SNAP.tolerancePx,
  data: null,    // spatial index, see extractVectors
  token: 0       // increases per page load; cancels stale extractions
};

/* Segment flags: bit 1 = part of a curve (no midpoint snap), bit 2 = start is a real end point, bit 4 = end is a real end point */
const F_CURVE = 1, F_START = 2, F_END = 4;

/**
 * Reads all lines and curves from a pdf page into a grid index (SN.data).
 * Runs asynchronously and yields to the UI every 16k operators.
 * @param {Object} page   pdf.js PDFPageProxy
 * @param {Object} vp     pdf.js viewport at scale 1
 * @param {number} token  value of SN.token at the start; extraction stops when it changes
 * @param {(msg:string)=>void} onStatus  status text callback
 */
export async function extractVectors(page, vp, token, onStatus) {
  const { OPS: O, Util: U } = window.pdfjsLib, MAX = SNAP.maxSegments;
  onStatus('Lijnen in de tekening herkennen…');
  const ol = await page.getOperatorList();
  if (token !== SN.token) return;

  const seg = [], flg = [];
  let ctm = vp.transform.slice(), capped = false;
  const stack = [];
  const tp = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
  const add = (a, b, f) => {
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-3) return;
    if (flg.length >= MAX) { capped = true; return; }
    seg.push(a[0], a[1], b[0], b[1]); flg.push(f);
  };
  // cubic Bézier → 8 straight segments
  const bez = (p0, p1, p2, p3) => {
    const n = 8; let prev = p0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      const q = [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
      add(prev, q, F_CURVE | (i === 1 ? F_START : 0) | (i === n ? F_END : 0));
      prev = q;
    }
  };

  const fa = ol.fnArray, aa = ol.argsArray;
  for (let i = 0; i < fa.length && !capped; i++) {
    const fn = fa[i], a = aa[i];
    if (fn === O.save) stack.push(ctm.slice());
    else if (fn === O.restore) { if (stack.length) ctm = stack.pop(); }
    else if (fn === O.transform) ctm = U.transform(ctm, a);
    else if (fn === O.paintFormXObjectBegin) { stack.push(ctm.slice()); if (a && a[0] && a[0].length === 6) ctm = U.transform(ctm, a[0]); }
    else if (fn === O.paintFormXObjectEnd) { if (stack.length) ctm = stack.pop(); }
    else if (fn === O.constructPath) {
      const ops = a[0], args = a[1];
      let j = 0, cur = null, start = null;
      for (let k = 0; k < ops.length; k++) {
        const op = ops[k];
        if (op === O.moveTo) { cur = start = tp(args[j], args[j + 1]); j += 2; }
        else if (op === O.lineTo) { const q = tp(args[j], args[j + 1]); j += 2; if (cur) add(cur, q, F_START | F_END); cur = q; if (!start) start = q; }
        else if (op === O.curveTo) { const q = tp(args[j + 4], args[j + 5]); if (cur) bez(cur, tp(args[j], args[j + 1]), tp(args[j + 2], args[j + 3]), q); j += 6; cur = q; }
        else if (op === O.curveTo2) { const q = tp(args[j + 2], args[j + 3]); if (cur) bez(cur, cur, tp(args[j], args[j + 1]), q); j += 4; cur = q; }
        else if (op === O.curveTo3) { const q = tp(args[j + 2], args[j + 3]); if (cur) bez(cur, tp(args[j], args[j + 1]), q, q); j += 4; cur = q; }
        else if (op === O.rectangle) {
          const x = args[j], y = args[j + 1], w = args[j + 2], h = args[j + 3]; j += 4;
          const c = [tp(x, y), tp(x + w, y), tp(x + w, y + h), tp(x, y + h)];
          for (let m = 0; m < 4; m++) add(c[m], c[(m + 1) % 4], F_START | F_END);
          cur = start = c[0];
        }
        else if (op === O.closePath) { if (cur && start) add(cur, start, F_START | F_END); cur = start; }
      }
    }
    if ((i & 16383) === 0) { await new Promise(r => setTimeout(r)); if (token !== SN.token) return; }
  }

  // uniform grid index: every segment is registered in all cells it passes
  const n = flg.length, S4 = new Float64Array(seg), F = Uint8Array.from(flg);
  const cell = Math.max(vp.width, vp.height) / SNAP.gridCells, grid = new Map();
  const key = (ix, iy) => ix * 100003 + iy;
  for (let k = 0; k < n; k++) {
    const o = 4 * k, x1 = S4[o], y1 = S4[o + 1], x2 = S4[o + 2], y2 = S4[o + 3];
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (cell * 0.5)));
    let last = -1;
    for (let t = 0; t <= steps; t++) {
      const kk = key(Math.floor((x1 + (x2 - x1) * t / steps) / cell), Math.floor((y1 + (y2 - y1) * t / steps) / cell));
      if (kk === last) continue;
      last = kk;
      let arr = grid.get(kk);
      if (!arr) grid.set(kk, arr = []);
      if (arr[arr.length - 1] !== k) arr.push(k);
    }
  }
  if (token !== SN.token) return;

  const stamp = new Uint32Array(n);
  let st = 0;
  SN.data = {
    n, s: S4, f: F,
    /** Segment indices with a cell within radius r of p (deduplicated). */
    query(p, r) {
      st++;
      const out = [];
      const x0 = Math.floor((p[0] - r) / cell), x1 = Math.floor((p[0] + r) / cell), y0 = Math.floor((p[1] - r) / cell), y1 = Math.floor((p[1] + r) / cell);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return out;
      for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) {
        const arr = grid.get(key(ix, iy));
        if (!arr) continue;
        for (const k of arr) if (stamp[k] !== st) { stamp[k] = st; out.push(k); }
      }
      return out;
    }
  };
  onStatus(n
    ? `${n.toLocaleString('nl-NL')} lijnstukken herkend${capped ? ' (maximum bereikt)' : ''}.`
    : 'Geen lijnen gevonden. Is de tekening gescand? Snappen werkt dan alleen op vlakken.');
}

/**
 * @typedef {Object} SnapHit
 * @property {Point} p       snapped point in pdf units
 * @property {string} type   label shown next to the marker
 * @property {number} prio   0..3, see module doc
 * @property {number} d      distance to the cursor in pdf units
 * @property {number[]} segs indices of the pdf segments involved (for highlighting)
 */

/**
 * Best snap point near p.
 * @param {Point} p  cursor in pdf units
 * @param {{v:number,i:number}|null} excl  vertex being dragged (excluded from vertex snaps)
 * @returns {SnapHit|null}
 */
export function findSnap(p, excl) {
  if (!SN.on || S.ctrl || !p) return null;
  const r = SN.tol / S.view.z;
  let best = null;
  const take = (q, type, prio, segs) => {
    const d = dist(p, q);
    if (d > r) return;
    if (!best || prio < best.prio || (prio === best.prio && d < best.d)) best = { p: q, type, prio, d, segs: segs || [] };
  };

  if (SN.vlak) {
    S.vlakken.forEach((vl, vi) => vl.poly.forEach((q, i) => { if (!(excl && excl.v === vi && excl.i === i)) take(q, 'Hoekpunt vlak', 0); }));
    S.draft.forEach(q => take(q, 'Hoekpunt vlak', 0));
  }

  const D = SN.data;
  if (D) {
    const ids = D.query(p, r).filter(k => { const o = 4 * k; return segDist(p, [D.s[o], D.s[o + 1]], [D.s[o + 2], D.s[o + 3]]) <= r; });
    const A = k => [D.s[4 * k], D.s[4 * k + 1]], B = k => [D.s[4 * k + 2], D.s[4 * k + 3]];
    if (SN.end) ids.forEach(k => { if (D.f[k] & F_START) take(A(k), 'Eindpunt', 1, [k]); if (D.f[k] & F_END) take(B(k), 'Eindpunt', 1, [k]); });
    if (SN.int) {
      const max = SNAP.maxIntersectCandidates;
      const L = ids.length > max ? ids.map(k => [k, segDist(p, A(k), B(k))]).sort((x, y) => x[1] - y[1]).slice(0, max).map(x => x[0]) : ids;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const q = segInter(A(L[i]), B(L[i]), A(L[j]), B(L[j]));
        if (q) take(q, 'Snijpunt', 1, [L[i], L[j]]);
      }
    }
    if (SN.mid) ids.forEach(k => { if (!(D.f[k] & F_CURVE)) { const a = A(k), b = B(k); take([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 'Midden', 2, [k]); } });
    if (SN.near) ids.forEach(k => take(projSeg(p, A(k), B(k)), 'Op lijn', 3, [k]));
  }

  if (SN.vlak && SN.near) S.vlakken.forEach((vl, vi) => {
    const P = vl.poly;
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length;
      if (excl && excl.v === vi && (excl.i === i || excl.i === j)) continue;
      take(projSeg(p, P[i], P[j]), 'Op zijde vlak', 3);
    }
  });
  return best;
}

/** True when the current interaction uses snapping. */
export const snapModes = () => S.mode === 'draw' || S.mode === 'cal' || (S.drag && S.drag.type === 'vtx');

/** The point a click produces: the orthogonal constraint (Shift) wins over snapping. */
export function cursorPt(raw) {
  if (S.mode === 'draw' && S.shift && S.draft.length) return orthoSnap(raw, S.draft);
  return S.snap ? S.snap.p : raw;
}
