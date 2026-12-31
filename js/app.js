// The frame around every page: left menu, save status, and page switching.
import { store } from './store.js';
import { h, icon, button } from './ui.js';
import { visibleTabs, allTabs } from './tabs.js';
import { upcomingCounts, findAnywhere } from './model.js';
import { itemPage } from './fields.js';
import { home } from './home.js';
import { articles } from './articles.js';
import { conferences } from './conferences.js';
import { calendar } from './calendar.js';
import { opportunities } from './opportunities.js';
import { todayISO } from './dates.js';
import * as pages from './pages.js';
import { connectScreen } from './connect.js';

const app = document.getElementById('app');
const NARROW = 'acdash.navNarrow';
const phone = matchMedia('(max-width: 899px)');
const STATUS = {
  saving: ['sync', 'Saving'], saved: ['check', 'Saved'], offline: ['cloud', 'Offline'], error: ['alert', 'Error'],
};
const EXTRA = [
  { id: 'trash', name: 'Trash', icon: 'trash' },
  { id: 'settings', name: 'Settings', icon: 'settings' },
];
const BUILT = { home, calendar, articles, conferences, opportunities, trash: pages.trash, settings: pages.settings };

let nav, main, statusBox, banner, menuBtn, frame, shownPage, shownDay;

const parts = () => location.hash.replace(/^#\/?/, '').split('/').map(p => { try { return decodeURIComponent(p); } catch { return ''; } });
const route = () => {
  const id = parts()[0];
  if (EXTRA.some(t => t.id === id) || allTabs().some(t => t.id === id)) return id;
  return visibleTabs()[0]?.id || 'settings';
};

/* ---- Left menu ---- */
function navLink(tab, count, current) {
  const words = count ? `${count} ${count === 1 ? 'deadline' : 'deadlines'} in the next 14 days` : '';
  return h('li', {}, h('a', {
    href: `#/${encodeURIComponent(tab.id)}`, 'aria-current': tab.id === current ? 'page' : null,
    'data-keep': `nav-${tab.id}`, title: words ? `${tab.name}: ${words}` : tab.name,
    onclick: () => closeMenu(false),
  }, icon(tab.icon), h('span', { class: 'nav-name' }, tab.name),
  count ? h('span', { class: 'count' }, h('span', { 'aria-hidden': 'true' }, String(count)), h('span', { class: 'sr' }, words)) : null));
}

function drawNav() {
  const current = route(), counts = upcomingCounts();
  const groups = new Map();
  for (const t of visibleTabs()) {
    if (!groups.has(t.group)) groups.set(t.group, []);
    groups.get(t.group).push(t);
  }
  const narrow = frame.classList.contains('narrow');
  const scroll = nav.scrollTop;
  keepFocus(nav, () => nav.replaceChildren(
    h('div', { class: 'nav-top' },
      h('span', { class: 'brand' }, 'Dashboard 2027'),
      h('button', { type: 'button', class: 'icon-btn only-phone', 'aria-label': 'Close menu', onclick: () => closeMenu() }, icon('close')),
      h('button', {
        type: 'button', class: 'icon-btn only-laptop toggle', 'data-keep': 'toggle', 'aria-expanded': String(!narrow),
        'aria-label': narrow ? 'Show tab names' : 'Collapse menu to icons',
        onclick: () => {
          frame.classList.toggle('narrow');
          localStorage.setItem(NARROW, frame.classList.contains('narrow') ? '1' : '');
          drawNav();
        },
      }, icon('collapse'))),
    ...[...groups].map(([name, tabs]) => h('section', {}, h('h2', {}, name || 'More'),
      h('ul', {}, tabs.map(t => navLink(t, counts[t.id], current))))),
    h('section', { class: 'nav-end' }, h('h2', {}, 'Manage'), h('ul', {}, EXTRA.map(t => navLink(t, 0, current))))));
  nav.scrollTop = scroll;
}

function openMenu() {
  frame.classList.add('open');
  syncInert();
  (nav.querySelector('[aria-current]') || nav.querySelector('a')).focus();
}
function closeMenu(refocus = true) {
  if (!frame.classList.contains('open')) return;
  frame.classList.remove('open');
  syncInert();
  if (refocus) menuBtn.focus();
}
// While the phone menu is open, the page behind it cannot be reached, and vice versa.
function syncInert() {
  const open = frame.classList.contains('open');
  nav.inert = phone.matches && !open;
  frame.querySelector('.page').inert = phone.matches && open;
  menuBtn.setAttribute('aria-expanded', String(open));
}

/* ---- Redrawing without losing your place ---- */
function keepFocus(root, draw) {
  const el = root.contains(document.activeElement) ? document.activeElement : null;
  const key = el?.dataset?.keep;
  const text = el?.matches?.('input:not([type=checkbox]):not([type=date]):not([type=number]), textarea');
  const at = text ? [el.selectionStart, el.selectionEnd] : null;
  const drafts = [...root.querySelectorAll('[data-keep^="qa-"]')].map(x => [x.dataset.keep, x.value]);
  draw();
  const find = k => root.querySelector(`[data-keep="${CSS.escape(k)}"]`);
  for (const [k, v] of drafts) { const x = find(k); if (x) x.value = v; }
  const next = key && find(key);
  if (next) { next.focus({ preventScroll: true }); if (at) next.setSelectionRange(...at); }
}

const typing = () => main.contains(document.activeElement) &&
  document.activeElement.matches('input:not([type=checkbox]), textarea, select');

// Never redraw under someone's fingers: wait for typing, presses, and drags to end.
let pendingDraw = false, pressing = false, dragging = false;
const busy = () => typing() || pressing || dragging;
function drawPage() {
  pendingDraw = false;
  const id = route();
  const tab = allTabs().find(t => t.id === id);
  const page = BUILT[tab ? tab.kind : id];
  const itemId = tab && parts()[1];
  const key = itemId ? `${id}/${itemId}` : id;
  const moved = key !== shownPage;
  shownPage = key; shownDay = todayISO();
  const draw = () => {
    const found = itemId && findAnywhere(itemId);
    main.replaceChildren(...(found ? itemPage(tab, found.file, found.item) : itemId ? pages.gone(tab) : page ? page(tab) : pages.comingSoon(tab)));
  };
  if (moved) {
    draw();
    scrollTo(0, 0);
  } else keepFocus(main, draw);
  document.title = `${(tab || EXTRA.find(t => t.id === id)).name} | Dashboard 2027`;
}

function drawStatus() {
  const { state, detail } = store.status;
  const [ic, label] = STATUS[state];
  statusBox.className = `status status-${state}`;
  statusBox.replaceChildren(icon(ic), h('span', {}, label));
  drawBanner(state, detail);
}

let bannerKey = '';
function drawBanner(state, detail) {
  const conflicts = store.conflicts;
  const key = JSON.stringify([state === 'error' ? detail : state === 'offline', conflicts.map(c => c.id)]);
  if (key === bannerKey) return;
  bannerKey = key;
  const rows = [];
  if (state === 'error') rows.push(h('div', { class: 'notice' }, icon('alert'), h('p', { class: 'grow' }, detail), button('Try again', () => store.sync())));
  if (state === 'offline') rows.push(h('div', { class: 'notice calm' }, icon('cloud'), h('p', { class: 'grow' }, 'You are offline. Changes are kept on this device and will sync when you reconnect.')));
  for (const c of conflicts) {
    const name = store.find(c.file, c.itemId)?.title || c.mine.title || 'An item';
    rows.push(h('div', { class: 'notice' }, icon('alert'), h('p', { class: 'grow' }, `"${name}" was edited in two places.`),
      button('Choose a version', () => pages.openConflict(c))));
  }
  banner.replaceChildren(...rows);
}

/* ---- Start ---- */
function drawFrame() {
  shownPage = null; bannerKey = '';
  if (!store.connection) {
    document.title = 'Dashboard 2027';
    app.replaceChildren(connectScreen());
    return;
  }
  nav = h('nav', { class: 'nav', id: 'nav', 'aria-label': 'Tabs' });
  main = h('main', { id: 'main', tabindex: '-1' });
  statusBox = h('div', { role: 'status' });
  banner = h('div', { class: 'banners' });
  menuBtn = h('button', { type: 'button', class: 'btn btn-plain only-phone', 'aria-controls': 'nav', onclick: openMenu }, icon('menu'), 'Menu');
  frame = h('div', { class: localStorage.getItem(NARROW) ? 'frame narrow' : 'frame' },
    h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); main.focus(); } }, 'Skip to content'),
    nav, h('div', { class: 'scrim', onclick: () => closeMenu() }),
    h('div', { class: 'page' }, h('div', { class: 'topbar' }, menuBtn, statusBox), banner, main));
  app.replaceChildren(frame);
  drawNav(); drawPage(); drawStatus(); syncInert();
}

