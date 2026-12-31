// The frame around every page: the paper, the menu, save status, and page switching.
import { store } from './store.js';
import { h, icon, button } from './ui.js';
import { visibleTabs, allTabs, isMain, MAIN_KINDS } from './tabs.js';
import { findAnywhere } from './model.js';
import { itemPage } from './itempage.js';
import { wavy } from './wave.js';
import { everything } from './everything.js';
import { todo } from './todo.js';
import { home } from './home.js';
import { winsPage } from './winpage.js';
import { articles } from './articles.js';
import { conferences } from './conferences.js';
import { calendar } from './calendar.js';
import { opportunities } from './opportunities.js';
import { teaching, repeatPage } from './teaching.js';
import { course, projectPage } from './course.js';
import { dissertation } from './dissertation.js';
import { exams, practicePage } from './exams.js';
import { todayISO } from './dates.js';
import * as pages from './pages.js';
import { center, jobs, ideas, ideaPage, custom } from './more.js';
import { settings } from './settings.js';
import { search } from './search.js';
import { timeUp, backTo, skip, ROUTE } from './timeup.js';
import { guide } from './guide.js';
import { connectScreen } from './connect.js';

const app = document.getElementById('app');
const STATUS = {
  saving: ['sync', 'Saving'], saved: ['check', 'Saved'], offline: ['cloud', 'Offline'], error: ['alert', 'Error'],
};
const EXTRA = [
  { id: 'everything', name: 'Everything else', icon: 'list' },
  { id: 'guide', name: 'Guide', icon: 'question' },
  { id: 'trash', name: 'Trash', icon: 'trash' },
  { id: 'site-settings', name: 'Settings', icon: 'settings' },
];
const TODO = { id: 'todo', name: 'To-do list', icon: 'check' };
const SEARCH = { id: 'search', name: 'Search', icon: 'search' };
const OTHER = [TODO, ...EXTRA, SEARCH, { id: ROUTE, name: 'Time is up' }];
// Extra cards on the pages of some kinds of items.
const EXTRAS = { repeat: repeatPage, project: projectPage, practice: practicePage, idea: ideaPage };
const BUILT = { home, calendar, wins: winsPage, teaching, course, dissertation, exams, articles, conferences, opportunities, center, jobs, ideas, custom, everything, todo, guide, [ROUTE]: timeUp, trash: pages.trash, 'site-settings': settings, search: () => search(query) };

let backLink, searchRow, nav, main, statusBox, banner, menuBtn, frame, shownPage, shownDay;

// Addresses look like #articles or #articles--item-id.
const parts = () => location.hash.slice(1).split('--');
const route = () => {
  const id = parts()[0];
  if (OTHER.some(t => t.id === id) || allTabs().some(t => t.id === id)) return id;
  return visibleTabs()[0]?.id || 'site-settings';
};

/* ---- Search box, on the Search page ---- */
let query = '', searchBox;
function drawSearch() {
  const go = () => { query = searchBox.value; drawPage(); };
  searchBox = h('input', { type: 'search', id: 'search-box', autocomplete: 'off', maxlength: 200, 'aria-label': 'Search all tabs', value: query, oninput: go });
  // Enter moves to the first result.
  return h('form', { class: 'search', role: 'search', onsubmit: e => { e.preventDefault(); go(); setTimeout(() => main.querySelector('.tasks a')?.focus(), 50); } }, icon('search'), searchBox);
}

/* ---- The menu: every page, on one sheet ---- */
function navLink(tab, current) {
  return h('li', {}, h('a', {
    href: `#${tab.id}`, 'aria-current': tab.id === current ? 'page' : null,
    'data-keep': `nav-${tab.id}`, title: tab.name,
    onclick: () => closeMenu(false),
  }, icon(tab.icon), h('span', { class: 'nav-name' }, tab.name)));
}

