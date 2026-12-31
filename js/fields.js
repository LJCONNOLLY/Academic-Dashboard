// Edit fields that save by themselves, and the page for a single item.
import { store } from './store.js';
import { h, icon, button, card, panel, toast, safeLink } from './ui.js';
import { allTabs, tabFor } from './tabs.js';
import { formatDate, isDate, daysLabel, daysBetween, todayISO } from './dates.js';
import { SCHEMA, titleOf, needs, isMonth, monthName } from './model.js';

export const linkTo = (tab, item) => `#/${encodeURIComponent(tab?.id || 'home')}${item ? '/' + encodeURIComponent(item.id) : ''}`;

export function removeWithUndo(file, item) {
  store.remove(file, item.id);
  toast('Moved to Trash.', { label: 'Undo', run: () => store.restore(file, item.id) });
}

/* ---- Tags: always words, sometimes with an icon ---- */
export const tag = (text, { kind = '', name } = {}) => h('span', { class: `tag ${kind && 'tag-' + kind}` }, name && icon(name), text);
export const needTags = item => needs(item).map(n => tag(n.tag, { kind: 'need', name: 'alert' }));
export function dayTag(date, { committed = true } = {}) {
  const n = daysBetween(todayISO(), date);
  if (committed && n <= 7) return tag(daysLabel(date), { kind: 'urgent', name: 'clock' });
  return tag(daysLabel(date), { kind: committed ? '' : 'optional' });
}

