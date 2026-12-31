import { store } from './store.js';
import { h, icon, card, panel, toast } from './ui.js';
import { todayISO, hourNow, formatLong, formatDate } from './dates.js';
import { visibleTabs, tabFor as tabOf } from './tabs.js';
import { allDates, upcoming, overdue, todays, crunches, possibleCrunches, allNeeds, titleOf, monthName, tabOfKind } from './model.js';
import { linkTo, tag, dayTag, priorities, togglePriority, taskCard, dueText } from './fields.js';
import { calendarEvents, feedNotices } from './calendar.js';
import { folder } from './folders.js';

const NOT_WORK = new Set(['home', 'calendar', 'ideas']);
const span = d => (d.end && d.end !== d.date ? `${formatDate(d.date)} to ${formatDate(d.end)}` : formatDate(d.date));

function dateRow(d) {
  return h('li', { class: d.committed ? 'date-row' : 'date-row optional' },
    h('span', { class: 'numeral', 'aria-hidden': 'true' }, String(Number(d.date.slice(8)))),
    h('div', { class: 'grow' },
      h('a', { class: 'title', href: linkTo(d.tab, d.item), 'data-keep': `d-${d.what}-${d.item.id}` }, titleOf(d.item)),
      h('p', {}, `${d.what === 'Due' ? '' : d.what + ': '}${span(d)}${d.item.dueTime ? ', ' + d.item.dueTime : ''}`),
      h('div', { class: 'tags' }, dayTag(d.date, d), d.tab && tag(d.tab.name), !d.committed && tag('Optional', { kind: 'optional' }))));
}

function quickAdd() {
  const title = h('input', { id: 'qa-title', required: true, autocomplete: 'off', 'data-keep': 'qa-title', maxlength: 500 });
  const due = h('input', { id: 'qa-due', type: 'date', 'data-keep': 'qa-due' });
  const where = h('select', { id: 'qa-tab', 'data-keep': 'qa-tab' }, visibleTabs().filter(t => t.kind !== 'calendar').map(t => h('option', { value: t.id }, t.name)));
  return card('Quick add', h('form', {
    class: 'quick', onsubmit: e => {
      e.preventDefault();
      const text = title.value.trim(), date = due.value, tab = where.value;
      if (!text) return;
      title.value = ''; due.value = '';
      store.add('tasks', { type: 'task', tab, title: text, due: date, done: false });
      toast('Task added.');
    },
  },
  h('div', { class: 'grow' }, h('label', { for: 'qa-title' }, 'New task'), title),
  h('div', {}, h('label', { for: 'qa-tab' }, 'Tab'), where),
  h('div', {}, h('label', { for: 'qa-due' }, 'Due date (optional)'), due),
  h('button', { class: 'btn btn-main', type: 'submit' }, 'Add')));
}

function crunchCard(today) {
  const dates = allDates();
  const sure = crunches(dates, today), maybe = possibleCrunches(dates, store.all(), today);
  const link = (d, item = d.item) => h('li', {}, h('a', { class: 'title', href: linkTo(d.tab || tabOfKind('articles'), item) }, titleOf(item)), d.date ? `, ${formatDate(d.date)}` : '');
  return card('Crunch check',
    sure.map(g => h('div', { class: 'notice top' }, icon('alert'), h('div', { class: 'grow' },
      h('p', {}, h('strong', {}, `${g.length} committed deadlines close together, ${formatDate(g[0].date, { month: 'long', day: 'numeric' })} to ${formatDate(g.at(-1).date, { month: 'long', day: 'numeric' })}`)),
      h('ul', { class: 'dots' }, g.map(d => link(d)))))),
    maybe.map(([month, m]) => h('div', { class: 'notice top' }, icon('alert'), h('div', { class: 'grow' },
      h('p', {}, h('strong', {}, `${monthName(month)} may get crowded`)),
      h('p', { class: 'small' }, `${m.dated.length} with a date, ${m.undated.length} still waiting for an exact date.`),
      h('ul', { class: 'dots' }, m.dated.map(d => link(d)), m.undated.map(i => h('li', {}, titleOf(i), ', needs date')))))),
    !sure.length && !maybe.length && h('p', { class: 'empty' }, 'No crunch ahead.'),
    h('p', { class: 'small' }, 'Warns you when 3 or more committed deadlines fall within the same 14 days. Meetings, reminders, conference dates, and optional calls are not counted.'));
}