function drawNav() {
  const current = route(), shown = visibleTabs(), mains = MAIN_KINDS.map(k => shown.find(t => t.kind === k)).filter(Boolean);
  mains.splice(1, 0, TODO);
  const groups = new Map();
  for (const t of shown.filter(t => !isMain(t))) {
    if (!groups.has(t.group)) groups.set(t.group, []);
    groups.get(t.group).push(t);
  }
  const scroll = nav.scrollTop;
  keepFocus(nav, () => nav.replaceChildren(
    h('div', { class: 'nav-top' }, h('p', { class: 'brand' }, 'Menu'), wavy(button('Close', () => closeMenu(), { class: 'menu-btn', 'data-keep': 'close-menu', 'aria-label': 'Close menu' }), { seed: 'menu' })),
    h('div', { class: 'nav-lists' }, h('ul', {}, mains.map(t => navLink(t, current))),
      h('div', { id: 'nav-rest' },
        [...groups].map(([name, tabs]) => h('section', {}, h('h2', {}, name || 'More'), h('ul', {}, tabs.map(t => navLink(t, current))))),
        h('section', { class: 'nav-end' }, h('h2', {}, 'Manage'), h('ul', {}, [SEARCH, ...EXTRA].map(t => navLink(t, current))))))));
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
// While the menu is open, the page behind it cannot be reached, and vice versa.
function syncInert() {
  const open = frame.classList.contains('open');
  nav.inert = !open;
  frame.querySelector('.page').inert = open;
  document.documentElement.classList.toggle('menu-open', open);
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

// Neighboring cards share two or three columns on a laptop. Each card goes to
// the column that keeps the bottoms closest to even, then stays there while
// the page is open.
const wide = [matchMedia('(min-width: 1200px)'), matchMedia('(min-width: 2100px)')];
let places = [], shownItems = [];
const FULL = '.month, .week, .board, .lists, .full-width, .edit-steps';
function evenly(heights, n) {
  const sizes = Array(n).fill(0);
  if (heights.length > 9) return heights.map(x => { const k = sizes.indexOf(Math.min(...sizes)); sizes[k] += x; return k; });
  let best = Infinity, where = [];
  const now = [];
  const place = i => {
    if (i === heights.length) { const top = Math.max(...sizes); if (top < best - 8) { best = top; where = [...now]; } return; }
    // A new column is only opened after the one before it, so the first card stays top left.
    const open = Math.min(n, Math.max(-1, ...now.slice(0, i)) + 2);
    for (let k = 0; k < open; k++) if (sizes[k] + heights[i] < best) { now[i] = k; sizes[k] += heights[i]; place(i + 1); sizes[k] -= heights[i]; }
  };
  place(0);
  return where;
}
function layOut(items, fresh) {
  shownItems = items;
  const columns = Math.min(3, 1 + wide.filter(m => m.matches).length), runs = [];
  for (const el of items.flat(Infinity).filter(Boolean)) {
    const small = el.matches('.card') && !el.querySelector(FULL);
    if (small && Array.isArray(runs.at(-1))) runs.at(-1).push(el); else runs.push(small ? [el] : el);
  }
  const old = places; places = [];
  main.replaceChildren(...runs.map(run => (Array.isArray(run) && (columns < 2 || run.length < 2) ? run : [run])).flat().map(x => {
    if (!Array.isArray(x)) return x;
    const n = Math.min(columns, x.length), box = h('div', { class: `cols cols-${n}` }, Array.from({ length: n }, () => h('div', { class: 'col' })));
    box.cards = x; box.firstElementChild.append(...x);
    return box;
  }));
  main.querySelectorAll('.cols').forEach((box, i) => {
    const cols = [...box.children], cards = box.cards, kept = !fresh && old[i]?.length === cards.length && old[i];
    const where = kept || evenly(cards.map(c => c.offsetHeight + 24), cols.length);
    cards.forEach((c, j) => cols[Math.min(where[j], cols.length - 1)].append(c));
    places.push(where);
    // Close enough: stretch the last card in each column so the bottoms line up.
    const ends = cols.map(c => c.offsetHeight); if (cards.length === 2 || Math.max(...ends) - Math.min(...ends) < 260) box.classList.add('even');
  });
}
for (const m of wide) m.addEventListener('change', () => {
  if (!frame?.isConnected) return;
  // Moves the same cards, so nothing typed or opened is lost.
  const at = document.activeElement; layOut(shownItems, true); if (at?.isConnected && at !== document.activeElement) at.focus({ preventScroll: true });
});
let pendingDraw = false, pressing = false, dragging = false;
// Never redraw under someone's fingers: wait for typing, presses, and drags to end.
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
    layOut(found ? itemPage(tab, found.file, found.item, { extra: EXTRAS[found.item.type]?.(found.file, found.item) || [] }) : itemId ? pages.gone(tab) : (page || custom)(tab), moved);
  };
  if (moved) {
    draw();
    scrollTo(0, 0);
  } else keepFocus(main, draw);
  const isHome = !itemId && page === home, up = itemId ? (tab.kind === 'home' ? EXTRA[0] : tab) : null, first = visibleTabs()[0]?.id || 'home';
  backLink.hidden = isHome;
  backLink.className = up ? 'back' : 'back-home';
  backLink.href = `#${up ? up.id : first}`;
  backLink.textContent = up ? 'Back' : 'Back home';
  backLink.onclick = null;
  if (id === ROUTE) { backLink.href = backTo(); backLink.textContent = 'Skip for now'; backLink.onclick = skip; }
  if (up) backLink.setAttribute('aria-label', `Back to ${up.name}`); else backLink.removeAttribute('aria-label');
  searchRow.hidden = id !== 'search';
  document.title = `${(tab || OTHER.find(t => t.id === id)).name} | Dashboard 2027`;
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
  if (state === 'offline') rows.push(h('div', { class: 'notice calm' }, icon('cloud'), h('p', { class: 'grow' }, 'You are offline. Changes are kept in this browser and will save when you reconnect.')));
  for (const c of conflicts) {
    const name = store.find(c.file, c.itemId)?.title || c.mine.title || 'An item';
    rows.push(h('div', { class: 'notice' }, icon('alert'), h('p', { class: 'grow' }, `"${name}" was edited in two places.`),
      button('Choose a version', () => pages.openConflict(c))));
  }
  banner.replaceChildren(...rows);
}

