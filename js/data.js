// Export everything as one file, and bring it back. A file is checked before
// anything in it is used, and importing never deletes what is already here.
import { store } from './store.js';
import { SCHEMA } from './model.js';
import { same } from './merge.js';
import { todayISO } from './dates.js';

const APP = 'dashboard-2027';
export function makeExport() {
  const files = Object.fromEntries(store.names().map(f => [f, store.raw(f)]));
  return { filename: `dashboard-2027-${todayISO()}.json`, data: JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), files }, null, 1), count: Object.values(files).flat().length };
}

// Which kind of value each field may hold, taken from the item pages.
const FIELDS = Object.values(SCHEMA).flatMap(t => t.sections.flatMap(x => x.fields));
const LISTS = new Set([...FIELDS.filter(f => f.type === 'list').map(f => f.key), 'steps', 'parts', 'questionHistory', 'doneDates', 'skipDates']);
const NUMBERS = new Set([...FIELDS.filter(f => f.type === 'number').map(f => f.key), 'order']);
const FLAGS = new Set(['done', 'hidden', 'needsDate', 'priority']);
const DATES_ONLY = new Set(['doneDates', 'skipDates']);
const flat = v => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const isObject = x => x && typeof x === 'object' && !Array.isArray(x);
function goodValue(k, v) {
  if (LISTS.has(k)) return Array.isArray(v) && v.every(x => (DATES_ONLY.has(k) ? typeof x === 'string' : isObject(x) && typeof x.id === 'string' && Object.entries(x).every(([key, y]) => (key === 'done' ? typeof y === 'boolean' : key === 'subs' ? Array.isArray(y) && y.every(z => isObject(z) && typeof z.id === 'string' && Object.entries(z).every(([n, w]) => (n === 'done' ? typeof w === 'boolean' : typeof w === 'string'))) : typeof y === 'string' || typeof y === 'number'))));
  if (FLAGS.has(k)) return typeof v === 'boolean' || v === null;
  if (NUMBERS.has(k)) return typeof v === 'number' || typeof v === 'string' || v === null;
  return typeof v === 'string' || (v === null && k === 'file');
}
const goodItem = (file, i) => isObject(i) && typeof i.id === 'string' && /^[\w-]{1,100}$/.test(i.id) && !i.id.includes('--') && (file === 'settings' ? (i.type === 'focus' && typeof i.project === 'string') || i.type === 'tab' && typeof i.name === 'string' && typeof i.kind === 'string' : Object.hasOwn(SCHEMA, i.type)) && JSON.stringify(i).length < 200000 && Object.entries(i).every(([k, v]) => flat(v) || Array.isArray(v) ? goodValue(k, v) : false);

// { added, changed, same, bad } or an error in plain words.
export function readImport(text) {
  let d; try { d = JSON.parse(text); } catch { d = null; }
  if (d?.app !== APP || !isObject(d.files)) throw new Error('This is not a file exported from this dashboard. Nothing was changed.');
  if (d.version !== 1) throw new Error('This file came from a newer version of the dashboard. Nothing was changed.');
  const out = { added: [], changed: [], same: 0, bad: 0, at: typeof d.exportedAt === 'string' ? d.exportedAt : '' };
  const bare = ({ updatedAt, ...rest }) => rest;
  for (const [file, items] of Object.entries(d.files)) {
    if (!store.names().includes(file) || !Array.isArray(items)) { out.bad += Array.isArray(items) ? items.length : 1; continue; }
    const seen = new Set();
    for (const item of items) {
      if (!goodItem(file, item) || seen.has(item.id)) { out.bad++; continue; }
      seen.add(item.id);
      const now = store.find(file, item.id);
      if (!now) out.added.push({ file, item }); else if (same(bare(now), bare(item))) out.same++; else out.changed.push({ file, item, was: now });
    }
  }
  return out;
}
// Returns a function that undoes the import.
export function applyImport(entries) {
  const stamp = item => ({ ...item, updatedAt: new Date().toISOString() });
  store.batch(() => entries.forEach(({ file, item }) => store.put(file, item.id, stamp(item))));
  return () => store.batch(() => entries.forEach(({ file, item, was }) => store.put(file, item.id, was ? stamp(was) : null)));
}
