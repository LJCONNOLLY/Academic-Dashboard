// Edit fields that save by themselves, and the page for a single item.
import { store } from './store.js';
import { h, icon, button, card, panel, toast, safeLink } from './ui.js';
import { allTabs, tabFor, NO_TASKS } from './tabs.js';
import { change, takeBack } from './wins.js';
import { formatDate, isDate, daysLabel, daysBetween, todayISO } from './dates.js';
import { SCHEMA, titleOf, needs, isMonth, monthName, stepsOf, progressOf } from './model.js';
import { STARTERS } from './starters.js';

export const linkTo = (tab, item) => `#${tab?.id || 'home'}${item ? '--' + item.id : ''}`;

export function removeWithUndo(file, item) {
  store.remove(file, item.id);
  // A deleted writing session takes its win with it.
  const back = item.type === 'session' && takeBack(item, 'session');
  toast('Moved to Trash.', { label: 'Undo', run: () => { store.restore(file, item.id); back?.(); } });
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
function control(f, value, save, id, keep, onEnter) {
  const base = { id, 'data-keep': keep, onkeydown: onEnter && (e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); onEnter(); } }) };
  if (f.type === 'readingList') {
    const lists = store.all().filter(x => x.item.type === 'readingList').map(x => x.item).sort((a, b) => (a.order || 0) - (b.order || 0));
    return h('select', { ...base, onchange: e => save(e.target.value, false) }, [['', 'Not chosen'], ...lists.map(l => [l.id, titleOf(l)])].map(([v, label]) => h('option', { value: v, selected: v === (value ?? '') }, label)));
  }
  if (f.type === 'select') {
    return h('select', { ...base, onchange: e => save(e.target.value, false) },
      f.options.map(o => (Array.isArray(o) ? o : [o, o])).map(([v, label]) => h('option', { value: v, selected: v === (value ?? '') }, label)));
  }
  if (f.type === 'tab') {
    return h('select', { ...base, onchange: e => save(e.target.value, false) },
      allTabs().filter(t => !NO_TASKS.has(t.kind)).map(t => h('option', { value: t.id, selected: t.id === (value || 'home') }, t.name)));
  }
  if (f.type === 'area') {
    const t = h('textarea', { ...base, rows: f.rows || 3, value: value ?? '', oninput: e => { save(e.target.value, true); grow(e.target); } });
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
  const input = h('input', { ...base, type: 'text', autocomplete: 'off', list: f.suggest && `s-${f.suggest}`, value: value ?? '', oninput: e => save(e.target.value, true) });
  if (!f.suggest) return input;
  const used = [...new Set(store.all().map(x => x.item[f.suggest]).filter(Boolean))].sort();
  return h('div', {}, input, h('datalist', { id: `s-${f.suggest}` }, used.map(value => h('option', { value }))));
}
function grow(t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; }

// Marking a reading "Read" and completing it are the same thing.
const patchFor = (item, key, v) => (item.type === 'reading' && key === 'status' ? { status: v, done: v === 'Read' } : { [key]: v });
export function setDone(file, item, done) {
  change(file, item, item.type === 'reading' ? { done, status: done ? 'Read' : '' } : { done });
}

export function field(file, item, f) {
  if (f.type === 'list') return listField(file, item, f);
  const id = `f-${f.key}`;
  const hint = f.hint && h('p', { class: 'small', id: `${id}-hint` }, f.hint);
  const c = control(f, item[f.key], (v, quiet) => (quiet ? store.update(file, item.id, patchFor(item, f.key, v), { quiet }) : change(file, item, patchFor(item, f.key, v))), id, `${item.id}-${f.key}`);
  if (hint) (c.matches('input,select,textarea') ? c : c.querySelector('input')).setAttribute('aria-describedby', `${id}-hint`);
  return h('div', { class: f.wide ? 'field wide' : 'field' }, h('label', { for: id }, f.label), c, hint);
}

