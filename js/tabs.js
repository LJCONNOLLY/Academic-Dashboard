// Tab names live in the private database. The generic names here
// are only used if they are missing.
import { store } from './store.js';

const FALLBACK = [
  ['home', 'Home', 'Overview', 'home', null],
  ['calendar', 'Calendar', 'Overview', 'calendar', null],
  ['wins', 'Wins', 'Overview', 'pot', 'wins'],
  ['teaching', 'Teaching', 'Courses', 'video', 'teaching'],
  ['course', 'Course', 'Courses', 'chat', 'course'],
  ['dissertation', 'Dissertation', 'Research', 'book', 'dissertation'],
  ['exams', 'Exams', 'Research', 'list', 'exams'],
  ['articles', 'Articles', 'Research', 'pen', 'publications'],
  ['conferences', 'Conferences', 'Professional', 'people', 'conferences'],
  ['opportunities', 'Opportunities', 'Professional', 'megaphone', 'opportunities'],
  ['center', 'Projects', 'Professional', 'mic', 'center'],
  ['jobs', 'Jobs', 'Professional', 'briefcase', 'jobs'],
  ['ideas', 'Ideas', 'Capture', 'bulb', 'ideas'],
].map(([kind, name, group, icon, file], order) => ({ id: kind, type: 'tab', kind, name, group, icon, file, order }));

// Added to menus that were saved before the Wins tab existed, right after Calendar.
const WINS = { ...FALLBACK.find(t => t.id === 'wins'), order: 1.5 };
// These come first in the menu, in this order. The rest wait under More.
export const MAIN_KINDS = ['home', 'dissertation', 'exams', 'articles', 'teaching', 'course', 'conferences'];
export const isMain = tab => MAIN_KINDS.includes(tab?.kind);
export const mainTabs = () => MAIN_KINDS.map(k => allTabs().find(t => t.kind === k)).filter(Boolean);
export const NO_TASKS = new Set(['calendar', 'wins']);

export function allTabs() {
  const saved = store.items('settings').filter(i => i.type === 'tab');
  return (!saved.length ? FALLBACK : saved.some(t => t.kind === 'wins') ? saved : [...saved, WINS]).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}
export const visibleTabs = () => allTabs().filter(t => !t.hidden);

/* ---- Changing tabs, from the Settings page ---- */
// The first change also saves the generic tabs, if none were saved yet.
const change = work => store.batch(() => {
  if (!store.items('settings').some(i => i.type === 'tab')) FALLBACK.forEach(t => store.add('settings', t));
  else if (!store.items('settings').some(i => i.type === 'tab' && i.kind === 'wins')) store.add('settings', WINS);
  work();
});
export const editTab = (id, patch) => change(() => store.update('settings', id, patch));
export const renameTab = (id, name) => { if (!store.find('settings', id)) editTab(id, {}); store.update('settings', id, { name }, { quiet: true }); };
// [[section name, tabs], ...] in menu order, hidden tabs included.
export function sections() {
  const m = new Map();
  for (const t of allTabs().filter(t => !isMain(t))) { const g = t.group || 'More'; if (!m.has(g)) m.set(g, []); m.get(g).push(t); }
  return [...m];
}
const saveOrder = list => change(() => list.flatMap(([, tabs]) => tabs).forEach((t, order) => { if (t.order !== order) store.update('settings', t.id, { order }); }));
const swap = (a, i, j) => { if (a[i] && a[j]) [a[i], a[j]] = [a[j], a[i]]; };
export function moveTab(id, by) {
  const list = sections(), tabs = list.find(([, t]) => t.some(x => x.id === id))[1], i = tabs.findIndex(t => t.id === id);
  swap(tabs, i, i + by); saveOrder(list);
}
export function moveSection(name, by) {
  const list = sections(), i = list.findIndex(([g]) => g === name);
  swap(list, i, i + by); saveOrder(list);
}
// A tab that changes section goes to the end of the new one.
export function setSection(id, name) {
  const group = name.trim() || 'More';
  if ((allTabs().find(t => t.id === id)?.group || 'More') === group) return;
  change(() => store.update('settings', id, { group, order: 9999 }));
  saveOrder(sections());
}
export function addTab(name) {
  const id = `tab-${crypto.randomUUID().slice(0, 8)}`;
  change(() => store.add('settings', { id, type: 'tab', kind: 'custom', name, group: 'My tabs', icon: 'folder', file: null, hidden: false, order: 9999 }));
  saveOrder(sections());
  return id;
}

export function tabFor(file, item) {
  const tabs = allTabs();
  return tabs.find(t => t.id === item.tab) || tabs.find(t => t.file && t.file === file);
}
