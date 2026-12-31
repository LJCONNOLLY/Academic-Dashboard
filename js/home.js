import { store } from './store.js';
import { h, s, icon, button, card, toast } from './ui.js';
import { scene } from './scene.js';
import { todayISO, hourNow, formatLong, formatDate, daysBetween, addDays } from './dates.js';
import { visibleTabs, tabFor as tabOf } from './tabs.js';
import { allDates, upcoming, overdue, crunches, possibleCrunches, allNeeds, stepsOf, titleOf, monthName, tabOfKind } from './model.js';
import { linkTo, tag, dayTag, priorities, togglePriority, taskCard, dueText } from './fields.js';
import { calendarEvents, siteDates, feedNotices } from './calendar.js';
import { folder } from './folders.js';

const NOT_WORK = new Set(['home', 'calendar']);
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
  const due = h('input', { id: 'qa-due', type: 'date', value: picked || '', 'data-keep': 'qa-due' });
  const where = h('select', { id: 'qa-tab', 'data-keep': 'qa-tab' }, visibleTabs().filter(t => t.kind !== 'calendar').map(t => h('option', { value: t.id }, t.name)));
  return h('form', {
    class: 'quick', 'aria-label': 'Quick add', onsubmit: e => {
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
  h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'));
}

/* ---- This week: pick a day, see what is on it, add to it ---- */
let picked = null, weekShift = 0;
const redraw = () => store.emit('change', { source: 'action' });
function weekCard(today) {
  const first = addDays(today, weekShift * 7 - new Date(`${today}T12:00:00Z`).getUTCDay()), days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const all = [...calendarEvents(), ...siteDates()], on = d => all.filter(e => e.from <= d && e.to >= d).sort((a, b) => a.sort.localeCompare(b.sort));
  const shown = days.includes(picked) ? picked : days.includes(today) ? today : null, items = shown ? on(shown) : [];
  const choose = d => { picked = d; const box = document.getElementById('qa-due'); if (box) box.value = d; redraw(); };
  const move = n => { weekShift += n; picked = null; const box = document.getElementById('qa-due'); if (box) box.value = ''; redraw(); };
  return h('section', { class: 'card week-card' },
    h('div', { class: 'widget-head' }, h('h2', {}, weekShift === 0 ? 'This week' : `Week of ${formatDate(first, { month: 'long', day: 'numeric' })}`),
      weekShift !== 0 && button('Back to today', () => move(-weekShift), { 'data-keep': 'week-now' })),
    h('div', { class: 'strip' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Week before', 'data-keep': 'week-back', onclick: () => move(-1) }, icon('collapse')),
      days.map(d => { const list = on(d), n = list.length; return h('button', { type: 'button', class: d === today ? 'strip-day is-today' : 'strip-day', 'aria-pressed': String(d === shown), 'data-keep': `strip-${d}`,
        'aria-label': `${formatDate(d, { weekday: 'short', day: 'numeric' }).replace(/^(\d+) (\w+)$/, '$2 $1')}, ${formatDate(d, { month: 'long' })}, ${n ? `${n} ${n === 1 ? 'item' : 'items'}` : 'nothing scheduled'}${d === today ? ', today' : ''}`, onclick: () => choose(d) },
        h('span', {}, formatDate(d, { weekday: 'short' })), ' ', h('strong', {}, String(Number(d.slice(8)))),
        h('span', { class: 'pips', 'aria-hidden': 'true' }, list.slice(0, 4).map(e => h('i', { class: `pip pip-${e.look}` })))); }),
      h('button', { type: 'button', class: 'icon-btn flip', 'aria-label': 'Week after', 'data-keep': 'week-next', onclick: () => move(1) }, icon('collapse'))),
    feedNotices().map(x => h('p', { class: 'notice small' }, icon('alert'), h('span', { class: 'grow' }, x))),
    h('div', { class: 'day-box' }, !shown ? h('p', {}, 'Choose a day.')
      : [h('h3', {}, shown === today ? 'Today' : formatDate(shown, { weekday: 'long', month: 'long', day: 'numeric' })),
        items.length ? h('ul', { class: 'dots' }, items.map(e => h('li', {}, e.href ? h('a', { class: 'title', href: e.href }, e.title) : h('strong', {}, e.title),
          h('p', { class: 'small' }, (e.look === 'event' ? [e.time ? `${e.time} to ${e.until}` : 'All day', e.where] : [e.what, e.time, e.where]).filter(Boolean).join(', ')))))
          : h('p', {}, shown === today ? 'Nothing scheduled today.' : 'Nothing scheduled on this day.')]),
    quickAdd());
}

/* ---- Small number tiles ---- */
function tiles(dates, missing, today) {
  const soon = dates.filter(d => d.committed && daysBetween(today, d.date) <= 14).length;
  const steps = store.all().filter(({ item }) => !item.done).flatMap(({ item }) => stepsOf(item)), done = steps.filter(x => x.done).length;
  const part = steps.length ? done / steps.length : 0, R = 30, round = 2 * Math.PI * R;
  const ring = (stroke, extra) => s('circle', { cx: 38, cy: 38, r: R, fill: 'none', stroke, 'stroke-width': 11, ...extra });
  return h('div', { class: 'tiles' },
    h('section', { class: 'card tile tile-brick' }, h('strong', { class: 'big' }, String(soon)), h('p', {}, soon === 1 ? 'date in the next 14 days' : 'dates in the next 14 days')),
    h('section', { class: 'card tile' }, s('svg', { viewBox: '0 0 76 76', class: 'ring', 'aria-hidden': 'true', focusable: 'false' }, ring('#EFCFC1'), part > 0 && ring('#567A5F', { 'stroke-dasharray': `${part * round} ${round}`, 'stroke-linecap': 'round', transform: 'rotate(-90 38 38)' })),
      h('p', {}, steps.length ? [h('strong', {}, `${done} of ${steps.length}`), ' steps done'] : 'No steps yet')),
    h('section', { class: 'card tile tile-sage' }, h('strong', { class: 'big' }, String(missing.length)), h('p', {}, missing.length === 1 ? 'detail still missing' : 'details still missing')));
}

function crunchCard(today) {
  const dates = allDates();
  const sure = crunches(dates, today), maybe = possibleCrunches(dates, store.all(), today);
  const link = (d, item = d.item) => h('li', {}, h('a', { class: 'title', href: linkTo(d.tab || tabOfKind('articles'), item) }, titleOf(item)), d.date ? `, ${formatDate(d.date)}` : '');
  return card('Crunch check',
    sure.map(g => h('div', { class: 'notice top' }, icon('alert'), h('div', { class: 'grow' },
      h('p', {}, h('strong', {}, `${g.length} committed deadlines close together, ${formatDate(g[0].date, { month: 'long', day: 'numeric' })} to ${formatDate(g.at(-1).date, { month: 'long', day: 'numeric' })}`)),
      h('ul', { class: 'dots' }, g.map(d => link(d)))))),
    maybe.map(([month, m]) => h('details', { class: 'notice fold', open: openMonths.has(month), ontoggle: e => openMonths[e.target.open ? 'add' : 'delete'](month) },
      h('summary', {}, h('strong', {}, `${monthName(month)} may get crowded`), h('span', { class: 'small' }, `${m.dated.length} with a date, ${m.undated.length} still waiting for one`)),
      h('ul', { class: 'dots' }, m.dated.map(d => link(d)), m.undated.map(i => h('li', {}, titleOf(i), ', needs date'))))),
    !sure.length && !maybe.length && h('p', { class: 'empty' }, 'No crunch ahead.'),
    h('p', { class: 'small' }, 'Looks for 3 or more committed deadlines within 14 days.'));
}

export function home(tab) {
  const hour = hourNow(), today = todayISO();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const late = overdue(today), next = upcoming(today).slice(0, 5), missing = allNeeds();
  const dates = upcoming(today);
  return [
    h('header', { class: 'panel hero' }, scene(next.map(d => ({ days: daysBetween(today, d.date), top: String(Number(d.date.slice(8))), label: formatDate(d.date, { month: 'short' }), urgent: d.committed && daysBetween(today, d.date) <= 7, optional: !d.committed }))),
      h('div', {}, h('h1', { tabindex: '-1' }, hello), h('p', {}, `Today is ${formatLong(today)}.`)),
      h('span', { class: 'date-tile', 'aria-hidden': 'true' }, formatDate(today, { month: 'short' }), h('span', { class: 'numeral' }, String(Number(today.slice(8))))),
      next.length > 0 && h('p', { class: 'horizon-note', 'aria-hidden': 'true' }, 'Your next dates, nearest in front')),
    h('div', { class: 'home-grid' },
      h('div', { class: 'home-main' },
        weekCard(today),
        late.length > 0 && card(`Overdue (${late.length})`, h('ul', { class: 'date-list' }, late.map(dateRow))),
        card('Next 5 deadlines', next.length ? h('ul', { class: 'date-list' }, next.map(dateRow)) : h('p', { class: 'empty' }, 'No dates coming up.'))),
      h('div', { class: 'home-side' },
        tiles(dates, missing, today),
        card('Top 3 priorities', h('ol', { class: 'slots' }, [0, 1, 2].map(i => { const x = priorities()[i]; return h('li', { class: x ? 'slot' : 'slot slot-empty' }, h('span', { class: 'slot-number', 'aria-hidden': 'true' }, String(i + 1)),
          x ? [h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tabOf(x.file, x.item), x.item) }, titleOf(x.item)), (x.item.nextStep || dueText(x.item)) && h('p', { class: 'small' }, x.item.nextStep ? `Next: ${x.item.nextStep}` : dueText(x.item))),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove from priorities: ${titleOf(x.item)}`, onclick: () => togglePriority(x.file, x.item) }, icon('close'))]
            : h('p', { class: 'grow' }, i === priorities().length ? 'Open any item and choose "Make top priority."' : 'Open spot')); }))),
        crunchCard(today),
        taskCard(tab, 'General tasks'),
        missing.length > 0 && h('section', { class: 'card fill-card' }, h('h2', { id: 'missing' }, `Missing details (${missing.length})`),
          h('div', { class: 'scroll', role: 'region', 'aria-labelledby': 'missing', tabindex: 0, 'data-keep': 'missing' }, h('ul', { class: 'tasks' }, missing.map(n => h('li', { class: 'task' }, h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(n.tab, n.item) }, titleOf(n.item)), h('p', { class: 'small' }, n.text)), tag(n.tag, { kind: 'need', name: 'alert' })))))))),
    h('section', { class: 'card folders-wrap', 'aria-labelledby': 'work' }, h('h2', { id: 'work' }, 'Work areas'),
      h('ul', { class: 'folders' }, visibleTabs().filter(t => !NOT_WORK.has(t.kind)).map((t, i) => {
        const first = dates.find(d => d.tab?.id === t.id);
        return folder(t, i, first ? `Next: ${formatDate(first.date, { month: 'short', day: 'numeric' })}` : 'No dates yet');
      }))),
  ].filter(Boolean);
}
const openMonths = new Set();
