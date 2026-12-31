// What each kind of item contains, and the shared rules about dates.
import { store } from './store.js';
import { allTabs, tabFor } from './tabs.js';
import { addDays, daysBetween, isDate, todayISO, formatDate } from './dates.js';

export const STAGES = ['Idea', 'Drafting', 'Submitted', 'Revising', 'Accepted', 'Published'];
export const DECISIONS = [['', 'Undecided'], ['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']];
export const PROPOSAL = [['', 'Needs info'], 'Not submitted yet', 'Submitted, waiting', 'Accepted', 'Not accepted', 'No proposal needed'];
const PROGRESS = [['', 'Not started'], 'In progress', 'Waiting', 'Finished'];

const DUE = [
  { key: 'due', label: 'Deadline', type: 'date' },
  { key: 'dueTime', label: 'Time and time zone', hint: 'For example: 11:59 PM Eastern' },
  { key: 'approx', label: 'Month, if the exact date is unknown', type: 'month' },
];
const COMMON = [
  { key: 'nextStep', label: 'Next step', wide: true },
  { key: 'link', label: 'Link', type: 'link', wide: true },
  { key: 'needsInfo', label: 'Still needs', wide: true, hint: 'Anything missing. Clear this when you have it.' },
  { key: 'notes', label: 'Notes', type: 'area', wide: true },
];
const TITLE = { key: 'title', label: 'Title', wide: true };

export const CHECK_GROUPS = [['registration', 'Registration', 'Register'], ['hotel', 'Hotel', 'Book hotel'], ['flights', 'Flights', 'Book flights'], ['funding', 'Funding', 'Arrange funding'], ['slides', 'Slides', 'Prepare slides']];

