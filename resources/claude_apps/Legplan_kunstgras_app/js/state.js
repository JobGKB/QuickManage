/**
 * Central application state. All modules read and write this single object;
 * there is deliberately no framework or observer layer. After changing data,
 * call `update()` (ui/panels.js) to recompute and redraw.
 *
 * Coordinate systems:
 * - "pdf units" / view space: pdf.js viewport at scale 1 (y down, 1 unit = 1 pt).
 *   All geometry (polygons, draft, calibration points) is stored in these units.
 * - screen space: css pixels on the canvas, see canvas/view.js.
 * - metres: pdf units × S.mPerUnit.
 *
 * @module state
 */
import { DEFAULT_PARAMS, DEFAULT_ROLL_LENGTH } from './config.js';

/**
 * @typedef {[number, number]} Point
 *
 * @typedef {Object} VlakParams
 * @property {number} w     strip (roll) width in m
 * @property {number} ang   direction in degrees (0..180, clockwise)
 * @property {number} off   offset perpendicular to the strips in m
 * @property {number} marg  cutting margin per strip end in m
 *
 * @typedef {Object} Vlak  A drawn area ("vlak") with its computed layout.
 * @property {number} id          1-based number shown in the badge
 * @property {Point[]} poly       outline in pdf units
 * @property {VlakParams} p       layout parameters
 * @property {Point} [label]      badge position (computed)
 * @property {number} [size]      smallest bbox side in pdf units (computed)
 * @property {Object|null} [res]  layout result, see core/layout.js (computed)
 * @property {Object|null} [plan] cutting plan, see core/layout.js (computed)
 */

export const S = {
  // --- source pdf ---
  bytes: null,            // Uint8Array copy of the original file (for export)
  fileName: 'tekening.pdf',
  pdf: null,              // pdf.js PDFDocumentProxy
  pageNum: 1,
  page: null,             // pdf.js PDFPageProxy of the active page
  vp: null,               // pdf.js viewport at scale 1

  // --- rendering ---
  low: null,              // pre-rendered page bitmap (canvas)
  lowScale: 1,
  hi: null,               // sharp render for the current view {c, z, x, y}
  hiTask: null,
  hiTimer: null,
  view: { z: 1, x: 0, y: 0 }, // zoom and pan: screen = pdf * z + (x, y)

  // --- interaction ---
  mode: 'pan',            // 'pan' | 'draw' | 'edit' | 'align' | 'cal'
  draft: [],              // points of the polygon being drawn
  hover: null,            // last pointer position in pdf units
  drag: null,             // active drag {type:'pan'|'vtx', ...}
  snap: null,             // current snap candidate (see core/snap.js)
  space: false, shift: false, ctrl: false,

  // --- scale ---
  cal: [],                // calibration points (max 2)
  mPerUnit: null,         // metres per pdf unit, null = scale not set
  scaleSrc: '',           // 'n' (1:N entered) | 'cal' (calibrated) | ''

  // --- data ---
  /** @type {Vlak[]} */
  vlakken: [],
  sel: -1,                // index of the selected vlak, -1 = none
  defaults: { ...DEFAULT_PARAMS }, // parameters for new vlakken
  rollLen: DEFAULT_ROLL_LENGTH,

  // --- output ---
  urls: []                // generated files [{name, url}] (object URLs)
};

/** @returns {Vlak|null} the selected vlak */
export const selV = () => S.vlakken[S.sel] || null;

/** @returns {VlakParams} parameters being edited: those of the selected vlak, otherwise the defaults */
export const cur = () => (selV() ? selV().p : S.defaults);

/** @returns {string} the source file name without .pdf */
export const baseName = () => S.fileName.replace(/\.pdf$/i, '');
