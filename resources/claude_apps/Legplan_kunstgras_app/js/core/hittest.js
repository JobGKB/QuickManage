/**
 * Hit testing of vlakken against the pointer.
 * @module core/hittest
 */
import { S } from '../state.js';
import { HIT_PX } from '../config.js';
import { inPoly, segDist } from './geometry.js';
import { toS } from '../canvas/view.js';

/**
 * Vertex under screen point s. The selected vlak is tested first.
 * @param {Point} s  screen px
 * @returns {{v:number, i:number}|null} vlak index and vertex index
 */
export function hitVertexAll(s) {
  const order = S.vlakken.map((_, i) => i);
  if (S.sel >= 0) { order.splice(S.sel, 1); order.unshift(S.sel); }
  for (const vi of order) {
    const P = S.vlakken[vi].poly;
    for (let i = 0; i < P.length; i++) {
      const q = toS(P[i]);
      if (Math.hypot(q[0] - s[0], q[1] - s[1]) < HIT_PX) return { v: vi, i };
    }
  }
  return null;
}

/**
 * Nearest edge to screen point s within the hit radius.
 * @returns {{v:number, e:number}|null} vlak index and edge index
 */
export function hitEdgeAll(s) {
  let best = null, bd = HIT_PX;
  S.vlakken.forEach((vl, vi) => {
    const P = vl.poly;
    for (let i = 0; i < P.length; i++) {
      const d = segDist(s, toS(P[i]), toS(P[(i + 1) % P.length]));
      if (d < bd) { bd = d; best = { v: vi, e: i }; }
    }
  });
  return best;
}

/** Index of the top-most vlak containing pdf point p, or -1. */
export function hitVlak(p) {
  for (let i = S.vlakken.length - 1; i >= 0; i--) if (inPoly(p, S.vlakken[i].poly)) return i;
  return -1;
}
