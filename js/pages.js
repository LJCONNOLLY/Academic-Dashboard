// Trash and choosing between two versions.
import { store } from './store.js';
import { h, icon, button, card, panel, toast, dialog } from './ui.js';
import { formatDate, formatStamp, isDate } from './dates.js';
import { tabFor } from './tabs.js';
import { titleOf } from './model.js';

export const gone = tab => [
  panel('Not here'),
  card(null, h('p', {}, 'This item was deleted or has not loaded yet. Check Trash if you expected to see it.'), h('a', { href: `#${tab.id}` }, `Back to ${tab.name}`)),
];

/* ---- Trash ---- */
export function trash() {
  const rows = store.trash();
  return [
    panel('Trash', 'Deleted items stay here until you restore them or delete them forever.'),
    card(null, rows.length ? h('ul', { class: 'tasks' }, rows.map(({ file, item }) => {
      const name = titleOf(item);
      return h('li', { class: 'task' },
        h('div', { class: 'grow' }, h('p', {}, name),
          h('p', { class: 'small' }, `${tabFor(file, item)?.name || 'Home'}. Deleted ${formatStamp(item.deletedAt)}.`)),
        button('Restore', () => { store.restore(file, item.id); toast('Restored.'); }, { 'aria-label': `Restore: ${name}` }),
        button('Delete forever', async () => {
          const yes = await dialog({
            title: 'Delete this forever?', body: h('p', {}, `"${name}" will be removed and cannot be restored.`),
            actions: [{ label: 'Delete forever', value: true, kind: 'main' }, { label: 'Keep it', value: false }],
          });
          if (yes) store.purge(file, item.id);
        }, { 'aria-label': `Delete forever: ${name}` }));
    })) : h('p', { class: 'empty' }, 'Trash is empty.')),
  ];
}

/* ---- Same item edited in two places ---- */
const LABELS = { title: 'Title', name: 'Name', due: 'Due date', done: 'Completed', notes: 'Notes', status: 'Status', nextStep: 'Next step', link: 'Link', deletedAt: 'Deleted', decision: 'Decision', needsInfo: 'Still needs', dueTime: 'Time', approx: 'Expected month', wordsNow: 'Current word count', checks: 'Checklists', steps: 'Steps', parts: 'Parts', doneDates: 'Dates done', skipDates: 'Dates skipped', every: 'Repeats', meets: 'Meeting day and time', docs: 'Google Docs', quotes: 'Quotations', guest: 'Guest', book: 'Book', closes: 'How it closes', forTab: 'Tab it belongs to', group: 'Menu section', hidden: 'Hidden', print: 'Folder pattern', start: 'Starts', end: 'Ends', area: 'Type', size: 'Size', date: 'Date' };
const HIDE = new Set(['id', 'type', 'createdAt', 'updatedAt', 'order', 'movedTo', 'fromCall']);
function show(k, v) {
  if (v === undefined || v === '' || v === null) return k === 'deletedAt' ? 'No' : 'Blank';
  if (k === 'deletedAt') return 'Yes';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (isDate(v)) return formatDate(v);
  if (Array.isArray(v)) return v.map(x => (typeof x === 'string' ? x : `${x.text || x.url || x.date || 'Untitled'}${x.done ? ' (done)' : ''}`)).join('\n') || 'Blank';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}
const words = k => LABELS[k] || k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase());

export function openConflict(c) {
  const saved = store.find(c.file, c.itemId) || {};
  const keys = [...new Set([...Object.keys(saved), ...Object.keys(c.mine)])].filter(k => !HIDE.has(k));
  const differs = keys.filter(k => show(k, saved[k]) !== show(k, c.mine[k]));
  const side = (title, item) => h('section', { class: 'version' }, h('h3', {}, title),
    h('p', { class: 'small' }, `Last edited ${formatStamp(item.updatedAt)}`),
    h('dl', {}, (differs.length ? differs : keys).flatMap(k => [h('dt', {}, words(k)), h('dd', {}, show(k, item[k]))])));
  return dialog({
    title: `Choose a version of "${saved.title || c.mine.title || saved.name || c.mine.name || 'Untitled'}"`,
    body: h('div', {}, h('p', {}, 'This item was edited in two places. Nothing has been lost.'),
      h('div', { class: 'versions' }, side('This device', c.mine), side('Saved version', saved))),
    actions: [
      { label: 'Use this device', value: 'mine', kind: 'main' },
      { label: 'Use the saved version', value: 'saved' },
      { label: 'Keep both', value: 'both' },
      { label: 'Decide later', value: null }],
  }).then(choice => choice && store.resolve(c.id, choice));
}
