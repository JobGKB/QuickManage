/**
 * Legplan (strip layout) and snijplan (roll cutting plan) calculations.
 * Pure functions: they receive the scale explicitly and never touch the DOM.
 *
 * Domain terms:
 *   vlak       = drawn area (polygon) that gets artificial turf
 *   baan       = strip of turf with the roll width
 *   baanstuk   = piece of a strip inside the polygon (a strip can have several pieces for concave shapes)
 *   snijmarge  = extra length per strip end for cutting to size
 *   snijverlies= waste: gross (ordered) area − net (polygon) area
 *
 * @module core/layout
 */
import { area, clipHalf, crossIntervals, labelPoint, normAng } from './geometry.js';

/**
 * @typedef {Object} Piece  baanstuk
 * @property {string} id        e.g. "3" or "3a"/"3b" when a strip has several pieces
 * @property {number} w         width in m
 * @property {number} len       length in m, including both cutting margins
 * @property {number} area      w × len in m²
 * @property {number} lenUnits  length in pdf units (for label fitting)
 * @property {Point[]} rect     rectangle in pdf units
 * @property {Point} center     centre in pdf units
 *
 * @typedef {Object} LayoutResult
 * @property {number} gross   ordered area in m² (sum of piece areas)
 * @property {number} net     polygon area in m²
 * @property {number} waste   gross − net in m²
 * @property {Piece[]} pieces
 * @property {Array<{no:number, clip:Point[][]}>} strips  strip shapes clipped to the polygon (pdf units)
 * @property {number} th      direction in radians
 * @property {number} wUnits  strip width in pdf units
 * @property {number} lm      total running metres
 */

/**
 * Generates the strips for a vlak and clips them to its outline.
 *
 * Works in a rotated metric frame: u = across the strips, v = along the strips (roll direction).
 * Strips start at umin − offset and are w wide. For each strip the polygon is sampled at the
 * strip edges and at every vertex inside the strip, giving the covered v-intervals; overlapping
 * intervals are merged into pieces and extended by the cutting margin on both ends.
 *
 * @param {import('../state.js').Vlak} vl
 * @param {number} angDeg   direction in degrees
 * @param {number} off      offset in m
 * @param {boolean} full    false = only compute totals (fast path for the optimiser)
 * @param {number} m        metres per pdf unit
 * @returns {LayoutResult}
 */
export function layout(vl, angDeg, off, full, m) {
  const { w, marg } = vl.p;
  const th = angDeg * Math.PI / 180, d = [Math.cos(th), Math.sin(th)], nn = [-Math.sin(th), Math.cos(th)];
  // to the rotated metric frame [u, v] and back to pdf units
  const P = vl.poly.map(p => [(p[0] * nn[0] + p[1] * nn[1]) * m, (p[0] * d[0] + p[1] * d[1]) * m]);
  const back = q => [(q[0] * nn[0] + q[1] * d[0]) / m, (q[0] * nn[1] + q[1] * d[1]) / m];

  let umin = Infinity, umax = -Infinity;
  P.forEach(p => { umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); });
  const o = ((off % w) + w) % w, base = umin - o, eps = 1e-6;
  const pieces = [], strips = [];
  let gross = 0, stripNo = 0;

  for (let k = 0; ; k++) {
    const u0 = base + k * w, u1 = u0 + w;
    if (u0 >= umax - 1e-9) break;
    if (u1 <= umin + 1e-9) continue;

    // sample positions: strip edges + every vertex inside the strip (just left and right of it)
    const samples = [Math.max(u0, umin) + eps, Math.min(u1, umax) - eps];
    P.forEach(p => { if (p[0] > u0 && p[0] < u1) samples.push(p[0] - eps, p[0] + eps); });
    const ivs = [];
    samples.forEach(u => { if (u > umin && u < umax) ivs.push(...crossIntervals(P, u)); });
    if (!ivs.length) continue;

    // merge overlapping v-intervals into pieces
    ivs.sort((a, b) => a[0] - b[0]);
    const merged = [ivs[0].slice()];
    for (let i = 1; i < ivs.length; i++) {
      const last = merged[merged.length - 1];
      if (ivs[i][0] <= last[1] + 1e-6) last[1] = Math.max(last[1], ivs[i][1]);
      else merged.push(ivs[i].slice());
    }
    const valid = merged.filter(iv => iv[1] - iv[0] > 1e-3);
    if (!valid.length) continue;

    stripNo++;
    const strip = { no: stripNo, clip: [] };
    if (full) {
      const c = clipHalf(clipHalf(P, u0, true), u1, false);
      if (c.length >= 3) strip.clip.push(c.map(back));
    }
    valid.forEach((iv, j) => {
      const a = iv[0] - marg, b = iv[1] + marg, len = b - a;
      gross += w * len;
      if (full) pieces.push({
        id: valid.length > 1 ? stripNo + String.fromCharCode(97 + j) : String(stripNo),
        w, len, area: w * len, lenUnits: len / m,
        rect: [[u0, a], [u1, a], [u1, b], [u0, b]].map(back),
        center: back([(u0 + u1) / 2, (a + b) / 2])
      });
    });
    strips.push(strip);
  }

  const net = area(P);
  return { gross, net, waste: gross - net, pieces, strips, th, wUnits: w / m, lm: pieces.reduce((s, p) => s + p.len, 0) };
}