/* ---- A list of small entries inside an item ---- */
export function listField(file, item, f) {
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
    mine.length ? h('ul', { class: f.className || null }, mine.map((x, n) => h('li', { class: x.done ? 'entry done' : 'entry' },
      f.done && h('input', { type: 'checkbox', checked: !!x.done, 'data-keep': `${x.id}-done`, 'aria-label': `Complete: ${x.text || f.noun}`,
        onchange: e => change(file, item, { [f.key]: now().map(y => (y.id === x.id ? { ...y, done: e.target.checked } : y)) }) }),
      h('div', { class: 'entry-cols' }, f.columns.map(c => h('div', {},
        h('label', { class: 'sr', for: `l-${x.id}-${c.key}` }, `${c.label}, ${f.noun} ${n + 1}`),
        control(c, x[c.key], (v, quiet) => set(now().map(y => (y.id === x.id ? { ...y, [c.key]: v } : y)), quiet), `l-${x.id}-${c.key}`, `${x.id}-${c.key}`, f.enter && c.key === 'text' ? add : null)))),
      f.move && n === 0 && mine.length > 1 && h('span', { class: 'icon-btn spacer', 'aria-hidden': 'true' }),
      f.move && n > 0 && h('button', { type: 'button', class: 'icon-btn up', 'aria-label': `Move ${f.noun} ${n + 1} up`, 'data-keep': `${x.id}-up`, onclick: () => {
        const l = [...now()], a = l.findIndex(y => y.id === x.id), b = l.findIndex(y => y.id === mine[n - 1].id);
        [l[a], l[b]] = [l[b], l[a]]; set(l);
      } }, icon('collapse')),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${f.noun} ${n + 1}`, onclick: () => {
        const at = now().findIndex(y => y.id === x.id), gone = now()[at];
        set(now().filter(y => y.id !== x.id));
        toast('Removed.', { label: 'Undo', run: () => { const l = [...now()]; l.splice(at, 0, gone); set(l); } });
      } }, icon('close'))))) : h('p', { class: 'small' }, 'None yet.'),
    button(`Add ${f.noun}`, add, { name: 'plus', 'data-keep': `add-${slot}` }));
}

/* ---- Progress: a bar, and the list of everything left to do ---- */
const lastPct = new Map();
export function bar(item, { small = false } = {}) {
  const p = progressOf(item);
  if (!p) return null;
  const fill = h('span', { class: 'fill' });
  // Starts where the bar was before, so checking a step visibly moves it.
  fill.style.width = `${lastPct.get(item.id) ?? p.pct}%`;
  requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${p.pct}%`; }));
  lastPct.set(item.id, p.pct);
  const words = `${p.done} of ${p.total} done, ${p.pct}%`;
  return h('div', { class: small ? 'progress small' : 'progress' }, h('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': p.pct, 'aria-label': `Progress: ${words}` }, fill), h('span', {}, words));
}
const STEPS = { key: 'steps', type: 'list', noun: 'step', done: true, enter: true, move: true, className: 'timeline', columns: [{ key: 'text', label: 'What needs to get done', type: 'area', rows: 1 }, { key: 'due', label: 'Date, optional', type: 'date' }] };
export function stepsCard(file, item, title = 'Steps to finish') {
  const p = progressOf(item), next = stepsOf(item).find(s => !s.done), starter = STARTERS[item.type];
  return card(title,
    p ? bar(item) : h('p', { class: 'small' }, 'List everything that needs to get done. Check each one off and the bar moves.'),
    next && p.done > 0 && h('p', { class: 'small' }, h('strong', {}, 'Up next: '), next.text || 'Untitled step'),
    p && p.done === p.total && !item.done && h('div', { class: 'notice calm' }, icon('check'), h('p', { class: 'grow' }, 'Every step is done.'), button('Mark complete', () => setDone(file, item, true))),
    listField(file, item, STEPS),
    !(item.steps || []).length && starter && button('Fill in a starter list', () => {
      store.update(file, item.id, { steps: starter.map(text => ({ id: crypto.randomUUID(), text, due: '', done: false })) });
      toast('Starter steps added. Change them however you like.');
    }));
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
      !schema.plain && button(item.done ? 'Completed' : 'Mark complete', () => setDone(file, item, !item.done), { name: 'check', 'aria-pressed': String(!!item.done), 'data-keep': 'done' }),
      !schema.plain && button(item.priority ? 'Top priority' : 'Make top priority', () => togglePriority(file, item), { name: 'star', 'aria-pressed': String(!!item.priority), 'data-keep': 'priority' }),
      button('Delete', () => { removeWithUndo(file, item); location.hash = linkTo(tab); }, { name: 'trash' })),
    missing.length > 0 && h('div', { class: 'notice' }, icon('alert'), h('ul', { class: 'grow' }, missing.map(n => h('li', {}, h('strong', {}, `${n.tag}: `), n.text)))),
    !schema.noSteps && stepsCard(file, item, schema.stepsTitle),
    ...extra,
    ...schema.sections.map(sec => h('section', { class: 'card' }, h('h2', {}, sec.title), h('div', { class: 'fields' }, sec.fields.map(f => field(file, item, f))))),
  ].filter(Boolean);
}

