/**
 * Interaction modes of the drawing area.
 *   pan   select a vlak, pan the view
 *   draw  draw a new vlak
 *   edit  move / add / remove vertices
 *   align click an edge to align the strips with it
 *   cal   measure two points for calibration
 * @module ui/modes
 */
import { S } from '../state.js';
import { HINTS } from '../config.js';
import { $ } from '../utils/dom.js';
import { draw } from '../canvas/renderer.js';
import { toast } from './panels.js';

/** Toolbar button id → mode; the button of the active mode gets aria-pressed="true". */
const MODE_BUTTONS = { tPan: 'pan', tDraw: 'draw', tEdit: 'edit', tAlign: 'align', calDraw: 'cal' };

/** Switches the interaction mode. Leaving draw mode discards an unfinished polygon. */
export function setMode(m) {
  if (m !== 'draw' && S.draft.length) S.draft = [];
  S.mode = m;
  Object.entries(MODE_BUTTONS).forEach(([id, mm]) => $(id).setAttribute('aria-pressed', m === mm));
  $('modeHint').textContent = S.page ? HINTS[m] : '';
  $('cv').style.cursor = m === 'pan' ? 'grab' : 'crosshair';
  draw();
}

/** Toggles mode m: back to pan when it is already active. */
export const toggleMode = m => setMode(S.mode === m ? 'pan' : m);

/** Guard for actions that need a loaded pdf; shows a message otherwise. */
export function requirePdf() {
  if (!S.page) { toast('Laad eerst een pdf-tekening.', true); return false; }
  return true;
}
