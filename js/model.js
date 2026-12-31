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

const AREA = (key, label, x = {}) => ({ key, label, type: 'area', wide: true, ...x });
const LINES = (key, label, noun, column, x = {}) => ({ key, label, type: 'list', noun, columns: [{ key: 'text', label: column }], ...x });
export const READING = [['', 'To read'], 'Reading', 'Read'];
export const CHAPTER = [['', 'Not started'], 'Drafting', 'With my committee', 'Revising', 'Finished'];
export const EDITING = [['', 'Not recorded yet'], 'Recorded', 'Editing', 'Ready to release', 'Released'];
export const JOB = [['', 'Interested'], 'Preparing', 'Applied', 'Interview', 'Offer', 'Not selected', 'Not applying'];
export const JOB_CLOSED = ['Not selected', 'Not applying'];
export const REPEATS = [['7', 'Every week'], ['14', 'Every other week']];

Object.assign(SCHEMA, {
  episode: { noun: 'episode', sections: [{ title: 'Episode', fields: [TITLE, { key: 'guest', label: 'Guest' }, { key: 'book', label: 'Book' }, { key: 'start', label: 'Recording date', type: 'date' }, { key: 'recordTime', label: 'Recording time' },
    { key: 'status', label: 'Editing status', type: 'select', options: EDITING }, { key: 'due', label: 'Release date', type: 'date' }, ...COMMON] }] },
  centerProject: { noun: 'project', sections: [{ title: 'Details', fields: [TITLE, ...DUE, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }] },
  job: { noun: 'position', sections: [{ title: 'Position', fields: [{ ...TITLE, label: 'Position' }, { key: 'institution', label: 'Institution' }, { key: 'location', label: 'Location' }, { key: 'status', label: 'Status', type: 'select', options: JOB },
    { key: 'closes', label: 'How it closes', type: 'select', options: [['', 'On a deadline'], ['rolling', 'Open until filled']] }, ...DUE, ...COMMON] },
    { title: 'Materials', fields: [{ key: 'checks', type: 'list', noun: 'material', done: true, columns: [{ key: 'text', label: 'Material' }] }] }] },
  idea: { noun: 'idea', noSteps: true, sections: [{ title: 'Idea', fields: [AREA('title', 'Idea'), { key: 'forTab', label: 'Tab it belongs to', type: 'tab' }, COMMON[1], COMMON[3]] }] },
  note: { noun: 'note', noSteps: true, sections: [{ title: 'Note', fields: [TITLE, AREA('notes', 'Note', { rows: 10 })] }] },
  link: { noun: 'link', noSteps: true, sections: [{ title: 'Link', fields: [{ ...TITLE, label: 'Name' }, COMMON[1], COMMON[3]] }] },
  module: { noun: 'module', sections: [{ title: 'Details', fields: [TITLE, { key: 'start', label: 'Opens', type: 'date' }, { key: 'due', label: 'Have it ready by', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }] },
  revision: { noun: 'revision', sections: [{ title: 'Details', fields: [TITLE, ...DUE, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }] },
  repeat: { noun: 'repeating item', noSteps: true, sections: [{ title: 'Details', fields: [TITLE,
    { key: 'kind', label: 'Kind', type: 'select', options: ['Task', 'Meeting'] }, { key: 'every', label: 'Repeats', type: 'select', options: REPEATS },
    { key: 'start', label: 'First date', type: 'date' }, { key: 'end', label: 'Last date', type: 'date' }, { key: 'dueTime', label: 'Time' }, { key: 'location', label: 'Location' }, ...COMMON] }] },
  checklist: { noun: 'checklist', sections: [{ title: 'Details', fields: [TITLE, COMMON[3]] }] },
  courseInfo: { noun: 'course', noSteps: true, sections: [{ title: 'Course details', fields: [{ key: 'professor', label: 'Professor' }, { key: 'meets', label: 'Meeting day and time' },
    { key: 'location', label: 'Location or meeting link', wide: true }, { key: 'syllabus', label: 'Syllabus link', type: 'link', wide: true }, COMMON[2], COMMON[3]] }] },
  week: { noun: 'class week', sections: [
    { title: 'Details', fields: [{ ...TITLE, label: 'Topic' }, { key: 'start', label: 'Class date', type: 'date' }, ...COMMON] },
    { title: 'Readings', fields: [LINES('readings', '', 'reading', 'Reading', { done: true })] }] },
  assignment: { noun: 'assignment', sections: [{ title: 'Details', fields: [TITLE, ...DUE, { key: 'weight', label: 'Weight', hint: 'For example: 20 percent' }, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }] },
  readingNote: { noun: 'reading note', noSteps: true, sections: [
    { title: 'Reading', fields: [{ ...TITLE, label: 'Short name' }, AREA('citation', 'Full citation'), COMMON[1]] },
    { title: 'Notes', fields: [AREA('argument', 'Argument'), AREA('keyPoints', 'Key points'), AREA('keyTerms', 'Key terms'), AREA('connections', 'Connections to my own research')] },
    { title: 'Key quotations', fields: [{ key: 'quotes', type: 'list', noun: 'quotation', columns: [{ key: 'text', label: 'Quotation', type: 'area' }, { key: 'page', label: 'Page number' }] }] }] },
  question: { noun: 'question', noSteps: true, sections: [{ title: 'Question for class', fields: [{ ...TITLE, label: 'Question' }, { key: 'due', label: 'Class date', type: 'date' }, { key: 'reading', label: 'Reading it is about' }, COMMON[3]] }] },
  project: { noun: 'project', stepsTitle: 'Milestones', sections: [
    { title: 'The project', fields: [{ key: 'topic', label: 'Topic', wide: true }, AREA('question', 'Research question'), AREA('method', 'Method'), ...DUE, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] },
    { title: 'Sources', fields: [LINES('sources', '', 'source', 'Source', { done: true })] }] },
  dissertation: { noun: 'dissertation', sections: [{ title: 'Details', fields: [{ ...TITLE, label: 'Working title' }, ...COMMON] },
    { title: 'Google Docs', fields: [{ key: 'docs', type: 'list', noun: 'link', columns: [{ key: 'text', label: 'Name' }, { key: 'url', label: 'Link', type: 'link' }] }] }] },
  chapter: { noun: 'chapter', sections: [{ title: 'Details', fields: [TITLE, { key: 'order', label: 'Chapter number', type: 'number' }, { key: 'status', label: 'Status', type: 'select', options: CHAPTER }, ...DUE,
    { key: 'wordsNow', label: 'Current word count', type: 'number' }, { key: 'wordGoal', label: 'Word goal', type: 'number' }, ...COMMON] }] },
  committee: { noun: 'meeting', stepsTitle: 'What to do after this meeting', sections: [{ title: 'Meeting', fields: [TITLE, { key: 'start', label: 'Date', type: 'date' }, { key: 'dueTime', label: 'Time' }, { key: 'location', label: 'Location' },
    AREA('decisions', 'What was decided'), ...COMMON] }] },
  session: { noun: 'writing session', noSteps: true, sections: [{ title: 'Writing session', fields: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'minutes', label: 'Minutes', type: 'number' }, { key: 'words', label: 'Words', type: 'number' }, { key: 'note', label: 'Short note', wide: true }] }] },
  readingList: { noun: 'reading list', sections: [{ title: 'Reading list', fields: [{ ...TITLE, label: 'Name of the list' }, { key: 'order', label: 'Order', type: 'number' }, ...COMMON] }] },
  exam: { noun: 'exam', sections: [{ title: 'Exam', fields: [TITLE, { key: 'list', label: 'Reading list', type: 'readingList' }, ...DUE, { key: 'status', label: 'Status', type: 'select', options: PROGRESS }, ...COMMON] }] },
  reading: { noun: 'reading', noSteps: true, sections: [
    { title: 'Reading', fields: [TITLE, { key: 'author', label: 'Author' }, { key: 'year', label: 'Year' }, { key: 'list', label: 'Reading list', type: 'readingList' }, { key: 'status', label: 'Status', type: 'select', options: READING },
      { key: 'theme', label: 'Theme', suggest: 'theme' }, { key: 'team', label: 'Team', suggest: 'team', hint: 'Scholars who share a position within the theme' }, COMMON[1]] },
    { title: 'Notes', fields: [AREA('argument', 'Main argument'), COMMON[3]] }] },
  practice: { noun: 'practice question', noSteps: true, sections: [{ title: 'Practice question', fields: [AREA('title', 'Question'), { key: 'list', label: 'Reading list', type: 'readingList' }, AREA('notes', 'Answer outline and notes')] },
    { title: 'Practice so far', fields: [{ key: 'attempts', type: 'list', noun: 'attempt', columns: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'minutes', label: 'Minutes', type: 'number' }, { key: 'text', label: 'How it went' }] }] }] },
});

/* ---- Wins ---- */
export const WIN_AREAS = [['writing', 'Writing'], ['talks', 'Conferences and talks'], ['exams', 'Exams and dissertation'], ['teaching', 'Teaching and service'], ['other', 'Everything else']];
export const AREA_COLORS = { writing: '#B5674F', talks: '#7F9A80', exams: '#C9A096', teaching: '#E3AE92', other: '#D6B073' };
export const WIN_SIZES = [['1', 'Small win'], ['2', 'Step'], ['3', 'Milestone']];
const AREA_FIELD = { key: 'area', label: 'Type', type: 'select', options: WIN_AREAS };
Object.assign(SCHEMA, {
  win: { noun: 'win', noSteps: true, plain: true, sections: [{ title: 'Win', fields: [{ ...TITLE, label: 'What you did' }, { key: 'date', label: 'Date', type: 'date' }, AREA_FIELD, { key: 'size', label: 'Size', type: 'select', options: WIN_SIZES }, COMMON[3]] }] },
  winButton: { noun: 'everyday button', noSteps: true, plain: true, sections: [{ title: 'Everyday button', fields: [{ ...TITLE, label: 'Name' }, AREA_FIELD] }] },
});

export const titleOf = item => item.title || item.name || (item.type === 'session' ? `Writing session, ${formatDate(item.date) || 'no date'}` : item.type === 'courseInfo' ? 'Course details' : 'Untitled');

/* ---- Steps: the list of everything an item needs before it is finished ---- */
export const stepsOf = item => [...(item.steps || []), ...(item.checks || [])].filter(s => s.text || s.done);
export function progressOf(item) {
  const all = stepsOf(item), done = all.filter(s => s.done).length;
  return all.length ? { done, total: all.length, pct: Math.round(done / all.length * 100) } : null;
}

/* ---- Repeating items ---- */
export function occurrences(item) {
  if (!isDate(item.start) || !isDate(item.end)) return [];
  const list = [];
  for (let d = item.start; d <= item.end && list.length < 120; d = addDays(d, Number(item.every) || 7)) list.push(d);
  return list;
}
const openDates = item => occurrences(item).filter(d => !(item.skipDates || []).includes(d) && !(item.doneDates || []).includes(d));

export function findAnywhere(id) {
  return store.all().find(x => x.item.id === id);
}
// Where a call went after it was marked Yes, if that card still exists.
export const movedTo = item => (item.movedTo ? findAnywhere(item.movedTo) : null);

/* ---- Every date an item puts on the calendar ----
   kind: "deadline" counts in the Crunch check. "event" and "reminder" do not. */
// full: also the small dates that only the Calendar shows, so Home stays calm.
function rawDates(item, full, today) {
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
    case 'repeat': {
      const task = item.kind !== 'Meeting', open = openDates(item);
      const one = date => ({ date, what: task ? 'Repeating task' : 'Meeting', kind: task ? 'reminder' : 'event', committed: true });
      if (full) return open.map(one);
      return [task && open.filter(d => d < today).at(-1), open.find(d => d >= today)].filter(Boolean).map(one);
    }
    case 'module': return due({ what: 'Module ready', kind: 'reminder' });
    case 'question': return full ? due({ what: 'Question for class', kind: 'reminder' }) : [];
    case 'week': return full && isDate(item.start) ? [{ date: item.start, what: 'Class', kind: 'event', committed: true }] : [];
    case 'committee': return isDate(item.start) ? [{ date: item.start, what: 'Committee meeting', kind: 'event', committed: true }] : [];
    case 'exam': return due({ what: 'Exam' });
    case 'episode': {
      if (item.status === 'Released') return [];
      return [...(!item.status && isDate(item.start) ? [{ date: item.start, what: 'Recording', kind: 'event', committed: true }] : []), ...due({ what: 'Release' })];
    }
    case 'job': return ['', undefined, 'Preparing'].includes(item.status) ? due({ what: 'Application due', committed: item.status === 'Preparing' }) : [];
    case 'idea': case 'note': case 'link': case 'win': case 'winButton': return [];
    default: return due();
  }
}

