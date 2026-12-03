/**
 * Help dialog: shows the user guide (docs/USER_GUIDE.md) inside the app.
 * The Markdown file is the single source, so the guide in the repo and in the app never diverge.
 * It is fetched on first open and rendered with a small Markdown subset renderer.
 * @module ui/help
 */
import { URLS } from '../config.js';
import { $, el } from '../utils/dom.js';

let loaded = false;

/** Wires the help button and the dialog's close behaviour. Call once at start-up. */
export function initHelp() {
  const dlg = $('helpDlg');
  $('tHelp').onclick = openHelp;
  $('helpClose').onclick = () => dlg.close();
  // the dialog content fills the whole dialog, so a click on the dialog itself is a click on the backdrop
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
}

/** Opens the help dialog; loads and renders the user guide the first time. */
export async function openHelp() {
  const dlg = $('helpDlg');
  if (!dlg.open) dlg.showModal();
  if (loaded) return;
  const body = $('helpBody');
  try {
    const res = await fetch(URLS.userGuide);
    if (!res.ok) throw new Error(res.statusText);
    const nodes = renderMarkdown(await res.text());
    if (nodes[0]?.tagName === 'H1') $('helpTitle').textContent = nodes.shift().textContent;
    body.replaceChildren(...nodes);
    body.scrollTop = 0;
    loaded = true;
  } catch {
    body.replaceChildren(el('p', 'help-err',
      'De handleiding kon niet worden geladen. Controleer of docs/USER_GUIDE.md op de server staat.'));
  }
}

/**
 * Converts the Markdown subset used in USER_GUIDE.md to DOM nodes:
 * headings (# to ####), paragraphs, bullet (-) and numbered (1.) lists with indented
 * continuation lines, pipe tables, **bold**, *italic* and `code`.
 * All text is inserted as text nodes, never as HTML, so the file cannot inject markup.
 * @param {string} md
 * @returns {HTMLElement[]}
 */
export function renderMarkdown(md) {
  const out = [];
  let block = null; // open block element: P, UL, OL or TABLE
  let last = null;  // element that receives continuation lines (P or LI)
  const close = () => { block = null; last = null; };

  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    let m;
    if (!line) { close(); continue; }

    if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      close();
      out.push(inline(el('h' + m[1].length), m[2]));
    } else if (line.startsWith('|')) {
      const cells = line.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      if (cells.every(c => /^:?-+:?$/.test(c))) continue; // separator row
      if (block?.tagName !== 'TABLE') {
        close();
        block = el('table');
        block.createTHead().append(row(cells, 'th'));
        block.createTBody();
        out.push(block);
      } else block.tBodies[0].append(row(cells, 'td'));
    } else if ((m = /^(-|\d+\.)\s+(.*)$/.exec(line))) {
      const tag = m[1] === '-' ? 'UL' : 'OL';
      if (block?.tagName !== tag) { close(); block = el(tag.toLowerCase()); out.push(block); }
      last = inline(el('li'), m[2]);
      block.append(last);
    } else if (last && (block.tagName === 'P' || /^\s/.test(raw))) {
      inline(last, ' ' + line);
    } else {
      close();
      block = last = inline(el('p'), line);
      out.push(block);
    }
  }
  return out;
}

/** Table row with inline-formatted cells. */
function row(cells, tag) {
  const tr = el('tr');
  cells.forEach(c => tr.append(inline(el(tag), c)));
  return tr;
}

/** Appends text with **bold**, *italic* and `code` to target; returns target. */
function inline(target, text) {
  // with one capture group, split() puts the matched markup at the odd indexes
  text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/).forEach((part, i) => {
    if (i % 2 === 0) { if (part) target.append(part); }
    else if (part.startsWith('**')) target.append(el('strong', null, part.slice(2, -2)));
    else if (part.startsWith('`')) target.append(el('code', null, part.slice(1, -1)));
    else target.append(el('em', null, part.slice(1, -1)));
  });
  return target;
}
