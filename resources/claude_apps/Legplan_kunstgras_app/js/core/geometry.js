/**
 * Pure 2-D geometry. Points are [x, y] arrays, polygons are arrays of points
 * (implicitly closed). No application state, no DOM: safe to unit test.
 * @module core/geometry
 */

/** Euclidean distance between two points. */
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Absolute area of a simple polygon (shoelace formula). */
export function area(P) {
  let a = 0;
  for (let i = 0, n = P.length; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

/** Point-in-polygon test (even-odd ray casting). */
export function inPoly(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/**
 * A point guaranteed to lie inside the polygon, for placing the number badge.
 * Uses the centroid when it is inside; otherwise the middle of the widest
 * horizontal span through the vertical centre (handles L- and U-shapes).
 */
export function labelPoint(P) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = P.length; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n], f = p[0] * q[1] - q[0] * p[1];
    a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f;
  }
  if (Math.abs(a) > 1e-9) { const c = [cx / (3 * a), cy / (3 * a)]; if (inPoly(c, P)) return c; }
  const ys = P.map(p => p[1]), y = (Math.min(...ys) + Math.max(...ys)) / 2, xs = [];
  for (let i = 0, n = P.length; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n];
    if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]));
  }
  xs.sort((m, n) => m - n);
  let best = [P[0][0], P[0][1]], bw = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > bw) { bw = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, y]; }
  return best;
}

/** Shortest distance from point p to segment a-b. */
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Projection of point p onto segment a-b (clamped to the segment). */
export function projSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return [a[0] + t * dx, a[1] + t * dy];
}

/** Intersection point of segments a-b and c-d, or null when they do not cross (or are parallel). */
export function segInter(a, b, c, d) {
  const r1 = b[0] - a[0], r2 = b[1] - a[1], s1 = d[0] - c[0], s2 = d[1] - c[1], den = r1 * s2 - r2 * s1;
  if (Math.abs(den) < 1e-9 * (Math.hypot(r1, r2) * Math.hypot(s1, s2) + 1e-12)) return null;
  const t = ((c[0] - a[0]) * s2 - (c[1] - a[1]) * s1) / den, u = ((c[0] - a[0]) * r2 - (c[1] - a[1]) * r1) / den, e = 1e-6;
  if (t < -e || t > 1 + e || u < -e || u > 1 + e) return null;
  return [a[0] + t * r1, a[1] + t * r2];
}

/**
 * Clips a polygon against the vertical line x = val (Sutherland–Hodgman, one edge).
 * @param {boolean} keepGreater  keep the part with x >= val (true) or x <= val (false)
 */
export function clipHalf(P, val, keepGreater) {
  const out = [], n = P.length;
  if (!n) return out;
  const inside = p => (keepGreater ? p[0] >= val : p[0] <= val);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (val - a[0]) / (b[0] - a[0]); out.push([val, a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}

/**
 * Intervals [y0, y1] where the vertical line x = u lies inside the polygon.
 * @returns {Array<[number, number]>} sorted intervals
 */
export function crossIntervals(P, u) {
  const vs = [];
  for (let i = 0, n = P.length; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    if ((a[0] <= u && b[0] > u) || (b[0] <= u && a[0] > u)) vs.push(a[1] + (u - a[0]) / (b[0] - a[0]) * (b[1] - a[1]));
  }
  vs.sort((x, y) => x - y);
  const iv = [];
  for (let i = 0; i + 1 < vs.length; i += 2) iv.push([vs[i], vs[i + 1]]);
  return iv;
}

/**
 * Orthogonal ("haaks") constraint while drawing: rounds the direction of the new
 * segment to a multiple of 90° relative to the previous segment (or the x-axis).
 * @param {Point} p      raw cursor position
 * @param {Point[]} draft points placed so far (at least one)
 */
export function orthoSnap(p, draft) {
  const a = draft[draft.length - 1], dx = p[0] - a[0], dy = p[1] - a[1];
  let ref = 0;
  if (draft.length >= 2) { const b = draft[draft.length - 2]; ref = Math.atan2(a[1] - b[1], a[0] - b[0]); }
  const L = Math.hypot(dx, dy), q = Math.round((Math.atan2(dy, dx) - ref) / (Math.PI / 2)) * (Math.PI / 2) + ref;
  return [a[0] + Math.cos(q) * L, a[1] + Math.sin(q) * L];
}

/** Normalises an angle in radians to (-90°, 90°] so text along it is never upside down. */
export function readableAngle(th) {
  let t = th;
  while (t > Math.PI / 2 + 1e-9) t -= Math.PI;
  while (t <= -Math.PI / 2) t += Math.PI;
  return t;
}

/** Normalises a direction in degrees to [0, 180) with 2 decimals (strips have no orientation). */
export const normAng = a => +((((a % 180) + 180) % 180).toFixed(2));
