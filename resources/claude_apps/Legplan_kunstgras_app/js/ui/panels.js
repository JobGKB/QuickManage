/**
 * Side panels: messages, tabs, parameter inputs and the quantities panel.
 * `update()` is the central "data changed" entry point: recompute → panels → canvas.
 * @module ui/panels
 */
import { S, selV, cur } from '../state.js';
import { PT_M } from '../config.js';
import { $, el } from '../utils/dom.js';
import { nf } from '../utils/format.js';
import { computeVlak } from '../core/layout.js';
import { draw, fitBox } from '../canvas/renderer.js';

/* ======================= messages ======================= */

/** Shows a message at the bottom of the drawing area. An empty message hides it. */
export function toast(msg, err) {
  const t = $('toast');
  t.textContent = msg || '';
  t.className = err ? 'err' : '';
}

/* ======================= recompute + refresh ======================= */

/** Recomputes the layout of one vlak with the current scale and roll length. */
export const recompute = vl => computeVlak(vl, S.mPerUnit, S.rollLen);

/** Recomputes all vlakken and refreshes scale status, panels and canvas. */
export function update() {
  S.vlakken.forEach(recompute);
  $('scaleStatus').textContent = S.mPerUnit
    ? `1:${Math.round(S.mPerUnit / PT_M).toLocaleString('nl-NL')}${S.scaleSrc === 'cal' ? ' (gekalibreerd)' : ''}`
    : 'Nog niet ingesteld';
  renderPanel();
  draw();
}

/** Selects vlak i (-1 = none) and shows its parameters in the left panel. */
export function select(i) {
  S.sel = i;
  syncInputs();
}

/** Writes the parameters of the selected vlak (or the defaults) into the inputs. */
export function syncInputs() {
  const p = cur();
  $('target').textContent = selV() ? 'vlak ' + selV().id : 'nieuwe vlakken';
  $('pW').value = p.w; $('pM').value = p.marg; $('pA').value = p.ang; $('pAr').value = p.ang;
  $('pO').max = p.w; $('pO').value = p.off; $('offVal').textContent = nf(p.off) + ' m';
}

/* ======================= tabs and panel visibility ======================= */

/** Activates the 'leg' (Legplan) or 'meet' (Meten) tab; shows the left panel if hidden. */
export function showTab(which) {
  const leg = which === 'leg';
  $('tabLeg').setAttribute('aria-selected', leg); $('tabMeet').setAttribute('aria-selected', !leg);
  $('panLeg').hidden = !leg; $('panMeet').hidden = leg;
  if ($('app').classList.contains('hide-l')) togglePanel('l');
}

/** Hides/shows the left ('l') or right ('r') panel. */
export function togglePanel(side) {
  const hidden = $('app').classList.toggle('hide-' + side);
  $(side === 'l' ? 'togL' : 'togR').setAttribute('aria-pressed', hidden);
}

/* ======================= quantities panel ======================= */

/** Three key figures plus a net/waste bar. */
function figs(gross, net, waste) {
  const pct = gross ? waste / gross * 100 : 0, f = el('div', 'figs');
  [[nf(gross, 1), 'Totaal (bruto) m²', ''], [nf(net, 1), 'Netto m²', ''], [nf(waste, 1), `Snijverlies m² (${nf(pct, 1)}%)`, 'w']].forEach(([v, l, c]) => {
    const d = el('div', 'fig ' + c);
    d.append(el('span', 'v', v), el('span', 'l', l));
    f.append(d);
  });
  const bar = el('div', 'split'), n = el('i', 'n'), c = el('i', 'c');
  n.style.width = (100 - pct) + '%'; c.style.width = pct + '%';
  bar.append(n, c);
  return [f, bar];
}

