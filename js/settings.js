// Settings: tabs, export, and import.
import { store } from './store.js';
import { h, icon, button, card, panel, toast, dialog } from './ui.js';
import { formatStamp } from './dates.js';
import { addBox, linkTo } from './fields.js';
import { addTab, allTabs, editTab, isMain, mainTabs, moveSection, moveTab, renameTab, sections, setSection } from './tabs.js';
import { passwordCard } from './connect.js';
import { applyImport, makeExport, readImport } from './data.js';

const open = new Set();
function tabRow(t, i, n) {
  const id = `tab-${t.id}`, home = t.kind === 'home';
  return h('li', { class: t.hidden ? 'tab-row off' : 'tab-row' },
    h('div', { class: 'tab-main' },
      h('div', { class: 'grow' }, h('label', { for: `${id}-name`, class: 'sr' }, `Name of tab: ${t.name || 'Untitled'}`),
        h('input', { id: `${id}-name`, 'data-keep': `${id}-name`, type: 'text', maxlength: 80, autocomplete: 'off', value: t.name || '', oninput: e => renameTab(t.id, e.target.value), onblur: e => { if (!e.target.value.trim()) editTab(t.id, { name: 'Untitled tab' }); } })),
      !isMain(t) && h('button', { type: 'button', class: 'icon-btn up', 'aria-label': `Move ${t.name} up`, disabled: i === 0, 'data-keep': `${id}-up`, onclick: () => moveTab(t.id, -1) }, icon('collapse')),
      !isMain(t) && h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move ${t.name} down`, disabled: i === n - 1, 'data-keep': `${id}-down`, onclick: () => moveTab(t.id, 1) }, icon('down')),
      home ? h('span', { class: 'small always' }, 'Always shown') : button(t.hidden ? 'Show' : 'Hide', () => {
        editTab(t.id, { hidden: !t.hidden });
        toast(t.hidden ? 'Back in the menu.' : 'Hidden from the menu. Nothing in it was deleted.');
      }, { 'data-keep': `${id}-hide`, 'aria-label': `${t.hidden ? 'Show' : 'Hide'} ${t.name}` })),
    isMain(t) ? t.hidden && h('p', { class: 'small' }, h('a', { href: linkTo(t) }, `Open ${t.name}`)) : h('details', { open: open.has(t.id), ontoggle: e => { if (e.target.open) open.add(t.id); else open.delete(t.id); } }, h('summary', { class: 'small' }, 'More', h('span', { class: 'sr' }, ` for ${t.name}`)),
      h('div', { class: 'fields' },
        h('div', {}, h('label', { for: `${id}-group` }, 'Menu section'), h('input', { id: `${id}-group`, 'data-keep': `${id}-group`, type: 'text', list: 'tab-sections', maxlength: 40, autocomplete: 'off', value: t.group || 'More', onchange: e => { const v = e.target.value; setTimeout(() => setSection(t.id, v), 0); } }), h('p', { class: 'hint' }, 'Pick one, or type a new name.')),
        t.hidden && h('p', { class: 'small' }, h('a', { href: linkTo(t) }, `Open ${t.name}`)))));
}

function save() {
  const { filename, data, count } = makeExport();
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  h('a', { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(`Exported ${count} items. Look in your downloads.`);
}
async function askDisconnect() {
  const unsaved = store.dirtyFiles().length + store.conflicts.length;
  const yes = await dialog({ title: 'Sign out of this browser?',
    body: h('div', {}, unsaved > 0 && h('p', { class: 'notice' }, icon('alert'), 'Some changes here have not been saved yet. Signing out will erase them.'),
      h('p', {}, 'This removes your saved copies from this browser. Your data is not affected, and you can sign in again with your password.')),
    actions: [{ label: 'Sign out', value: true, kind: 'main' }, { label: 'Stay signed in', value: false }] });
  if (yes) store.disconnect();
}
async function bringIn(file) {
  let r;
  try { if (file.size > 30e6) throw new Error('That file is too large to be an export from this dashboard. Nothing was changed.'); r = readImport(await file.text()); }
  catch (e) { toast(e.message || 'That file could not be read. Nothing was changed.'); return; }
  const add = r.added.length, diff = r.changed.length, count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const choice = await dialog({ title: add + diff ? 'Import this file?' : 'Nothing to import',
    body: h('div', {}, r.at && h('p', { class: 'small' }, `Exported ${formatStamp(r.at)}.`), h('ul', { class: 'dots' },
      h('li', {}, `${count(add, 'item is', 'items are')} missing here and will be added.`), h('li', {}, `${count(diff, 'item is', 'items are')} different here.`), h('li', {}, `${count(r.same, 'item is', 'items are')} already the same.`),
      r.bad > 0 && h('li', {}, `${count(r.bad, 'entry', 'entries')} could not be read and will be skipped.`)),
    h('p', {}, 'Items that are not in the file stay as they are. Nothing is deleted.')),
    actions: [diff > 0 && { label: 'Use the file for all of them', value: 'all', kind: add ? 'plain' : 'main' }, add > 0 && { label: diff ? 'Only add what is missing' : 'Add them', value: 'add', kind: 'main' }, { label: add + diff ? 'Cancel' : 'Close', value: null }].filter(Boolean) });
  if (!choice) return;
  const entries = choice === 'all' ? [...r.added, ...r.changed] : r.added, undo = applyImport(entries);
  toast(`Imported ${count(entries.length, 'item', 'items')}.`, { label: 'Undo', run: () => { undo(); toast('Import undone.'); } });
}

function welcome() {
  const home = allTabs().find(t => t.kind === 'home');
  return home && card('Welcome', h('div', {}, h('label', { for: 'greeting' }, 'Your name on the Home page'), h('input', { id: 'greeting', 'data-keep': 'greeting', type: 'text', maxlength: 40, autocomplete: 'off', value: home.greeting || '', oninput: e => {
    if (!store.find('settings', home.id)) editTab(home.id, {});
    store.update('settings', home.id, { greeting: e.target.value }, { quiet: true });
  } })));
}

export function settings() {
  const list = sections();
  return [
    panel('Settings'),
    welcome(),
    card('Tabs', h('p', { class: 'small' }, 'Rename or hide any tab. Hiding never deletes anything, and dates in a hidden tab still show on the Calendar.'),
      h('datalist', { id: 'tab-sections' }, list.map(([g]) => h('option', { value: g }))),
      h('section', { class: 'tab-section' }, h('h3', {}, 'Main menu'), h('ul', { class: 'tab-list' }, mainTabs().map((t, n) => tabRow(t, n, 0)))),
      h('p', { class: 'small' }, 'The tabs below come after those in the menu, in this order.'),
      list.map(([g, tabs], i) => h('section', { class: 'tab-section' },
        h('div', { class: 'section-head' }, h('h3', { class: 'grow' }, g),
          h('button', { type: 'button', class: 'icon-btn up', 'aria-label': `Move the ${g} section up`, disabled: i === 0, 'data-keep': `sec-${g}-up`, onclick: () => moveSection(g, -1) }, icon('collapse')),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move the ${g} section down`, disabled: i === list.length - 1, 'data-keep': `sec-${g}-down`, onclick: () => moveSection(g, 1) }, icon('down'))),
        h('ul', { class: 'tab-list' }, tabs.map((t, n) => tabRow(t, n, tabs.length))))),
      h('div', { class: 'import' }, h('p', { class: 'small' }, 'A new tab starts with tasks, deadlines, notes, and links.'),
        addBox({ label: 'New tab', make: name => { const id = addTab(name.slice(0, 80)); toast('Tab added.', { label: 'Open', run: () => { location.hash = id; } }); } }))),
    card('Export', h('p', {}, 'Saves everything you have entered, including Trash and your tabs, as one file on your device. Your Google Calendar is not included, because Google already keeps it.'), button('Export everything', save, { kind: 'main' })),
    card('Import', h('p', { id: 'import-help' }, 'Choose a file you exported from here. You will see what would change before anything happens.'),
      h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Exported file', 'aria-describedby': 'import-help', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) bringIn(f); } })),
    card('Password', passwordCard()),
    card('Where your data lives',
      h('p', {}, 'Everything you type is saved in your private GitHub repository. Only you can open it.'),
      h('p', {}, 'Changes that have not been saved yet are kept in this browser until they are.'),
      button('Sign out of this browser', askDisconnect)),
  ];
}
