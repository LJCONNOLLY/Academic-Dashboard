// The Calendar tab: your calendar events together with every date on the site.
import { store } from './store.js';
import { h, icon, button, card, panel } from './ui.js';
import { addDays, daysBetween, formatDate, formatLong, formatStamp, isDate, todayISO } from './dates.js';
import { allDates, titleOf } from './model.js';
import { allTabs } from './tabs.js';
import { linkTo } from './fields.js';
import { local } from './local.js';

const FILTERS = 'calendarHidden';
const hiddenSet = () => new Set(local.get(FILTERS) || []);

// "2027-03-14T15:30" is already New York time, so it is read as plain text.
export function clock(stamp) {
  const [hour, minute] = stamp.slice(11).split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

/* ---- Everything with a date, in one shape ---- */
export function calendarEvents() {
  return [...store.feeds].flatMap(([key, f]) => (Array.isArray(f.events) ? f.events : []).map(e => ({ ...e, key, calendar: f.name })))
    .filter(e => isDate(String(e.start).slice(0, 10))).map(e => {
    const from = e.start.slice(0, 10);
    let to = String(e.end || e.start).slice(0, 10);
    // An event that ends exactly at midnight belongs to the day before.
    if (!e.allDay && to > from && e.end.slice(11) === '00:00') to = addDays(to, -1);
    return { id: `${e.key}-${e.id}`, from, to: isDate(to) && to >= from ? to : from, title: e.title, time: e.allDay ? '' : clock(e.start), until: e.allDay ? '' : clock(e.end), sort: e.allDay ? '' : e.start.slice(11),
      where: e.location, look: 'event', group: `cal-${e.key}`, label: String(e.calendar) };
  });
}
export function siteDates() {
  return allDates(true).map(d => ({ id: `${d.item.id}-${d.what}-${d.date}`, from: d.date, to: d.end, title: titleOf(d.item), time: d.item.dueTime || '', sort: '~', where: d.item.location,
    look: !d.committed ? 'optional' : d.kind === 'deadline' ? 'deadline' : 'date', what: d.what, group: d.tab?.id || 'home', label: d.tab?.name || 'Home', href: linkTo(d.tab, d.item) }));
}
const onDay = (list, day) => list.filter(e => e.from <= day && e.to >= day)
  .sort((a, b) => (a.look === 'deadline' ? 0 : 1) - (b.look === 'deadline' ? 0 : 1) || (a.sort || '').localeCompare(b.sort || '') || a.title.localeCompare(b.title));

/* ---- Notices about the calendar feed ---- */
const NAMES = { google: 'Google', outlook: 'Outlook' };
export function feedNotices(now = Date.now()) {
  const doc = store.calendar(), sources = Object.entries(doc?.sources || {});
  if (!sources.length) return [];
  const list = sources.filter(([, s]) => !s.ok).map(([n, s]) =>
    `The last ${NAMES[n] || n} calendar update failed. ${s.error} ${s.updatedAt ? `Showing events from ${formatStamp(s.updatedAt)}.` : 'No events have loaded yet.'}`);
  if (doc.checkedAt && now - Date.parse(doc.checkedAt) > 12 * 36e5) list.push(`The calendar has not been checked since ${formatStamp(doc.checkedAt)}. The update job may have stopped.`);
  return list;
}
function feedStatus() {
  const doc = store.calendar(), c = store.connection, set = Object.keys(doc?.sources || {}).length;
  const link = h('a', { href: `https://github.com/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/actions/workflows/calendar.yml`, target: '_blank', rel: 'noopener noreferrer' }, 'Update now on GitHub');
  return h('div', { class: 'feed' },
    feedNotices().map(t => h('p', { class: 'notice' }, icon('alert'), h('span', { class: 'grow' }, t))),
    h('p', { class: 'small' }, !set ? 'Your Google Calendar is not connected yet. Dates from the dashboard still show here.' : [doc.updatedAt ? `Calendar updated ${formatStamp(doc.updatedAt)}. ` : '', link]));
}

/* ---- Drawing ---- */
const ICONS = { event: 'calendar', deadline: 'flag', date: 'people', optional: 'question' };
function chip(e, full) {
  const inside = [icon(ICONS[e.look]), h('span', { class: 'chip-text' },
    h('span', { class: 'chip-title' }, e.look === 'event' && e.time && !full ? `${e.time} ` : '', e.title),
    h('span', { class: 'chip-label' }, e.label + (e.look === 'optional' ? ', optional' : '')))];
  const attrs = { class: `chip chip-${e.look}`, title: `${e.title} (${e.label})` };
  return e.href ? h('a', { ...attrs, href: e.href }, inside) : h('div', attrs, inside);
}
function details(e) {
  const when = [e.what && e.what !== 'Due' ? e.what : e.look === 'event' ? '' : 'Due', e.time && e.until && e.until !== e.time ? `${e.time} to ${e.until}` : e.time || (e.look === 'event' ? 'All day' : ''),
    e.from !== e.to && `${formatDate(e.from)} to ${formatDate(e.to)}`].filter(Boolean).join(', ');
  return h('li', { class: 'agenda-row' }, chip(e, true), (when || e.where) && h('div', {}, when && h('p', { class: 'small' }, when), e.where && h('p', { class: 'small' }, e.where)));
}
const dayName = (d, weekday = 'short') => formatDate(d, { weekday });

let mode = 'month', cursor = null, picked = null;
const redraw = () => store.emit('change', { source: 'action' });
const pick = day => { picked = day; if (mode === 'month' && day.slice(0, 7) !== cursor.slice(0, 7)) cursor = day; redraw(); };
const sunday = d => addDays(d, -new Date(d + 'T00:00:00Z').getUTCDay());
const shiftMonth = (d, n) => { const [y, m] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };

function monthView(list, today) {
  const month = cursor.slice(0, 7), first = sunday(`${month}-01`);
  const last = addDays(shiftMonth(cursor, 1), -1), weeks = Math.ceil((daysBetween(first, last) + 1) / 7);
  const cell = day => {
    const mine = onDay(list, day), deadlines = mine.filter(e => e.look === 'deadline').length;
    const max = mine.length > 3 ? 2 : 3;
    return h('td', { class: `day${day.slice(0, 7) !== month ? ' outside' : ''}${day === today ? ' today' : ''}${day === picked ? ' picked' : ''}` },
      h('button', { type: 'button', class: 'day-btn', 'data-keep': `day-${day}`, 'aria-pressed': String(day === picked), onclick: () => pick(day),
        'aria-label': `${day === todayISO() ? `${Number(day.slice(8))} Today, ` : ''}${formatLong(day)}, ${mine.length ? `${mine.length} ${mine.length === 1 ? 'item' : 'items'}${deadlines ? `, ${deadlines} due` : ''}` : 'nothing scheduled'}` },
      h('span', { class: 'day-num' }, String(Number(day.slice(8)))), day === today && h('span', { class: 'today-word' }, 'Today'),
      mine.length > 0 && h('span', { class: deadlines ? 'day-count has-due' : 'day-count', 'aria-hidden': 'true' }, String(mine.length))),
      h('div', { class: 'chips' }, mine.slice(0, max).map(e => chip(e)), mine.length > max && h('button', { type: 'button', class: 'more', onclick: () => pick(day) }, `${mine.length - max} more`)));
  };
  const day = onDay(list, picked);
  return [
    h('table', { class: 'month' }, h('caption', { class: 'sr' }, formatDate(cursor, { month: 'long', year: 'numeric' })),
      h('thead', {}, h('tr', {}, [0, 1, 2, 3, 4, 5, 6].map(i => h('th', { scope: 'col' }, h('abbr', { title: dayName(addDays(first, i), 'long') }, dayName(addDays(first, i))[0], h('span', {}, dayName(addDays(first, i)).slice(1))))))),
      h('tbody', {}, Array.from({ length: weeks }, (_, w) => h('tr', {}, [0, 1, 2, 3, 4, 5, 6].map(i => cell(addDays(first, w * 7 + i))))))),
    h('section', { class: 'picked-day', 'aria-live': 'polite' }, h('h2', {}, formatLong(picked)),
      day.length ? h('ul', { class: 'agenda' }, day.map(details)) : h('p', { class: 'empty' }, 'Nothing on this day.')),
  ];
}
function weekView(list, today) {
  const first = sunday(cursor);
  return h('div', { class: 'week' }, [0, 1, 2, 3, 4, 5, 6].map(i => {
    const day = addDays(first, i), mine = onDay(list, day);
    return h('section', { class: day === today ? 'week-day today' : 'week-day' },
      h('h2', {}, h('span', { class: 'numeral', 'aria-hidden': 'true' }, String(Number(day.slice(8)))), h('span', {}, formatDate(day, { weekday: 'short', month: 'short', day: 'numeric' }), day === today && h('span', { class: 'today-word' }, 'Today'))),
      mine.length ? h('ul', { class: 'agenda' }, mine.map(details)) : h('p', { class: 'small' }, 'Nothing'));
  }));
}

export function calendar(tab) {
  const today = todayISO();
  cursor ||= today; picked ||= today;
  const everything = [...calendarEvents(), ...siteDates()], hidden = hiddenSet();
  const list = everything.filter(e => !hidden.has(e.group) && !(e.look === 'optional' && hidden.has('optional')));
  const used = new Set(everything.map(e => e.group));
  const choices = [...[...store.feeds].filter(([k]) => used.has(`cal-${k}`)).map(([k, f]) => [`cal-${k}`, String(f.name)]), ...allTabs().filter(t => used.has(t.id)).map(t => [t.id, t.name]), ['optional', 'Optional calls']];
  const toggle = id => { hidden.has(id) ? hidden.delete(id) : hidden.add(id); local.set(FILTERS, [...hidden]); redraw(); };
  const step = n => { cursor = mode === 'month' ? shiftMonth(cursor, n) : addDays(cursor, n * 7); picked = mode === 'month' && today.slice(0, 7) === cursor.slice(0, 7) ? today : cursor; redraw(); };
  const view = (v, label) => button(label, () => { if (mode !== v) { cursor = picked; mode = v; } redraw(); }, { 'aria-pressed': String(mode === v), 'data-keep': `view-${v}` });
  const from = sunday(cursor);
  const heading = mode === 'month' ? formatDate(cursor, { month: 'long', year: 'numeric' }) : `${formatDate(from, { month: 'short', day: 'numeric' })} to ${formatDate(addDays(from, 6), { month: 'short', day: 'numeric', year: 'numeric' })}`;
  return [
    panel(tab.name, null),
    feedStatus(),
    card(null,
      h('div', { class: 'cal-bar' },
        h('h2', { 'aria-live': 'polite' }, heading),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'icon-btn edge', 'aria-label': `Previous ${mode}`, 'data-keep': 'prev', onclick: () => step(-1) }, icon('collapse')),
          button('Today', () => { cursor = picked = today; redraw(); }, { 'data-keep': 'today' }),
          h('button', { type: 'button', class: 'icon-btn edge flip', 'aria-label': `Next ${mode}`, 'data-keep': 'next', onclick: () => step(1) }, icon('collapse'))),
        h('div', { class: 'row', role: 'group', 'aria-label': 'View' }, view('week', 'Week'), view('month', 'Month'))),
      h('details', { open: filtersOpen, ontoggle: e => { filtersOpen = e.target.open; } }, h('summary', {}, `Filters${hidden.size ? ` (${hidden.size} hidden)` : ''}`),
        h('div', { class: 'filters' }, choices.map(([id, label]) => h('label', {}, h('input', { type: 'checkbox', checked: !hidden.has(id), 'data-keep': `filter-${id}`, onchange: () => toggle(id) }), label)))),
      h('div', { class: 'legend' }, [['deadline', 'Deadline'], ['date', 'Meeting, reminder, or conference'], ['optional', 'Optional'], ['event', 'Calendar event']].map(([look, label]) => h('span', { class: `chip chip-${look}` }, icon(ICONS[look]), label))),
      mode === 'month' ? monthView(list, today) : weekView(list, today)),
  ];
}
let filtersOpen = false;