export function home(tab) {
  const hour = hourNow(), today = todayISO();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const late = overdue(today), next = upcoming(today).slice(0, 5), now = todays(today), missing = allNeeds();
  const dates = upcoming(today);
  const events = calendarEvents().filter(e => e.from <= today && e.to >= today).sort((a, b) => a.sort.localeCompare(b.sort));
  return [
    panel(hello, `Today is ${formatLong(today)}.`,
      h('span', { class: 'date-tile', 'aria-hidden': 'true' }, h('span', { class: 'numeral' }, String(Number(today.slice(8)))))),
    quickAdd(),
    late.length > 0 && card(`Overdue (${late.length})`, h('ul', { class: 'date-list' }, late.map(dateRow))),
    h('div', { class: 'pair' },
      card('Top 3 priorities', priorities().length ? h('ol', { class: 'dots' }, priorities().slice(0, 3).map(({ file, item }) => h('li', {},
        h('div', { class: 'between' }, h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tabOf(file, item), item) }, titleOf(item)),
          (item.nextStep || dueText(item)) && h('p', { class: 'small' }, item.nextStep ? `Next: ${item.nextStep}` : dueText(item))),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove from priorities: ${titleOf(item)}`, onclick: () => togglePriority(file, item) }, icon('close'))))))
        : h('p', { class: 'empty' }, 'None chosen yet. Open any item and choose "Make top priority."')),
      card('Today', feedNotices().map(t => h('p', { class: 'notice small' }, icon('alert'), h('span', { class: 'grow' }, t))),
        now.length || events.length ? h('ul', { class: 'dots' },
          events.map(e => h('li', {}, h('strong', {}, e.title), h('p', { class: 'small' }, [e.time ? `${e.time} to ${e.until}` : 'All day', e.where].filter(Boolean).join(', ')))),
          now.map(d => h('li', {}, h('a', { class: 'title', href: linkTo(d.tab, d.item) }, titleOf(d.item)),
            h('p', { class: 'small' }, [d.what, d.item.dueTime, d.item.location].filter(Boolean).join(', '))))) : h('p', { class: 'empty' }, 'Nothing scheduled today.'))),
    h('div', { class: 'pair' },
      card('Next 5 deadlines', next.length ? h('ul', { class: 'date-list' }, next.map(dateRow)) : h('p', { class: 'empty' }, 'No dates coming up.')),
      crunchCard(today)),
    h('section', { class: 'folders-wrap', 'aria-labelledby': 'work' }, h('h2', { id: 'work' }, 'Work areas'),
      h('ul', { class: 'folders' }, visibleTabs().filter(t => !NOT_WORK.has(t.kind)).map((t, i) => {
        const first = dates.find(d => d.tab?.id === t.id);
        return folder(t, i, first ? `Next: ${formatDate(first.date, { month: 'short', day: 'numeric' })}` : 'No dates yet');
      }))),
    missing.length > 0 && card(null, h('details', { open: detailsOpen, ontoggle: e => { detailsOpen = e.target.open; } },
      h('summary', {}, h('h2', {}, `Missing details (${missing.length})`)),
      h('ul', { class: 'tasks' }, missing.map(n => h('li', { class: 'task' }, h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(n.tab, n.item) }, titleOf(n.item)), h('p', { class: 'small' }, n.text)), tag(n.tag, { kind: 'need', name: 'alert' })))))),
    taskCard(tab, 'General tasks'),
  ].filter(Boolean);
}
let detailsOpen = false;
