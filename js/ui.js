// Small building blocks. Text always goes in as text, never as HTML, so
// anything typed into the site is shown exactly and can never run as code.
import { scene } from './scene.js';

const SVG = 'http://www.w3.org/2000/svg';

function build(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return el;
}
export const h = (tag, attrs, ...kids) => build(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) => build(document.createElementNS(SVG, tag), attrs, kids);

// Only ordinary web and mail links are allowed.
export function safeLink(url) {
  try {
    const u = new URL(String(url).trim());
    return ['https:', 'http:', 'mailto:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}

const PATHS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z',
  chat: 'M4 5h16v11H11l-5 4v-4H4z',
  book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',
  megaphone: 'M4 10v4h3l9 5V5L7 10zM19 9v6M7 14l1 6h3',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  briefcase: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z',
  folder: 'M3 6h7l2 3h9v10H3z',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  collapse: 'M14 6l-6 6 6 6',
  check: 'M5 12l5 5 9-10',
  cloud: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 0 4 4 0 0 1 0 8z',
  alert: 'M12 4l9 16H3zM12 10v5M12 17v1',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  star: 'M12 4l2.5 5.3 5.5.7-4 4 1 5.8-5-2.8-5 2.8 1-5.8-4-4 5.5-.7z',
  plus: 'M12 5v14M5 12h14',
  pot: 'M9 4h6v4c5 2 5 9 1 12H8c-4-3-4-10 1-12zM6 15l3-2 3 2 3-2 3 2',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  question: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .6-1.5 1.1-1.5 2.3M12 18v.5',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  down: 'M6 10l6 6 6-6',
  sync: 'M5 12a7 7 0 0 1 12-5l2 2M19 5v4h-4M19 12a7 7 0 0 1-12 5l-2-2M5 19v-4h4',
};
export const icon = name => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true', focusable: 'false' },
  s('path', { d: PATHS[name] || PATHS.folder }));

export const button = (label, onclick, { kind = 'plain', name, ...attrs } = {}) =>
  h('button', { type: 'button', class: `btn btn-${kind}`, onclick, ...attrs }, name && icon(name), label);

export const card = (title, ...kids) => h('section', { class: 'card' }, title && h('h2', {}, title), ...kids);

export const panel = (title, sub, ...extra) => h('header', { class: 'panel' }, scene(),
  h('div', {}, h('h1', { tabindex: '-1' }, title), sub && h('p', {}, sub)), ...extra);

let toastTimer;
export function toast(message, action) {
  const box = document.getElementById('toast');
  box.replaceChildren(h('span', {}, message));
  if (action) box.append(button(action.label, () => { hide(); action.run(); }));
  box.classList.add('show');
  const hide = () => { box.classList.remove('show'); box.replaceChildren(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, 8000);
}

// Resolves to the chosen button's value, or null if closed.
export function dialog({ title, body, actions }) {
  return new Promise(resolve => {
    const id = 'dlg-title';
    const d = h('dialog', { class: 'dialog', 'aria-labelledby': id },
      h('h2', { id }, title),
      h('div', { class: 'dialog-body' }, body),
      h('div', { class: 'row' }, actions.map(a => button(a.label, () => { d.returnValue = 'x'; finish(a.value); }, { kind: a.kind }))));
    const back = document.activeElement;
    let done = false;
    const finish = v => { if (done) return; done = true; d.close(); d.remove(); back?.isConnected && back.focus(); resolve(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
    document.body.append(d);
    d.showModal();
  });
}
