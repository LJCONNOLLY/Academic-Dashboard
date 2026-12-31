// Everything else: what used to crowd Home. It waits here until you want it.
import { store } from './store.js';
import { h, icon, button, card, panel, toast } from './ui.js';
import { todayISO, formatDate } from './dates.js';
import { visibleTabs, allTabs, tabFor as tabOf, NO_TASKS } from './tabs.js';
import { allDates, upcoming, overdue, crunches, possibleCrunches, allNeeds, titleOf, monthName, tabOfKind } from './model.js';
import { linkTo, tag, dayTag, priorities, togglePriority, taskCard, dueText, pickDate } from './fields.js';
import { nextLine } from './plan.js';
import { openDetails } from './steps.js';

const span = d => (d.end && d.end !== d.date ? `${formatDate(d.date)} to ${formatDate(d.end)}` : formatDate(d.date));
const dateRow = late => d => h('li', { class: 'task' }, h('div', { class: 'grow' },
  h('a', { class: 'title', href: linkTo(d.tab, d.item), 'data-keep': `d-${d.what}-${d.item.id}` }, titleOf(d.item)),
  h('p', { class: 'small' }, `${d.what === 'Due' ? '' : d.what + ': '}${span(d)}${d.item.dueTime ? ', ' + d.item.dueTime : ''}`),
  h('div', { class: 'tags' }, dayTag(d.date, d), d.tab && tag(d.tab.name), !d.committed && tag('Optional', { kind: 'optional' }))),
late && d.item.due === d.date && pickDate(d.file, d.item));

function quickAdd() {
  const title = h('input', { id: 'qa-title', required: true, autocomplete: 'off', 'data-keep': 'qa-title', maxlength: 500 });
  const due = h('input', { id: 'qa-due', type: 'date', 'data-keep': 'qa-due' });
  const where = h('select', { id: 'qa-tab', 'data-keep': 'qa-tab' }, visibleTabs().filter(t => !NO_TASKS.has(t.kind)).map(t => h('option', { value: t.id }, t.kind === 'home' ? 'No tab' : t.name)));
  return card('Add a task', h('form', { class: 'quick quick-task', 'aria-label': 'Quick add', onsubmit: e => {
    e.preventDefault();
    const text = title.value.trim(), date = due.value, tab = where.value;
    if (!text) return;
    title.value = ''; due.value = '';
    store.add('tasks', { type: 'task', tab, title: text, due: date, done: false });
    toast('Task added.');
  } },
  h('div', { class: 'grow' }, h('label', { for: 'qa-title' }, 'New task'), title),
  h('div', {}, h('label', { for: 'qa-tab' }, 'Tab'), where),
  h('div', {}, h('label', { for: 'qa-due' }, 'Due date (optional)'), due),
  h('button', { class: 'btn btn-main', type: 'submit' }, 'Add')));
}

const openMonths = new Set();
function crunchCard(today) {
  const dates = allDates(), sure = crunches(dates, today), maybe = possibleCrunches(dates, store.all(), today);
  const link = (d, item = d.item) => h('li', {}, h('a', { class: 'title', href: linkTo(d.tab || tabOfKind('articles'), item) }, titleOf(item)), d.date ? `, ${formatDate(d.date)}` : '');
  return card('Crunch check',
    sure.map(g => h('div', { class: 'notice calm top' }, icon('calendar'), h('div', { class: 'grow' },
      h('p', {}, h('strong', {}, `${g.length} committed deadlines close together, ${formatDate(g[0].date, { month: 'long', day: 'numeric' })} to ${formatDate(g.at(-1).date, { month: 'long', day: 'numeric' })}`)),
      h('ul', { class: 'dots' }, g.map(d => link(d)))))),
    maybe.map(([month, m]) => h('details', { class: 'notice calm fold', open: openMonths.has(month), ontoggle: e => openMonths[e.target.open ? 'add' : 'delete'](month) },
      h('summary', {}, h('strong', {}, `${monthName(month)} may get crowded`), h('span', { class: 'small' }, `${m.dated.length} with a date, ${m.undated.length} still waiting for one`)),
      h('ul', { class: 'dots' }, m.dated.map(d => link(d)), m.undated.map(i => h('li', {}, titleOf(i), ', needs date'))))),
    !sure.length && !maybe.length && h('p', { class: 'empty' }, 'No crunch ahead.'),
    h('p', { class: 'small' }, 'Looks for 3 or more committed deadlines within 14 days.'));
}

export function everything() {
  const today = todayISO(), late = overdue(today), next = upcoming(today).slice(0, 5), missing = allNeeds(), home = allTabs().find(t => t.kind === 'home');
  return [panel('Everything else', 'Loose tasks, dates, and details, for when you want them.'),
    late.length > 0 && card(`Dates that passed (${late.length})`, h('ul', { class: 'tasks' }, late.map(dateRow(true)))),
    quickAdd(),
    store.items('tasks').some(t => (t.tab || 'home') === home.id && (!t.type || t.type === 'task')) && taskCard(home, 'General tasks', undefined, false),
    card('Next 5 dates', next.length ? h('ul', { class: 'tasks' }, next.map(dateRow(false))) : h('p', { class: 'empty' }, 'No dates coming up.')),
    card('Top 3 priorities', h('ol', { class: 'slots' }, [0, 1, 2].map(i => { const x = priorities()[i]; return h('li', { class: x ? 'slot' : 'slot slot-empty' }, h('span', { class: 'slot-number', 'aria-hidden': 'true' }, String(i + 1)),
      x ? [h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tabOf(x.file, x.item), x.item) }, titleOf(x.item)), (nextLine(x.item) || dueText(x.item)) && h('p', { class: 'small' }, nextLine(x.item) || dueText(x.item))),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove from priorities: ${titleOf(x.item)}`, onclick: () => togglePriority(x.file, x.item) }, icon('close'))]
        : h('p', { class: 'grow' }, i === priorities().length ? 'Open any item, then Details, and choose "Make top priority."' : 'Open spot')); }))),
    crunchCard(today),
    missing.length > 0 && card(`Missing details (${missing.length})`, h('ul', { class: 'tasks' }, missing.map(n => h('li', { class: 'task' }, h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(n.tab, n.item), onclick: () => openDetails(n.item.id) }, titleOf(n.item)), h('p', { class: 'small' }, n.text)), tag(n.tag, { kind: 'need' }))))),
  ].filter(Boolean);
}