/* ---- One field ---- */
function control(f, value, save, id, keep) {
  const base = { id, 'data-keep': keep };
  if (f.type === 'select') {
    return h('select', { ...base, onchange: e => save(e.target.value, false) },
      f.options.map(o => (Array.isArray(o) ? o : [o, o])).map(([v, label]) => h('option', { value: v, selected: v === (value ?? '') }, label)));
  }
  if (f.type === 'tab') {
    return h('select', { ...base, onchange: e => save(e.target.value, false) },
      allTabs().filter(t => t.kind !== 'calendar').map(t => h('option', { value: t.id, selected: t.id === (value || 'home') }, t.name)));
  }
  if (f.type === 'area') {
    const t = h('textarea', { ...base, rows: 3, value: value ?? '', oninput: e => { save(e.target.value, true); grow(e.target); } });
    requestAnimationFrame(() => grow(t));
    return t;
  }
  if (f.type === 'date') {
    // Half-typed dates (such as year 0002) are not saved.
    return h('input', { ...base, type: 'date', value: value ?? '', min: '2000-01-01', max: '2099-12-31', oninput: e => {
      const v = e.target.value;
      if (!e.target.validity.badInput && (v === '' || (isDate(v) && v >= '2000'))) save(v, true);
    } });
  }
  if (f.type === 'month') {
    return h('input', { ...base, type: 'text', inputmode: 'numeric', placeholder: 'YYYY-MM', maxlength: 7, value: value ?? '', oninput: e => {
      const v = e.target.value.trim();
      if (v === '' || isMonth(v)) save(v, true);
    } });
  }
  if (f.type === 'number') {
    return h('input', { ...base, type: 'number', min: 0, step: 1, inputmode: 'numeric', value: value ?? '', oninput: e => {
      if (!e.target.validity.badInput) save(e.target.value === '' ? '' : Math.max(0, Math.round(Number(e.target.value))), true);
    } });
  }
  if (f.type === 'link') {
    const open = h('a', { class: 'btn btn-plain', target: '_blank', rel: 'noopener noreferrer' }, 'Open');
    const warn = h('span', { class: 'small', role: 'status' });
    const check = v => {
      const ok = safeLink(v);
      open.hidden = !ok; if (ok) open.href = ok; else open.removeAttribute('href');
      warn.textContent = v && !ok ? 'Use the full address, starting with https://' : '';
    };
    check(value || '');
    return h('div', { class: 'link-field' }, h('div', { class: 'link-row' },
      h('input', { ...base, type: 'text', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false', value: value ?? '', oninput: e => { save(e.target.value.trim(), true); check(e.target.value.trim()); } }), open), warn);
  }
  return h('input', { ...base, type: 'text', autocomplete: 'off', value: value ?? '', oninput: e => save(e.target.value, true) });
}
function grow(t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; }

function field(file, item, f) {
  if (f.type === 'list') return listField(file, item, f);
  const id = `f-${f.key}`;
  const hint = f.hint && h('p', { class: 'small', id: `${id}-hint` }, f.hint);
  const c = control(f, item[f.key], (v, quiet) => store.update(file, item.id, { [f.key]: v }, { quiet }), id, `${item.id}-${f.key}`);
  if (hint) (c.matches('input,select,textarea') ? c : c.querySelector('input')).setAttribute('aria-describedby', `${id}-hint`);
  return h('div', { class: f.wide ? 'field wide' : 'field' }, h('label', { for: id }, f.label), c, hint);
}

/* ---- A list of small entries inside an item ---- */
function listField(file, item, f) {
  const now = () => store.find(file, item.id)?.[f.key] || [];
  const set = (list, quiet) => store.update(file, item.id, { [f.key]: list }, { quiet });
  const mine = now().filter(x => !f.group || x.group === f.group);
  const slot = f.group || f.key;
  const add = () => {
    const entry = { id: crypto.randomUUID(), ...(f.group ? { group: f.group } : {}), ...Object.fromEntries(f.columns.map(c => [c.key, ''])), ...(f.done ? { done: false } : {}) };
    set([...now(), entry]);
    document.querySelector(`[data-keep="${entry.id}-${f.columns[0].key}"]`)?.focus();
  };
  return h('div', { class: 'wide list-field' }, f.label && h('h3', {}, f.label),
    mine.length ? h('ul', {}, mine.map((x, n) => h('li', { class: x.done ? 'entry done' : 'entry' },
      f.done && h('input', { type: 'checkbox', checked: !!x.done, 'data-keep': `${x.id}-done`, 'aria-label': `Complete: ${x.text || f.noun}`,
        onchange: e => set(now().map(y => (y.id === x.id ? { ...y, done: e.target.checked } : y))) }),
      h('div', { class: 'entry-cols' }, f.columns.map(c => h('div', {},
        h('label', { class: 'sr', for: `l-${x.id}-${c.key}` }, `${c.label}, ${f.noun} ${n + 1}`),
        control(c, x[c.key], (v, quiet) => set(now().map(y => (y.id === x.id ? { ...y, [c.key]: v } : y)), quiet), `l-${x.id}-${c.key}`, `${x.id}-${c.key}`)))),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${f.noun} ${n + 1}`, onclick: () => {
        const at = now().findIndex(y => y.id === x.id), gone = now()[at];
        set(now().filter(y => y.id !== x.id));
        toast('Removed.', { label: 'Undo', run: () => { const l = [...now()]; l.splice(at, 0, gone); set(l); } });
      } }, icon('close'))))) : h('p', { class: 'small' }, 'None yet.'),
    button(`Add ${f.noun}`, add, { name: 'plus', 'data-keep': `add-${slot}` }));
}

/* ---- The page for one item ---- */
export function priorities() { return store.all().filter(({ item }) => item.priority && !item.done); }
export function togglePriority(file, item) {
  if (!item.priority && priorities().length >= 3) { toast('You already have 3 top priorities. Remove one first.'); return; }
  store.update(file, item.id, { priority: !item.priority });
}

export function itemPage(tab, file, item, { extra = [] } = {}) {
  const schema = SCHEMA[item.type] || SCHEMA.task;
  const missing = needs(item);
  return [
    h('a', { class: 'back', href: linkTo(tab) }, icon('collapse'), `Back to ${tab.name}`),
    panel(titleOf(item), null),
    h('div', { class: 'row' },
      button(item.done ? 'Completed' : 'Mark complete', () => store.update(file, item.id, { done: !item.done }), { name: 'check', 'aria-pressed': String(!!item.done), 'data-keep': 'done' }),
      button(item.priority ? 'Top priority' : 'Make top priority', () => togglePriority(file, item), { name: 'star', 'aria-pressed': String(!!item.priority), 'data-keep': 'priority' }),
      button('Delete', () => { removeWithUndo(file, item); location.hash = linkTo(tab); }, { name: 'trash' })),
    missing.length > 0 && h('div', { class: 'notice' }, icon('alert'), h('ul', { class: 'grow' }, missing.map(n => h('li', {}, h('strong', {}, `${n.tag}: `), n.text)))),
    ...extra,
    ...schema.sections.map(sec => h('section', { class: 'card' }, h('h2', {}, sec.title), h('div', { class: 'fields' }, sec.fields.map(f => field(file, item, f))))),
  ].filter(Boolean);
}

/* ---- One line for an item, used on many tabs ---- */
export function itemRow(file, item, { tags = [], meta = [], after } = {}) {
  const tab = tabFor(file, item);
  return h('li', { class: item.done ? 'task done' : 'task' },
    h('input', { type: 'checkbox', checked: !!item.done, 'aria-label': `Complete: ${titleOf(item)}`, 'data-keep': `c-${item.id}`,
      onchange: e => store.update(file, item.id, { done: e.target.checked }) }),
    h('div', { class: 'grow' },
      h('a', { class: 'title', href: linkTo(tab, item), 'data-keep': `a-${item.id}` }, titleOf(item)),
      meta.filter(Boolean).map(m => h('p', { class: 'small' }, m)),
      h('div', { class: 'tags' }, tags, needTags(item))),
    after,
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete: ${titleOf(item)}`, onclick: () => removeWithUndo(file, item) }, icon('trash')));
}
export function dueText(item) {
  if (isDate(item.due)) return `Due ${formatDate(item.due)}${item.dueTime ? ', ' + item.dueTime : ''}`;
  return item.approx ? `Expected ${monthName(item.approx)}` : '';
}
export const byDue = (a, b) => (a.due || a.approx || '9999').localeCompare(b.due || b.approx || '9999') || titleOf(a).localeCompare(titleOf(b));

// A single box that creates an item and opens its page.
export function addBox({ label, placeholder, make }) {
  const id = `qa-add-${label.replace(/\W+/g, '-').toLowerCase()}`;
  const input = h('input', { id, 'data-keep': id, autocomplete: 'off', maxlength: 500, required: true, placeholder });
  return h('form', { class: 'quick', onsubmit: e => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title) return;
    input.value = '';
    make(title);
  } }, h('div', { class: 'grow' }, h('label', { for: id }, label), input), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'));
}

// Simple tasks that belong to a tab. Every tab has this list.
export function taskCard(tab, title = 'Tasks') {
  const tasks = store.items('tasks').filter(t => (t.tab || 'home') === tab.id).sort((a, b) => !!a.done - !!b.done || byDue(a, b));
  return card(title,
    tasks.length > 0 && h('ul', { class: 'tasks' }, tasks.map(t => itemRow('tasks', t, { meta: [dueText(t), t.nextStep && `Next: ${t.nextStep}`], tags: !t.done && isDate(t.due) ? [dayTag(t.due)] : [] }))),
    addBox({ label: 'New task', make: text => store.add('tasks', { type: 'task', tab: tab.id, title: text, due: '', done: false }) }));
}
