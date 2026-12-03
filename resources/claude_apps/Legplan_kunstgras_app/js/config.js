/**
 * Application configuration: constants, defaults, library paths and UI texts.
 * Everything that a maintainer may want to tune lives here, not in the modules.
 * @module config
 */

/** Size of one PDF point in metres (1 pt = 1/72 inch). Used to convert a 1:N scale to metres per pdf unit. */
export const PT_M = 0.0254 / 72;

/** Company name printed in title blocks, spec sheets and pdf metadata. */
export const COMPANY = 'GKb Realisatie bv';

/** Absolute URLs of self-hosted assets, resolved relative to this file so the app works in any sub folder. */
export const URLS = {
  pdfWorker: new URL('../libs/pdfjs/pdf.worker.min.js', import.meta.url).href,
  logo: new URL('../assets/logo.png', import.meta.url).href,
  userGuide: new URL('../docs/USER_GUIDE.md', import.meta.url).href
};

/**
 * Options passed to pdfjsLib.getDocument().
 * - verbosity 0: only real errors in the console (no notices about missing layers etc.)
 * - isEvalSupported false: mitigation for CVE-2024-4367 in pdf.js < 4.2.67 (no eval of font code)
 */
export const PDF_OPTS = { verbosity: 0, isEvalSupported: false };

/** Default layout parameters for new vlakken (areas). */
export const DEFAULT_PARAMS = {
  w: 4,       // baanbreedte (roll width) in m
  ang: 0,     // direction in degrees, clockwise, 0..180
  off: 0,     // offset perpendicular to the strips in m (0..w)
  marg: 0.10  // snijmarge (cutting margin) per strip end in m
};

/** Default roll length in m; 0 disables the cutting plan. */
export const DEFAULT_ROLL_LENGTH = 40;

/** Default name of the optional content group (layer) in the exported pdf. */
export const DEFAULT_LAYER_NAME = 'GKb Legplan kunstgras';

/** Rendering limits for the pdf background bitmap. */
export const RENDER = {
  maxScale: 3,          // max oversampling of the low-res page bitmap
  maxSide: 5000,        // max bitmap side in px
  maxPixels: 16e6,      // max bitmap pixels
  hiResDelay: 180,      // ms after the last pan/zoom before a sharp render starts
  minZoom: 0.05,
  maxZoom: 200,
  zoomStep: 1.4
};

/** Snapping defaults and limits. */
export const SNAP = {
  tolerancePx: 12,           // capture radius in screen pixels
  maxSegments: 1500000,      // cap on extracted line segments (memory guard)
  gridCells: 300,            // spatial index resolution (cells along the longest side)
  maxIntersectCandidates: 80 // limit for the O(n²) intersection search
};

/** Hit-test radius in screen pixels for vertices and edges. */
export const HIT_PX = 9;

/** Hint shown at the bottom of the drawing area per interaction mode. */
export const HINTS = {
  pan: 'Klik een vlak om het te selecteren. Slepen verschuift, scrollen zoomt.',
  cal: 'Klik het begin- en eindpunt van een bekende maat en vul de lengte in.',
  draw: 'Klik de hoekpunten. Sluit met een klik op het eerste punt, dubbelklik of Enter. Shift: haaks. Backspace: laatste punt weg.',
  edit: 'Sleep een punt. Dubbelklik op een zijde voegt een punt toe, Alt‑klik op een punt verwijdert het.',
  align: 'Klik de zijde waar de banen evenwijdig aan moeten lopen.'
};

/** Colours used on the canvas and in the exported pdf (pdf colours are rgb 0..1). */
export const COLORS = {
  stripEven: 'rgba(46,122,72,0.42)',
  stripOdd: 'rgba(121,185,106,0.45)',
  pieceOutline: 'rgba(16,48,28,0.85)',
  pieceLabel: '#10301c',
  calibration: '#2563c9',
  snap: '#1f6feb',
  badgeInk: '#17221C'
};