/**
 * @typedef {Object} CutPlan
 * @property {number} L      roll length in m
 * @property {Array<{no:number, items:Array<{id:string,len:number,split:boolean}>, rest:number}>} rolls
 * @property {number} seams  number of cross seams (pieces longer than a roll)
 * @property {number} rest   total remaining length on all rolls in m
 */

/**
 * Cutting plan: pieces longer than a roll are split (cross seam), then all parts are
 * packed onto rolls with first-fit-decreasing.
 * @param {Piece[]} pieces
 * @param {number} L  roll length in m; ≤ 0 means no plan
 * @returns {CutPlan|null}
 */
export function snijplan(pieces, L) {
  if (!(L > 0)) return null;
  const parts = [];
  let seams = 0;
  pieces.forEach(p => {
    if (p.len <= L + 1e-9) parts.push({ id: p.id, len: p.len, split: false });
    else {
      let rem = p.len, i = 1;
      while (rem > 1e-9) { const s = Math.min(L, rem); parts.push({ id: p.id + '-' + i, len: s, split: true }); rem -= s; i++; }
      seams += i - 2;
    }
  });
  parts.sort((a, b) => b.len - a.len);
  const rolls = [];
  parts.forEach(pt => {
    let r = rolls.find(r => r.rest >= pt.len - 1e-9);
    if (!r) { r = { no: rolls.length + 1, items: [], rest: L }; rolls.push(r); }
    r.items.push(pt);
    r.rest -= pt.len;
  });
  return { L, rolls, seams, rest: rolls.reduce((s, r) => s + Math.max(0, r.rest), 0) };
}

/**
 * Recomputes all derived data of a vlak in place (label position, size, layout, cutting plan).
 * @param {import('../state.js').Vlak} vl
 * @param {number|null} m   metres per pdf unit (null: scale unknown → no layout)
 * @param {number} rollLen  roll length in m
 */
export function computeVlak(vl, m, rollLen) {
  vl.label = labelPoint(vl.poly);
  const xs = vl.poly.map(p => p[0]), ys = vl.poly.map(p => p[1]);
  vl.size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  vl.res = m ? layout(vl, vl.p.ang, vl.p.off, true, m) : null;
  vl.plan = vl.res ? snijplan(vl.res.pieces, rollLen) : null;
}

/**
 * Searches the direction and offset with the least waste.
 * Coarse grid (0.5° × w/12) followed by a fine grid around the best direction (0.1° × w/40).
 * @returns {{ang:number, off:number}}
 */
export function optimizeLayout(vl, m) {
  let best = { g: Infinity, a: 0, o: 0 };
  for (let a = 0; a < 180; a += 0.5) for (let k = 0; k < 12; k++) {
    const o = vl.p.w * k / 12, g = layout(vl, a, o, false, m).gross;
    if (g < best.g - 1e-9) best = { g, a, o };
  }
  for (let a = best.a - 0.5; a <= best.a + 0.5; a += 0.1) for (let k = 0; k < 40; k++) {
    const o = vl.p.w * k / 40, g = layout(vl, a, o, false, m).gross;
    if (g < best.g - 1e-9) best = { g, a, o };
  }
  return { ang: normAng(best.a), off: +best.o.toFixed(3) };
}

/**
 * Direction and offset so the strips run parallel to edge e of the polygon,
 * with a strip edge exactly on that polygon edge.
 * @param {Point[]} poly
 * @param {number} e  edge index (edge from poly[e] to poly[e+1])
 * @param {number} w  strip width in m
 * @param {number} m  metres per pdf unit
 * @returns {{ang:number, off:number}}
 */
export function alignToEdge(poly, e, w, m) {
  const a = poly[e], b = poly[(e + 1) % poly.length];
  let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  ang = ((ang % 180) + 180) % 180;
  const th = ang * Math.PI / 180, nn = [-Math.sin(th), Math.cos(th)];
  const ue = (a[0] * nn[0] + a[1] * nn[1]) * m, umin = Math.min(...poly.map(q => (q[0] * nn[0] + q[1] * nn[1]) * m));
  return { ang: +ang.toFixed(2), off: (((umin - ue) % w) + w) % w };
}