/* ---- One line for an item, used on many tabs ---- */
export function itemRow(file, item, { tags = [], meta = [], after } = {}) {
  const tab = tabFor(file, item);
  return h('li', { class: item.done ? 'task done' : 'task' },
    h('input', { type: 'checkbox', checked: !!item.done, 'aria-label': `Complete: ${titleOf(item)}`, 'data-keep': `c-${item.id}`,
      onchange: e => setDone(file, item, e.target.checked) }),
    h('div', { class: 'grow' },
      h('a', { class: 'title', href: linkTo(tab, item), 'data-keep': `a-${item.id}` }, titleOf(item)),
      meta.filter(Boolean).map(m => h('p', { class: 'small' }, m)),
      bar(item, { small: true }),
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
export function taskCard(tab, title = 'Tasks', want = () => true) {
  const tasks = store.items('tasks').filter(t => (!t.type || t.type === 'task') && (t.tab || 'home') === tab.id && want(t)).sort((a, b) => !!a.done - !!b.done || byDue(a, b));
  const ideas = store.items('ideas').filter(i => i.type === 'idea' && !i.done && i.forTab === tab.id);
  return card(title,
    tasks.length > 0 && h('ul', { class: 'tasks' }, tasks.map(t => itemRow('tasks', t, { meta: [dueText(t), t.nextStep && `Next: ${t.nextStep}`], tags: !t.done && isDate(t.due) ? [dayTag(t.due)] : [] }))),
    addBox({ label: 'New task', make: text => store.add('tasks', { type: 'task', tab: tab.id, title: text, due: '', done: false }) }),
    ideas.length > 0 && h('div', { class: 'import' }, h('h3', {}, 'Ideas for this tab'), h('ul', { class: 'dots' }, ideas.map(i => h('li', {}, h('a', { class: 'title', href: linkTo(tabFor('ideas', i), i) }, titleOf(i)))))));
}

/* ---- Pieces shared by the course, dissertation, and exam tabs ---- */
// Buttons that switch between the parts of a busy tab.
const chosen = {};
export function parts(tab, list) {
  const now = list.find(([id]) => id === chosen[tab.id]) || list[0];
  return [
    h('div', { class: 'row', role: 'group', 'aria-label': `Parts of ${tab.name}` }, list.map(([id, label]) =>
      button(label, () => { chosen[tab.id] = id; store.emit('change', { source: 'action' }); }, { 'aria-pressed': String(now[0] === id), 'data-keep': `part-${id}` }))),
    ...now[2](),
  ].flat().filter(Boolean);
}
// A titled list of one kind of item, with a box for adding more.
export function listCard(tab, title, items, { type, label, empty = 'None yet.', row, make = {}, intro, openNew = true }) {
  return card(title, intro && h('p', { class: 'small' }, intro),
    items.length ? h('ul', { class: 'tasks' }, items.map(i => itemRow(tab.file, i, row ? row(i) : {}))) : h('p', { class: 'empty' }, empty),
    label && addBox({ label, make: title => {
      const made = store.add(tab.file, { type, title, done: false, ...make });
      if (openNew) location.hash = linkTo(tab, made); else toast('Added.');
    } }));
}
// Some things exist once, such as the course details. They keep a fixed id.
export const single = (tab, id) => store.items(tab.file).find(i => i.id === id);
export function setUp(tab, title, item, text = 'Nothing here yet.') {
  return card(title, h('p', { class: 'empty' }, text), button('Set up', () => {
    // If it is in Trash, bring it back rather than starting over.
    if (store.find(tab.file, item.id)) store.restore(tab.file, item.id); else store.add(tab.file, { done: false, ...item });
  }, { kind: 'main' }));
}
export const fieldsCard = (file, item, title, fields, ...more) => card(title,
  needs(item).length > 0 && h('div', { class: 'tags' }, needs(item).map(n => tag(`${n.tag}: ${n.text}`, { kind: 'need', name: 'alert' }))),
  h('div', { class: 'fields' }, fields.map(f => field(file, item, f))), ...more);
// A checklist to use again: checking works as usual, and one button clears it.
export function reusable(tab, item, again) {
  const p = progressOf(item);
  return card(titleOf(item), bar(item), listField(tab.file, item, { ...STEPS, columns: STEPS.columns.slice(0, 1) }),
    p?.done > 0 && button(again, () => {
      const before = item.steps;
      store.update(tab.file, item.id, { steps: before.map(s => ({ ...s, done: false })), done: false });
      toast('Every step is unchecked.', { label: 'Undo', run: () => store.update(tab.file, item.id, { steps: before }) });
    }));
}