// Sections: { title, fields }. A field with type "list" holds many small entries.
export const SCHEMA = {
  task: {
    noun: 'task', sections: [{ title: 'Details', fields: [TITLE, ...DUE,
      { key: 'tab', label: 'Tab', type: 'tab' }, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }],
  },
  article: {
    noun: 'article', sections: [
      { title: 'Details', fields: [TITLE, { key: 'venue', label: 'Venue' }, { key: 'stage', label: 'Stage', type: 'select', options: STAGES }, ...DUE,
        { key: 'status', label: 'Status note', hint: 'For example: waiting on a decision' },
        { key: 'wordsNow', label: 'Current word count', type: 'number' }, { key: 'wordMin', label: 'Word goal, from', type: 'number' }, { key: 'wordMax', label: 'Word goal, up to', type: 'number' },
        { key: 'wordNote', label: 'Word count note' }, ...COMMON.slice(0, 3)] },
      { title: 'The argument', fields: [{ key: 'question', label: 'Research question', type: 'area', wide: true }, { key: 'argument', label: 'Argument', type: 'area', wide: true }] },
      { title: 'Sources to read', fields: [{ key: 'sources', type: 'list', noun: 'source', done: true, columns: [{ key: 'text', label: 'Source' }] }] },
      { title: 'Links to drafts', fields: [{ key: 'drafts', type: 'list', noun: 'link', columns: [{ key: 'text', label: 'Name' }, { key: 'url', label: 'Link', type: 'link' }] }] },
      { title: 'Notes and feedback', fields: [COMMON[3], { key: 'feedback', label: 'Reviewer feedback', type: 'area', wide: true }] },
    ],
  },
  conference: {
    noun: 'conference', sections: [
      { title: 'Details', fields: [TITLE, { key: 'start', label: 'Starts', type: 'date' }, { key: 'end', label: 'Ends', type: 'date' }, { key: 'location', label: 'Location' },
        { key: 'status', label: 'Proposal status', type: 'select', options: PROPOSAL }, { key: 'due', label: 'Proposal deadline', type: 'date' }, ...COMMON] },
      { title: 'Checklists', fields: CHECK_GROUPS.map(([group, label]) => ({ key: 'checks', group, label, type: 'list', noun: `${label.toLowerCase()} step`, done: true, columns: [{ key: 'text', label: 'Step' }] })) },
    ],
  },
  commitment: {
    noun: 'commitment', sections: [{ title: 'Details', fields: [TITLE,
      { key: 'kind', label: 'Kind', type: 'select', options: ['Deadline', 'Reviewing', 'Service', 'Meeting', 'Reminder'] }, ...DUE,
      { key: 'location', label: 'Location' }, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }],
  },
  opportunity: {
    noun: 'opportunity', sections: [{ title: 'Details', fields: [TITLE,
      { key: 'decision', label: 'Decision', type: 'select', options: DECISIONS }, { key: 'kind', label: 'Kind', type: 'select', options: [['', 'Not set'], 'Call for papers', 'Fellowship', 'Workshop or seminar', 'Other'] }, ...DUE,
      { key: 'location', label: 'Location' }, { key: 'requirements', label: 'What to send' }, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }],
  },
};

export const titleOf = item => item.title || 'Untitled';

export function findAnywhere(id) {
  return store.all().find(x => x.item.id === id);
}
// Where a call went after it was marked Yes, if that card still exists.
export const movedTo = item => (item.movedTo ? findAnywhere(item.movedTo) : null);

/* ---- Every date an item puts on the calendar ----
   kind: "deadline" counts in the Crunch check. "event" and "reminder" do not. */
function rawDates(item) {
  if (item.done) return [];
  const due = extra => (isDate(item.due) ? [{ date: item.due, what: 'Due', kind: 'deadline', committed: true, ...extra }] : []);
  switch (item.type) {
    case 'article': return item.stage === 'Published' ? [] : due();
    case 'conference': {
      if (item.status === 'Not accepted') return [];
      const list = ['', undefined, 'Not submitted yet'].includes(item.status) ? due({ what: 'Proposal due' }) : [];
      if (isDate(item.start)) list.push({ date: item.start, end: isDate(item.end) && item.end >= item.start ? item.end : item.start, what: 'Conference', kind: 'event', committed: true });
      return list;
    }
    case 'opportunity':
      if (item.decision === 'no' || movedTo(item)) return [];
      return due({ committed: item.decision === 'yes' });
    case 'commitment': return due(item.kind === 'Meeting' ? { what: 'Meeting', kind: 'event' } : item.kind === 'Reminder' ? { what: 'Reminder', kind: 'reminder' } : {});
    default: return due();
  }
}

export function datesOf(file, item) {
  return rawDates(item).map(d => ({ end: d.date, ...d, file, item, tab: tabFor(file, item) }));
}
export function allDates() {
  return store.all().flatMap(({ file, item }) => datesOf(file, item))
    .sort((a, b) => a.date.localeCompare(b.date) || titleOf(a.item).localeCompare(titleOf(b.item)));
}

export const upcoming = (today = todayISO()) => allDates().filter(d => d.date >= today);
// Optional calls that passed are archived, not overdue. So are past events.
export const overdue = (today = todayISO()) => allDates().filter(d => d.date < today && d.kind !== 'event' && d.committed);
export const todays = (today = todayISO()) => allDates().filter(d => d.date <= today && d.end >= today);

// { tabId: number of dates from today through the next 14 days }
export function upcomingCounts(today = todayISO()) {
  const counts = {};
  for (const d of upcoming(today)) {
    if (d.tab && daysBetween(today, d.date) <= 14) counts[d.tab.id] = (counts[d.tab.id] || 0) + 1;
  }
  return counts;
}

/* ---- What is missing ---- */
const wantsDate = i => (i.type === 'article' && !['Idea', 'Published'].includes(i.stage)) || ['commitment', 'opportunity', 'conference'].includes(i.type) || i.needsDate;
export function needs(item) {
  if (item.done || item.decision === 'no' || item.status === 'Not accepted') return [];
  const list = [];
  const date = item.type === 'conference' ? item.start : item.due;
  if (wantsDate(item) && !isDate(date)) list.push({ tag: 'Needs date', text: item.approx ? `Exact date needed. Expected ${monthName(item.approx)}.` : 'Date needed.' });
  if (item.type === 'conference' && !item.status) list.push({ tag: 'Needs info', text: 'Proposal status needed.' });
  if (item.needsInfo) list.push({ tag: 'Needs info', text: item.needsInfo });
  return list;
}
export const allNeeds = () => store.all().flatMap(({ file, item }) => needs(item).map(n => ({ ...n, file, item, tab: tabFor(file, item) })));

export const isMonth = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
export const monthName = m => (isMonth(m) ? formatDate(`${m}-01`, { month: 'long', year: 'numeric' }) : m);

/* ---- Crunch check: 3 or more committed deadlines within the same 14 days ---- */
export function crunches(dates, today) {
  const list = dates.filter(d => d.kind === 'deadline' && d.committed && d.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const groups = [];
  list.forEach((d, i) => {
    const last = addDays(d.date, 13);
    const inside = list.slice(i).filter(x => x.date <= last);
    if (inside.length < 3) return;
    const prev = groups.at(-1);
    if (prev && prev.includes(d)) { for (const x of inside) if (!prev.includes(x)) prev.push(x); } else groups.push(inside);
  });
  return groups;
}
// Months that would hold 3 or more once their undated work gets exact dates.
export function possibleCrunches(dates, items, today) {
  const months = {};
  const add = (m, key, x) => { (months[m] ||= { dated: [], undated: [] })[key].push(x); };
  for (const d of dates) if (d.kind === 'deadline' && d.committed && d.date >= today) add(d.date.slice(0, 7), 'dated', d);
  for (const { item } of items) {
    if (item.done || isDate(item.due) || !isMonth(item.approx) || item.approx < today.slice(0, 7) || item.stage === 'Published') continue;
    if (item.type === 'opportunity' && (item.decision !== 'yes' || movedTo(item))) continue;
    if (['Meeting', 'Reminder'].includes(item.kind)) continue;
    add(item.approx, 'undated', item);
  }
  return Object.entries(months).filter(([, m]) => m.undated.length && m.dated.length + m.undated.length >= 3).sort(([a], [b]) => a.localeCompare(b));
}

export const fileOfKind = kind => allTabs().find(t => t.kind === kind)?.file;
export const tabOfKind = kind => allTabs().find(t => t.kind === kind);
export const newChecks = () => CHECK_GROUPS.map(([group, , text]) => ({ id: crypto.randomUUID(), group, text, done: false }));