const stepDates = item => (item.done ? [] : (item.steps || []).filter(s => !s.done && isDate(s.due)).map(s => ({ date: s.due, what: `Step: ${s.text || 'untitled'}`, kind: 'reminder', committed: true })));
export function datesOf(file, item, { full = false, today = todayISO() } = {}) {
  return [...rawDates(item, full, today), ...(full ? stepDates(item) : [])].map(d => ({ end: d.date, ...d, file, item, tab: tabFor(file, item) }));
}
export function allDates(full = false) {
  const today = todayISO();
  return store.all().flatMap(({ file, item }) => datesOf(file, item, { full, today }))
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
const wantsDate = i => (i.type === 'article' && !['Idea', 'Published'].includes(i.stage)) || ['commitment', 'opportunity', 'conference', 'exam', 'assignment'].includes(i.type) || (i.type === 'job' && ['', undefined, 'Preparing'].includes(i.status) && i.closes !== 'rolling') || i.needsDate;
export function needs(item) {
  if (item.done || item.decision === 'no' || item.status === 'Not accepted') return [];
  const list = [];
  const date = item.type === 'conference' ? item.start : item.due;
  if (wantsDate(item) && !isDate(date)) list.push({ tag: 'Needs date', text: item.approx ? `Exact date needed. Expected ${monthName(item.approx)}.` : 'Date needed.' });
  if (item.type === 'conference' && !item.status) list.push({ tag: 'Needs info', text: 'Proposal status needed.' });
  if (item.type === 'repeat' && !(isDate(item.start) && isDate(item.end))) list.push({ tag: 'Needs date', text: 'First and last dates needed.' });
  if (item.type === 'courseInfo') for (const [k, t] of [['professor', 'Professor'], ['meets', 'Meeting day and time'], ['syllabus', 'Syllabus link']]) if (!item[k]) list.push({ tag: 'Needs info', text: `${t} needed.` });
  if (item.type === 'episode' && !item.status && !isDate(item.start)) list.push({ tag: 'Needs date', text: 'Recording date needed.' });
  if (item.type === 'episode' && ['Recorded', 'Editing', 'Ready to release'].includes(item.status) && !isDate(item.due)) list.push({ tag: 'Needs date', text: 'Release date needed.' });
  if (item.type === 'job' && !JOB_CLOSED.includes(item.status) && !item.institution) list.push({ tag: 'Needs info', text: 'Institution needed.' });
  if (item.type === 'exam' && !item.list) list.push({ tag: 'Needs info', text: 'Which reading list this exam covers.' });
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
    if (item.type === 'job' && item.status !== 'Preparing') continue;
    if (item.type === 'opportunity' && (item.decision !== 'yes' || movedTo(item))) continue;
    if (['Meeting', 'Reminder'].includes(item.kind)) continue;
    add(item.approx, 'undated', item);
  }
  return Object.entries(months).filter(([, m]) => m.undated.length && m.dated.length + m.undated.length >= 3).sort(([a], [b]) => a.localeCompare(b));
}

export const fileOfKind = kind => allTabs().find(t => t.kind === kind)?.file;
export const tabOfKind = kind => allTabs().find(t => t.kind === kind);
export const newChecks = () => CHECK_GROUPS.map(([group, , text]) => ({ id: crypto.randomUUID(), group, text, done: false }));
