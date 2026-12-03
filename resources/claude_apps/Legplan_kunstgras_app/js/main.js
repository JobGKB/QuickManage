/**
 * Application entry point: configures the libraries, initialises the modules
 * and renders the initial state. Loaded from index.html as an ES module.
 *
 * Module overview (see docs/TECHNICAL_DESIGN.md):
 *   config / state            configuration and the single state object
 *   utils/*                   DOM and formatting helpers
 *   core/*                    geometry, layout, snapping, hit tests (no DOM)
 *   canvas/*                  view transform and rendering
 *   ui/*                      panels, modes, actions, controls, pointer/keyboard
 *   pdf/loader                opening pdf's
 *   export/*                  writing the output pdf's
 *
 * @module main
 */
import { URLS } from './config.js';
import { $ } from './utils/dom.js';
import { today } from './utils/format.js';
import { initRenderer } from './canvas/renderer.js';
import { initControls } from './ui/controls.js';
import { initInteraction } from './ui/interaction.js';
import { setMode } from './ui/modes.js';
import { syncInputs, toast, update } from './ui/panels.js';
import { initHelp } from './ui/help.js';
import { initLoader } from './pdf/loader.js';
import { exportAll } from './export/exporter.js';

function start() {
  // pdf.js renders in a web worker; if the worker fails, pdf.js falls back to the main thread
  if (window.pdfjsLib) window.pdfjsLib.GlobalWorkerOptions.workerSrc = URLS.pdfWorker;
  else toast('De pdf-lezer kon niet laden. Controleer of de map libs/ op de server staat.', true);

  const canvas = $('cv');
  initRenderer(canvas, $('main'));
  initInteraction(canvas);
  initControls();
  initHelp();
  initLoader();
  $('exportBtn').onclick = exportAll;
  $('dateStat').textContent = 'Datum afdruk ' + today();

  syncInputs();
  update();
  setMode('pan');
}

start();
