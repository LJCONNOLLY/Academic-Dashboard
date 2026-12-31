// The pages that exist so far. More tabs are added in later phases.
import { store } from './store.js';
import { h, icon, button, card, panel, toast, dialog } from './ui.js';
import { todayISO, hourNow, formatLong, formatDate, formatStamp, daysLabel, isDate } from './dates.js';
import { allTabs, tabFor } from './tabs.js';

export function removeWithUndo(file, item) {
  store.remove(file, item.id);
  toast('Moved to Trash.', { label: 'Undo', run: () => store.restore(file, item.id) });
}

/* ---- Home (phase 1: greeting and a simple quick-add list) ---- */
function taskRow(item) {
  const title = h('input', {
    class: 'inline', value: item.title, 'aria-label': 'Task', 'data-keep': `t-${item.id}`,
    oninput: e => store.update('tasks', item.id, { title: e.target.value }, { quiet: true }),
  });
  return h('li', { class: item.done ? 'task done' : 'task' },
    h('input', {
      type: 'checkbox', checked: !!item.done, 'aria-label': `Complete: ${item.title}`, 'data-keep': `c-${item.id}`,
      onchange: e => store.update('tasks', item.id, { done: e.target.checked }),
    }),
    h('div', { class: 'grow' }, title,
      isDate(item.due) && h('p', { class: 'small' }, `${formatDate(item.due)}`, !item.done && ` (${daysLabel(item.due)})`)),
    button(h('span', { class: 'btn-text' }, 'Delete'), () => removeWithUndo('tasks', item), { name: 'trash', 'aria-label': `Delete: ${item.title}` }));
}

export function home() {
  const hour = hourNow();
  const today = todayISO();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const tasks = store.items('tasks').sort((a, b) => !!a.done - !!b.done);

  const title = h('input', { id: 'qa-title', required: true, autocomplete: 'off', 'data-keep': 'qa-title', maxlength: 500 });
  const due = h('input', { id: 'qa-due', type: 'date', 'data-keep': 'qa-due' });
  const form = h('form', {
    class: 'quick', onsubmit: e => {
      e.preventDefault();
      if (!title.value.trim()) return;
      const text = title.value.trim(), date = due.value;
      title.value = ''; due.value = '';
      store.add('tasks', { type: 'task', tab: 'home', title: text, due: date, done: false });
    },
  },
  h('div', { class: 'grow' }, h('label', { for: 'qa-title' }, 'New task'), title),
  h('div', {}, h('label', { for: 'qa-due' }, 'Due date (optional)'), due),
  h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'));

  return [
    panel(hello, `Today is ${formatLong(today)}.`,
      h('span', { class: 'date-tile', 'aria-hidden': 'true' }, h('span', { class: 'numeral' }, String(Number(today.slice(8)))))),
    card('Quick add', form,
      tasks.length ? h('ul', { class: 'tasks' }, tasks.map(taskRow))
        : h('p', { class: 'empty' }, 'Nothing here yet. Add a task to try out saving.')),
  ];
}

/* ---- Tabs that arrive in a later phase ---- */
export const comingSoon = tab => [
  panel(tab.name),
  card(null, h('p', { class: 'empty' }, 'This tab is not built yet. It arrives in a later phase.')),
];

/* ---- Trash ---- */
export function trash() {
  const rows = store.trash();
  return [
    panel('Trash', 'Deleted items stay here until you restore them or delete them forever.'),
    card(null, rows.length ? h('ul', { class: 'tasks' }, rows.map(({ file, item }) => {
      const name = item.title || item.name || 'Untitled';
      return h('li', { class: 'task' },
        h('div', { class: 'grow' }, h('p', {}, name),
          h('p', { class: 'small' }, `${tabFor(file, item)?.name || 'Home'}. Deleted ${formatStamp(item.deletedAt)}.`)),
        button('Restore', () => { store.restore(file, item.id); toast('Restored.'); }, { 'aria-label': `Restore: ${name}` }),
        button('Delete forever', async () => {
          const yes = await dialog({
            title: 'Delete this forever?', body: h('p', {}, `"${name}" will be removed and cannot be restored from this site.`),
            actions: [{ label: 'Delete forever', value: true, kind: 'main' }, { label: 'Keep it', value: false }],
          });
          if (yes) store.purge(file, item.id);
        }, { 'aria-label': `Delete forever: ${name}` }));
    })) : h('p', { class: 'empty' }, 'Trash is empty.')),
  ];
}

/* ---- Settings (phase 1: connection only) ---- */
export async function askDisconnect() {
  const unsaved = store.dirtyFiles().length + store.conflicts.length;
  const yes = await dialog({
    title: 'Disconnect this browser?',
    body: h('div', {},
      unsaved > 0 && h('p', { class: 'notice' }, icon('alert'), 'Some changes on this device have not been saved to GitHub yet. Disconnecting will erase them.'),
      h('p', {}, 'This removes the token and all saved copies from this browser. Your data on GitHub is not affected.')),
    actions: [{ label: 'Disconnect', value: true, kind: 'main' }, { label: 'Stay connected', value: false }],
  });
  if (!yes) return;
  store.disconnect();
}

export function settings() {
  const c = store.connection;
  return [
    panel('Settings'),
    card('Connection',
      h('p', {}, `Your data lives in ${c.owner}/${c.repo}.`),
      h('p', {}, 'Your token is saved only in this browser.'),
      button('Disconnect', askDisconnect, { kind: 'main' })),
  ];
}

/* ---- Same item edited in two places ---- */
const LABELS = { title: 'Title', name: 'Name', due: 'Due date', done: 'Completed', notes: 'Notes', status: 'Status', nextStep: 'Next step', link: 'Link', deletedAt: 'Deleted', decision: 'Decision' };
const HIDE = new Set(['id', 'type', 'createdAt', 'updatedAt', 'tab', 'order']);
function show(k, v) {
  if (v === undefined || v === '' || v === null) return k === 'deletedAt' ? 'No' : 'Blank';
  if (k === 'deletedAt') return 'Yes';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (isDate(v)) return formatDate(v);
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
      h('div', { class: 'versions' }, side('This device', c.mine), side('Saved on GitHub', saved))),
    actions: [
      { label: 'Use this device', value: 'mine', kind: 'main' },
      { label: 'Use GitHub', value: 'saved' },
      { label: 'Keep both', value: 'both' },
      { label: 'Decide later', value: null }],
  }).then(choice => choice && store.resolve(c.id, choice));
}