/* ---- Start ---- */
// Never shows an empty dashboard while the data is still on its way.
let isWaiting = false;
function waiting() {
  frame = null; isWaiting = true;
  const { state, detail } = store.status;
  const text = state === 'offline' ? 'You are offline. Your dashboard will load when you reconnect.' : state === 'error' ? `${detail} This page will keep trying.` : 'Loading your dashboard';
  if (app.textContent.endsWith(text)) return;
  app.replaceChildren(h('main', { class: 'connect' }, h('section', { class: 'card', role: 'status' }, h('h1', {}, 'Dashboard 2027'), h('p', {}, text), state === 'error' && button('Sign in again', () => store.disconnect()))));
}
function drawFrame() {
  shownPage = null; bannerKey = '';
  isWaiting = false;
  document.documentElement.classList.remove('menu-open');
  if (!store.connection) { frame = null; document.title = 'Dashboard 2027'; app.replaceChildren(connectScreen()); return; }
  if (!store.loaded) { waiting(); return; }
  nav = h('nav', { class: 'nav', id: 'nav', 'aria-label': 'Tabs' });
  main = h('main', { id: 'main', tabindex: '-1' });
  statusBox = h('div', { role: 'status' });
  banner = h('div', { class: 'banners' });
  menuBtn = wavy(h('button', { type: 'button', class: 'menu-btn', 'aria-controls': 'nav', onclick: openMenu }, 'Menu'), { seed: 'menu' });
  backLink = h('a', {}); searchRow = drawSearch();
  frame = h('div', { class: 'frame' },
    h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); main.focus(); } }, 'Skip to content'),
    nav, h('div', { class: 'scrim', onclick: () => closeMenu() }),
    wavy(h('div', { class: 'page' }, h('div', { class: 'topbar' }, backLink, menuBtn), banner, searchRow, main, h('footer', { class: 'foot' }, statusBox)), { fill: '#FAF5EA', line: 3, amp: matchMedia('(max-width: 899px)').matches ? 3 : 7, step: 230, lean: 4, seed: 'page' }));
  app.replaceChildren(frame);
  drawNav(); drawPage(); drawStatus(); syncInert();
}

store.addEventListener('connection', drawFrame);
store.addEventListener('status', () => { if (frame?.isConnected) drawStatus(); else if (isWaiting) drawFrame(); });
store.addEventListener('change', e => {
  if (!frame?.isConnected) return;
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
  (route() === 'search' ? searchBox : main.querySelector('h1'))?.focus({ preventScroll: true });
});
addEventListener('keydown', e => { if (e.key === 'Escape' && frame?.isConnected) closeMenu(); });
// Move to the new day after midnight without a reload.
setInterval(() => { if (frame?.isConnected && shownDay !== todayISO() && !busy()) { drawNav(); drawPage(); } }, 30000);

drawFrame();
store.resume();
drawFrame();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
