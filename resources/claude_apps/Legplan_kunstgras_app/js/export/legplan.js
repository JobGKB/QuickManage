/**
 * Output 1: the source drawing with the legplan drawn on top, in its own pdf layer,
 * plus an optional title block with totals per vlak.
 * @module export/legplan
 */
import { S } from '../state.js';
import { COMPANY, PT_M } from '../config.js';
import { f1, f2, fitText } from '../utils/format.js';
import { readableAngle } from '../core/geometry.js';
import { addLayer, viewerPen } from './pdf-helpers.js';

/**
 * @typedef {Object} ExportMeta
 * @property {string} code       project code
 * @property {string} desc       description
 * @property {string} date       print date (dd-mm-jjjj)
 * @property {string} layerName  name of the pdf layer
 * @property {'rt'|'lt'|'rb'|'lb'|'none'} tbPos  title block position
 * @property {Uint8Array} logo   PNG bytes of the company logo
 */

/**
 * Builds the legplan pdf from the original file bytes.
 * @param {ExportMeta} meta
 * @returns {Promise<Uint8Array>}
 */
export async function buildLegplan(meta) {
  const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
  const doc = await PDFDocument.load(S.bytes.slice(0), { ignoreEncryption: true });
  const page = doc.getPage(S.pageNum - 1), vp = S.vp;
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pen = viewerPen(page, vp, font);
  const layer = addLayer(doc, page, meta.layerName);
  layer.begin();

  const dark = rgb(0.06, 0.24, 0.12), g1 = rgb(0.18, 0.48, 0.28), g2 = rgb(0.47, 0.73, 0.42), orange = rgb(0.85, 0.51, 0.17), ink = rgb(0.09, 0.13, 0.11);
  const list = S.vlakken.filter(v => v.res);

  list.forEach(vl => {
    const r = vl.res;
    r.strips.forEach((st, i) => st.clip.forEach(pp => pen.poly(pp, { color: i % 2 ? g2 : g1, opacity: 0.42, borderWidth: 0 })));
    r.pieces.forEach(pc => pen.poly(pc.rect, { borderColor: dark, borderWidth: 0.5, borderDashArray: [3, 2], borderOpacity: 0.9 }));
    pen.poly(vl.poly, { borderColor: orange, borderWidth: 1.4 });

    // piece labels along the strip direction (only when they fit)
    const t = readableAngle(r.th), c0 = pen.P(0, 0), c1 = pen.P(Math.cos(t), Math.sin(t));
    let dx = c1[0] - c0[0], dy = c1[1] - c0[1];
    const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI, up = [-dy, dx], fs = Math.max(2.5, Math.min(12, r.wUnits * 0.3));
    r.pieces.forEach(pc => {
      const txt = `${pc.id}   ${f2(pc.len)} m`, tw = bold.widthOfTextAtSize(txt, fs);
      if (tw > pc.lenUnits - 2) return;
      const c = pen.P(pc.center[0], pc.center[1]);
      page.drawText(txt, { x: c[0] - dx * tw / 2 - up[0] * fs * 0.35, y: c[1] - dy * tw / 2 - up[1] * fs * 0.35, size: fs, font: bold, color: dark, rotate: degrees(ang) });
    });

    // vlak number badge
    const rad = Math.max(6, Math.min(36, vl.size * 0.06)), c = pen.P(vl.label[0], vl.label[1]);
    page.drawCircle({ x: c[0], y: c[1], size: rad, color: rgb(1, 1, 1), borderColor: ink, borderWidth: Math.max(0.8, rad * 0.12) });
    const nfs = rad * 1.15;
    pen.text(String(vl.id), vl.label[0], vl.label[1] + nfs * 0.36, nfs, bold, ink, 'c');
  });

  if (meta.tbPos !== 'none') await drawTitleBlock(doc, pen, vp, list, meta, font, bold, ink);

  layer.end();
  return await doc.save();
}

/** Title block with logo, project data and a table of quantities per vlak; scales with the paper size. */
async function drawTitleBlock(doc, pen, vp, list, meta, font, bold, ink) {
  const { rgb } = window.PDFLib;
  const pos = meta.tbPos;
  const k = Math.max(1, Math.min(2.6, Math.max(vp.width, vp.height) / 842)); // 1 = A4, larger for A3/A1/A0
  const cols = [0, 34, 82, 126, 178, 226], W = 300 * k, fs = 7.2 * k, lh = 10.5 * k, pad = 7 * k;
  const head = 5, rows = list.length + 2, H = pad * 2 + head * lh + rows * lh * 0.95 + 4 * k;
  const m = 14 * k, x = pos[0] === 'r' ? vp.width - W - m : m, y = pos[1] === 'b' ? vp.height - H - m : m;
  pen.rect(x, y, W, H, { color: rgb(1, 1, 1), opacity: 0.94, borderColor: ink, borderWidth: 0.7 * k });

  const logo = await doc.embedPng(meta.logo), lgH = lh * 4.3, lgW = lgH * logo.width / logo.height, tx = x + pad + lgW + pad;
  pen.image(logo, x + pad, y + pad, lgW, lgH);

  let yy = y + pad + fs;
  pen.text(COMPANY, tx, yy, fs * 1.25, bold, ink); pen.text('Datum afdruk ' + meta.date, x + W - pad, yy, fs, font, ink, 'r'); yy += lh * 1.1;
  pen.text('Legplan kunstgras', tx, yy, fs * 1.1, bold, ink); yy += lh;
  pen.text(fitText('Projectcode: ' + (meta.code || '-'), font, fs, x + W - pad - tx), tx, yy, fs, font, ink); yy += lh;
  pen.text(fitText('Omschrijving: ' + (meta.desc || '-'), font, fs, x + W - pad - tx), tx, yy, fs, font, ink); yy += lh;
  pen.text(fitText(`Schaal 1:${Math.round(S.mPerUnit / PT_M)} · ${S.fileName}`, font, fs * 0.9, x + W - pad - tx), tx, yy, fs * 0.9, font, ink); yy += lh * 0.7;
  pen.line(x + pad, yy, x + W - pad, yy, 0.5 * k, ink); yy += lh * 0.9;

  const colX = i => x + pad + cols[i] * k + (i ? 40 * k : 0);
  const row = (cells, f) => cells.forEach((s, i) => s && pen.text(s, colX(i), yy, fs, f, ink, i ? 'r' : 'l'));
  row(['Vlak', 'Breedte m', 'Richting', 'Bruto m²', 'Netto m²', 'Snijverlies m²'], bold); yy += lh * 0.95;
  let G = 0, N = 0;
  list.forEach(vl => {
    const r = vl.res;
    G += r.gross; N += r.net;
    row([String(vl.id), f2(vl.p.w), f1(vl.p.ang) + '°', f1(r.gross), f1(r.net), `${f1(r.waste)} (${f1(r.waste / r.gross * 100)}%)`], font);
    yy += lh * 0.95;
  });
  row(['Totaal', '', '', f1(G), f1(N), `${f1(G - N)} (${f1((G - N) / G * 100)}%)`], bold);
}