/* ---- Connect screen ---- */
export function connect() {
  const guess = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const token = h('input', { id: 'token', type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', required: true, 'aria-describedby': 'token-help' });
  const owner = h('input', { id: 'owner', value: guess, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true });
  const repo = h('input', { id: 'repo', value: 'dashboard-2027-data', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true });
  const error = h('p', { class: 'notice', role: 'alert', hidden: true });
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Connect');
  const fail = m => { error.replaceChildren(icon('alert'), m); error.hidden = false; };
  return h('main', { class: 'connect' }, h('div', { class: 'card' },
    h('h1', {}, 'Connect your dashboard'),
    h('p', {}, 'Your information is kept in a private GitHub repository. Enter your access token to open it here.'),
    h('form', {
      onsubmit: async e => {
        e.preventDefault();
        error.hidden = true;
        const t = token.value.trim();
        if (/^(ghp|gho|ghu|ghs)_/.test(t)) return fail('That is a classic token, which can open all of your repositories. Please create a fine-grained token instead. It starts with github_pat_.');
        if (!/^github_pat_\w+$/.test(t)) return fail('That does not look like a fine-grained token. It should start with github_pat_.');
        go.disabled = true; go.textContent = 'Connecting';
        try { await store.connect({ token: t, owner: owner.value.trim(), repo: repo.value.trim() }); token.value = ''; store.emit('connection'); }
        catch (err) { fail(err.message); go.disabled = false; go.textContent = 'Connect'; }
      },
    },
    h('label', { for: 'token' }, 'Access token'), token,
    h('p', { id: 'token-help', class: 'small' }, 'The token is saved only in this browser. Use a device that you trust.'),
    h('label', { for: 'owner' }, 'GitHub username'), owner,
    h('label', { for: 'repo' }, 'Private data repository'), repo,
    error, go)));
}

export const tabName = id => allTabs().find(t => t.id === id)?.name;