store.addEventListener('connection', drawFrame);
store.addEventListener('status', () => frame?.isConnected && drawStatus());
store.addEventListener('change', e => {
  if (!frame?.isConnected || !store.connection) return;
  drawNav();
  drawStatus();
  const { source } = e.detail;
  if (source === 'typing' || (source === 'remote' && busy())) { pendingDraw = true; return; }
  drawPage();
});
addEventListener('pointerdown', () => { pressing = true; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { pressing = false; }, 60), true);
addEventListener('dragstart', () => { dragging = true; }, true);
addEventListener('dragend', () => { dragging = false; pressing = false; }, true);
setInterval(() => { if (pendingDraw && frame?.isConnected && !busy()) drawPage(); }, 300);
addEventListener('hashchange', () => {
  if (!frame?.isConnected) return;
  drawNav(); drawPage();
  main.querySelector('h1')?.focus({ preventScroll: true });
});
addEventListener('keydown', e => { if (e.key === 'Escape' && frame?.isConnected) closeMenu(); });
phone.addEventListener('change', () => { if (frame?.isConnected) { frame.classList.remove('open'); syncInert(); } });
// Move to the new day after midnight without a reload.
setInterval(() => { if (frame?.isConnected && shownDay !== todayISO() && !busy()) { drawNav(); drawPage(); } }, 30000);

store.resume();
drawFrame();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
