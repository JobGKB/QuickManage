/**
 * Output 2: one A4 specification pdf per vlak (cut-out of the drawing,
 * quantities, table of pieces and the roll cutting plan).
 * @module export/spec
 */
import { S, baseName } from '../state.js';
import { COMPANY, PT_M } from '../config.js';
import { f1, f2, fitText, winAnsi } from '../utils/format.js';

/**
 * Renders the area around a vlak from a (legplan) pdf page to a JPEG.
 * @param {Object} page  pdf.js PDFPageProxy
 * @param {import('../state.js').Vlak} vl
 * @returns {Promise<{bytes:Uint8Array, w:number, h:number}>}
 */
export async function renderCrop(page, vl) {
  const xs = vl.poly.map(p => p[0]), ys = vl.poly.map(p => p[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const mg = Math.max(12, Math.max(x1 - x0, y1 - y0) * 0.06);
  x0 -= mg; x1 += mg; y0 -= mg; y1 += mg;
  const bw = x1 - x0, bh = y1 - y0, s = Math.min(8, 2400 / Math.max(bw, bh));
  const c = document.createElement('canvas');
  c.width = Math.ceil(bw * s); c.height = Math.ceil(bh * s);
  const cx = c.getContext('2d');
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
  const vp = page.getViewport({ scale: s, offsetX: -x0 * s, offsetY: -y0 * s });
  await page.render({ canvasContext: cx, viewport: vp }).promise;
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
}

/**
 * Builds the specification pdf for one vlak.
 * @param {import('../state.js').Vlak} vl
 * @param {{bytes:Uint8Array, w:number, h:number}} img  cut-out from renderCrop
 * @param {import('./legplan.js').ExportMeta} meta
 * @returns {Promise<Uint8Array>}
 */
export async function buildSpec(vl, img, meta) {
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle(`Legplan vlak ${vl.id} – ${meta.code || baseName()}`);
  doc.setAuthor(COMPANY);
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(meta.logo), lgAR = logo.width / logo.height;

  // A4 portrait in pt, margins, colours
  const W = 595.28, H = 841.89, M = 40, FOOT = 34;
  const ink = rgb(0.09, 0.13, 0.11), mut = rgb(0.34, 0.38, 0.36), lineC = rgb(0.75, 0.79, 0.75);
  const brand = rgb(0.263, 0.494, 0.125), g2 = rgb(0.31, 0.6, 0.37), sp = rgb(0.54, 0.35, 0.11);
  const r = vl.res, pl = vl.plan, pct = r.waste / r.gross * 100;

  // page cursor: pg = current page, y = current baseline (pdf y, from bottom)
  let pg, y;
  const T = (s, x, yy, size = 10, f = font, color = ink, align = 'l') => {
    s = winAnsi(s);
    const w = f.widthOfTextAtSize(s, size);
    pg.drawText(s, { x: align === 'r' ? x - w : align === 'c' ? x - w / 2 : x, y: yy, size, font: f, color });
  };
  const newPage = () => {
    pg = doc.addPage([W, H]); y = H - M;
    pg.drawImage(logo, { x: M, y: y - 16, width: 18 * lgAR, height: 18 });
    T(`Legplan kunstgras – vlak ${vl.id}`, M + 18 * lgAR + 8, y - 8, 9, bold, mut);
    T(fitText(meta.code || '', font, 9, 200), W - M, y - 8, 9, font, mut, 'r');
    y -= 26;
  };
  const ensure = h => { if (y - h < M + FOOT) newPage(); };
  const H3 = s => { ensure(30); T(s, M, y - 12, 12.5, bold); y -= 20; };

  // ---- header of the first page ----
  pg = doc.addPage([W, H]); y = H - M;
  pg.drawImage(logo, { x: M, y: y - 52, width: 52 * lgAR, height: 52 });
  T(COMPANY, M + 52 * lgAR + 12, y - 30, 11, bold, brand);
  T('Datum afdruk ' + meta.date, W - M, y - 10, 9.5, font, ink, 'r');
  y -= 76;
  T(`Legplan kunstgras – vlak ${vl.id}`, M, y, 19, bold); y -= 20;
  T(fitText('Projectcode: ' + (meta.code || '-'), font, 10, W - 2 * M), M, y, 10); y -= 14;
  T(fitText('Omschrijving: ' + (meta.desc || '-'), font, 10, W - 2 * M), M, y, 10); y -= 14;
  T(fitText(`Tekening: ${S.fileName}, pagina ${S.pageNum} · schaal 1:${Math.round(S.mPerUnit / PT_M)}`, font, 9, W - 2 * M), M, y, 9, font, mut); y -= 10;
  pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: lineC }); y -= 12;

  // ---- cut-out of the drawing ----
  const im = await doc.embedJpg(img.bytes), maxW = W - 2 * M, maxH = 340, sc = Math.min(maxW / img.w, maxH / img.h);
  const iw = img.w * sc, ih = img.h * sc, ix = M + (maxW - iw) / 2;
  pg.drawImage(im, { x: ix, y: y - ih, width: iw, height: ih });
  pg.drawRectangle({ x: ix, y: y - ih, width: iw, height: ih, borderColor: lineC, borderWidth: 0.7 });
  y -= ih + 22;

  // ---- quantities (two columns) ----
  H3('Hoeveelheden');
  const left = [
    ['Baanbreedte', f2(vl.p.w) + ' m'], ['Richting banen', f1(vl.p.ang) + '°'], ['Verschuiving', f2(vl.p.off) + ' m'],
    ['Snijmarge per baaneinde', f2(vl.p.marg) + ' m'], ['Baanstukken', `${r.pieces.length} op ${r.strips.length} banen`], ['Strekkende meters', f1(r.lm) + ' m']
  ];
  const right = [['Totaal kunstgras (bruto)', f1(r.gross) + ' m²', true], ['Netto oppervlak', f1(r.net) + ' m²'], ['Snijverlies', `${f1(r.waste)} m² (${f1(pct)}%)`, true]];
  if (pl) right.push(['Rollen', `${pl.rolls.length} × ${f1(pl.L)} m`], ['Restlengte rollen', `${f1(pl.rest)} m (${f1(pl.rest * vl.p.w)} m²)`], ['Dwarsnaden', String(pl.seams)]);
  ensure(6 * 14 + 6);
  const y0 = y;
  left.forEach(([k, v], i) => { T(k, M, y0 - i * 14, 9.5, font, mut); T(v, M + 225, y0 - i * 14, 9.5, font, ink, 'r'); });
  right.forEach(([k, v, b], i) => { T(k, M + 265, y0 - i * 14, 9.5, font, mut); T(v, W - M, y0 - i * 14, 9.5, b ? bold : font, ink, 'r'); });
  y = y0 - Math.max(left.length, right.length) * 14 - 12;

  // ---- table of pieces (continues on new pages) ----
  H3('Baanstukken');
  const cols = [M, M + 150, M + 260, M + 380];
  const thead = () => {
    T('Baan', cols[0], y, 9.5, bold); T('Breedte (m)', cols[1], y, 9.5, bold, ink, 'r');
    T('Lengte (m)', cols[2], y, 9.5, bold, ink, 'r'); T('Oppervlak (m²)', cols[3], y, 9.5, bold, ink, 'r');
    y -= 5; pg.drawLine({ start: { x: M, y }, end: { x: cols[3], y }, thickness: 0.6, color: lineC }); y -= 12;
  };
  ensure(40); thead();
  r.pieces.forEach(p => {
    if (y < M + FOOT + 14) { newPage(); thead(); }
    T(p.id, cols[0], y, 9.5); T(f2(p.w), cols[1], y, 9.5, font, ink, 'r'); T(f2(p.len), cols[2], y, 9.5, font, ink, 'r'); T(f2(p.area), cols[3], y, 9.5, font, ink, 'r');
    y -= 13;
  });
  pg.drawLine({ start: { x: M, y: y + 9 }, end: { x: cols[3], y: y + 9 }, thickness: 0.6, color: lineC });
  T('Totaal', cols[0], y - 2, 9.5, bold); T(f1(r.lm), cols[2], y - 2, 9.5, bold, ink, 'r'); T(f2(r.gross), cols[3], y - 2, 9.5, bold, ink, 'r');
  y -= 26;

  // ---- cutting plan: one bar per roll ----
  H3('Snijplan');
  if (!pl) { T('Geen rollengte opgegeven; er is geen rolindeling gemaakt.', M, y, 9.5, font, mut); y -= 14; }
  else {
    ensure(20);
    T(`Rollen van ${f1(pl.L)} m bij ${f2(vl.p.w)} m breed. Bruine stukken hebben een dwarsnaad.`, M, y, 9, font, mut); y -= 16;
    const bx = M + 48, bw = W - M - bx - 46, bh = 16;
    pl.rolls.forEach(ro => {
      ensure(bh + 8);
      T('Rol ' + ro.no, M, y - bh + 4, 9.5, bold);
      pg.drawRectangle({ x: bx, y: y - bh, width: bw, height: bh, color: rgb(0.93, 0.94, 0.92), borderColor: lineC, borderWidth: 0.6 });
      let xx = bx;
      ro.items.forEach((it, j) => {
        const w = it.len / pl.L * bw;
        pg.drawRectangle({ x: xx, y: y - bh, width: w, height: bh, color: it.split ? sp : (j % 2 ? g2 : brand), borderColor: rgb(1, 1, 1), borderWidth: 0.6 });
        const lab = `${it.id}  ${f2(it.len)} m`, lab2 = it.id, fsz = 7.5;
        const use = font.widthOfTextAtSize(lab, fsz) < w - 4 ? lab : (font.widthOfTextAtSize(lab2, fsz) < w - 3 ? lab2 : '');
        if (use) T(use, xx + w / 2, y - bh + 5, fsz, font, rgb(1, 1, 1), 'c');
        xx += w;
      });
      T(`rest ${f2(Math.max(0, ro.rest))} m`, W - M, y - bh + 4, 8.5, font, mut, 'r');
      y -= bh + 7;
    });
  }

  // ---- footer on every page ----
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    pg = p;
    p.drawLine({ start: { x: M, y: M + 14 }, end: { x: W - M, y: M + 14 }, thickness: 0.6, color: lineC });
    T(fitText(`${COMPANY} · ${meta.code || '-'} · ${meta.desc || '-'}`, font, 8, W - 2 * M - 170), M, M, 8, font, mut);
    T(`Datum afdruk ${meta.date} · pagina ${i + 1} van ${pages.length}`, W - M, M, 8, font, mut, 'r');
  });
  return await doc.save();
}
