/**
 * Low-level pdf-lib helpers for writing into an existing pdf page.
 * @module export/pdf-helpers
 */
import { winAnsi } from '../utils/format.js';

/**
 * Adds an Optional Content Group (pdf layer) to the document and returns
 * begin/end functions that wrap drawing operators in that layer, so the markup
 * can be switched on/off in Bluebeam Revu / Acrobat. Existing CAD layers are kept.
 * @param {Object} doc   pdf-lib PDFDocument
 * @param {Object} page  pdf-lib PDFPage
 * @param {string} name  layer name shown in the viewer
 * @returns {{begin:()=>void, end:()=>void}}
 */
export function addLayer(doc, page, name) {
  const { PDFName, PDFString, PDFArray, PDFDict, PDFRef, PDFOperator } = window.PDFLib;
  const ctx = doc.context, N = n => PDFName.of(n);
  const look = (d, k) => { const v = d.get(N(k)); return v instanceof PDFRef ? ctx.lookup(v) : v; };

  const ocg = ctx.obj({
    Type: 'OCG', Name: PDFString.of(name), Intent: 'View',
    Usage: { Print: { PrintState: 'ON' }, View: { ViewState: 'ON' }, Export: { ExportState: 'ON' } }
  });
  const ref = ctx.register(ocg);

  // catalogue: keep existing layers, add ours and switch it on by default
  const cat = doc.catalog;
  let ocp = look(cat, 'OCProperties');
  if (!(ocp instanceof PDFDict)) { ocp = ctx.obj({}); cat.set(N('OCProperties'), ocp); }
  let ocgs = look(ocp, 'OCGs');
  if (!(ocgs instanceof PDFArray)) { ocgs = ctx.obj([]); ocp.set(N('OCGs'), ocgs); }
  ocgs.push(ref);
  let D = look(ocp, 'D');
  if (!(D instanceof PDFDict)) { D = ctx.obj({}); ocp.set(N('D'), D); }
  if (!D.get(N('Name'))) D.set(N('Name'), PDFString.of('Standaard'));
  let on = look(D, 'ON');
  if (!(on instanceof PDFArray)) { on = ctx.obj([]); D.set(N('ON'), on); }
  on.push(ref);
  const order = look(D, 'Order');
  if (order instanceof PDFArray) order.push(ref); else D.set(N('Order'), ctx.obj([ref]));

  // page resources: /GKbLegplan -> layer (unique key)
  page.node.normalize();
  const res = page.node.Resources();
  let props = look(res, 'Properties');
  if (!(props instanceof PDFDict)) { props = ctx.obj({}); res.set(N('Properties'), props); }
  let key = 'GKbLegplan', i = 1;
  while (props.get(N(key))) key = 'GKbLegplan' + (++i);
  props.set(N(key), ref);

  return {
    begin: () => page.pushOperators(PDFOperator.of('BDC', [N('OC'), N(key)])),
    end: () => page.pushOperators(PDFOperator.of('EMC'))
  };
}

/**
 * Drawing "pen" that takes coordinates in pdf.js view space (y down, pt) and
 * converts them to pdf user space, so rotated pages come out right.
 * @param {Object} page  pdf-lib PDFPage
 * @param {Object} vp    pdf.js viewport at scale 1 of the same page
 * @param {Object} font  default pdf-lib font
 */
export function viewerPen(page, vp, font) {
  const { degrees } = window.PDFLib;
  const P = (x, y) => vp.convertToPdfPoint(x, y);
  const o = P(0, 0), x1 = P(1, 0);
  const ang = Math.atan2(x1[1] - o[1], x1[0] - o[0]) * 180 / Math.PI; // page rotation
  const svg = pts => pts.map((q, i) => { const p = P(q[0], q[1]); return (i ? 'L' : 'M') + p[0].toFixed(3) + ' ' + (-p[1]).toFixed(3); }).join(' ') + ' Z';
  return {
    P, ang, svg,
    poly: (pts, opt) => page.drawSvgPath(svg(pts), { x: 0, y: 0, ...opt }),
    rect: (x, y, w, h, opt) => page.drawSvgPath(svg([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]), { x: 0, y: 0, ...opt }),
    image: (img, x, y, w, h) => { const p = P(x, y + h); page.drawImage(img, { x: p[0], y: p[1], width: w, height: h, rotate: degrees(ang) }); },
    line: (x0, y0, x1_, y1_, t, color) => { const a = P(x0, y0), b = P(x1_, y1_); page.drawLine({ start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, thickness: t, color }); },
    text: (s, x, y, size, f, color, align) => {
      s = winAnsi(s);
      const w = (f || font).widthOfTextAtSize(s, size);
      const x0 = align === 'r' ? x - w : align === 'c' ? x - w / 2 : x;
      const p = P(x0, y);
      page.drawText(s, { x: p[0], y: p[1], size, font: f || font, color, rotate: degrees(ang) });
    }
  };
}