/** Rebuilds the "Hoeveelheden" panel: project totals and one card per vlak. */
export function renderPanel() {
  const pn = $('quant');
  pn.textContent = '';
  renderFiles();
  pn.append(el('h2', null, 'Hoeveelheden'));
  const done = S.vlakken.filter(v => v.res);
  if (!S.page) { pn.append(el('p', 'empty-p', 'Laad een pdf-tekening om te beginnen.')); return; }
  if (!S.mPerUnit) pn.append(el('p', 'empty-p', 'Stel de schaal in op het tabblad Meten: vul 1:N in of meet een bekende maat op de tekening.'));
  if (!S.vlakken.length) pn.append(el('p', 'empty-p', 'Teken een speelondergrond met “Tekenen” in de titelbalk. Elk vlak krijgt een eigen nummer en legplan.'));
  if (done.length) {
    const g = done.reduce((s, v) => s + v.res.gross, 0), n = done.reduce((s, v) => s + v.res.net, 0);
    pn.append(el('h3', null, `Totaal project (${done.length} vlak${done.length > 1 ? 'ken' : ''})`), ...figs(g, n, g - n));
  }
  S.vlakken.forEach((vl, i) => pn.append(vlakCard(vl, i)));
}

/** Card for one vlak; expanded (table + cutting plan) when selected. */
function vlakCard(vl, i) {
  const on = i === S.sel, card = el('div', 'vlak' + (on ? ' on' : ''));
  const head = el('button', 'vhead');
  head.type = 'button';
  const s = el('span', 's');
  if (vl.res) s.append(el('b', null, `Vlak ${vl.id}`), document.createTextNode(`${nf(vl.res.gross, 1)} m² bruto · ${nf(vl.res.waste / vl.res.gross * 100, 1)}% snijverlies`));
  else s.append(el('b', null, `Vlak ${vl.id}`), document.createTextNode('Schaal ontbreekt'));
  head.append(el('span', 'badge', String(vl.id)), s);
  head.onclick = () => { select(on ? -1 : i); update(); if (!on) fitBox(vl.poly); };
  card.append(head);
  if (!on || !vl.res) return card;

  const b = el('div', 'vbody'), r = vl.res;
  b.append(...figs(r.gross, r.net, r.waste));
  b.append(el('p', 'meta', `${r.pieces.length} baanstukken op ${r.strips.length} banen · ${nf(r.lm, 1)} strekkende m · breedte ${nf(vl.p.w)} m · richting ${nf(vl.p.ang, 1)}° · snijmarge ${nf(vl.p.marg)} m`));

  // pieces table
  b.append(el('h3', null, 'Baanstukken'));
  const tw = el('div', 'tw'), t = el('table'), th = el('thead'), tr = el('tr');
  ['Baan', 'Breedte m', 'Lengte m', 'm²'].forEach(x => tr.append(el('th', null, x)));
  th.append(tr); t.append(th);
  const tb = el('tbody');
  r.pieces.forEach(p => { const row = el('tr'); [p.id, nf(p.w), nf(p.len), nf(p.area, 1)].forEach(x => row.append(el('td', null, x))); tb.append(row); });
  t.append(tb); tw.append(t); b.append(tw);

  // cutting plan
  b.append(el('h3', null, 'Snijplan'));
  const pl = vl.plan;
  if (!pl) b.append(el('p', 'empty-p', 'Vul een rollengte in voor een rolindeling.'));
  else {
    b.append(el('p', 'meta', `${pl.rolls.length} rol${pl.rolls.length > 1 ? 'len' : ''} van ${nf(pl.L, 1)} m × ${nf(vl.p.w)} m · restlengte ${nf(pl.rest, 1)} m (${nf(pl.rest * vl.p.w, 1)} m²)` + (pl.seams ? ` · ${pl.seams} dwarsna${pl.seams > 1 ? 'den' : 'ad'}` : '')));
    pl.rolls.forEach(ro => {
      const row = el('div', 'roll');
      row.append(el('span', null, 'Rol ' + ro.no));
      const bar = el('div', 'rbar');
      ro.items.forEach(it => {
        const c = el('i', it.split ? 'sp' : '', it.id);
        c.style.width = (it.len / pl.L * 100) + '%';
        c.title = `Baan ${it.id}: ${nf(it.len)} m${it.split ? ' (met dwarsnaad)' : ''}`;
        bar.append(c);
      });
      bar.title = `Rest ${nf(ro.rest)} m`;
      row.append(bar); b.append(row);
    });
  }
  card.append(b);
  return card;
}

/** List of generated pdf files (download links). */
export function renderFiles() {
  const f = $('files');
  f.textContent = '';
  if (!S.urls.length) return;
  f.append(el('h3', null, 'Gemaakte bestanden'));
  S.urls.forEach(u => { const a = el('a', null, u.name); a.href = u.url; a.download = u.name; f.append(a); });
}
