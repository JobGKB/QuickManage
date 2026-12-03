/**
 * Number, date and text formatting (Dutch locale).
 * @module utils/format
 */

/** Formats a number with a fixed number of decimals in nl-NL (1.234,56). */
export const nf = (v, d = 2) => v.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Today's date as dd-mm-jjjj. */
export const today = () => new Date().toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** 1 decimal with comma, without thousands separator (for pdf output). */
export const f1 = v => v.toFixed(1).replace('.', ',');

/** 2 decimals with comma, without thousands separator (for pdf output). */
export const f2 = v => v.toFixed(2).replace('.', ',');

/**
 * Replaces characters that the standard pdf fonts (WinAnsi encoding) cannot draw by '?'.
 * pdf-lib throws on unsupported characters, so every text that goes into a pdf passes through here.
 */
export const winAnsi = s => String(s || '').replace(/[^\x20-\x7E\u00A0-\u00FF€‘’“”–—•…]/g, '?');

/**
 * Shortens a text with '…' until it fits in maxW points.
 * @param {string} s
 * @param {Object} font  pdf-lib PDFFont
 * @param {number} size  font size in pt
 * @param {number} maxW  available width in pt
 */
export function fitText(s, font, size, maxW) {
  s = winAnsi(s);
  if (font.widthOfTextAtSize(s, size) <= maxW) return s;
  while (s.length && font.widthOfTextAtSize(s + '…', size) > maxW) s = s.slice(0, -1);
  return s + '…';
}
