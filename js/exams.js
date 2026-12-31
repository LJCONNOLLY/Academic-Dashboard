// Qualifying exams: reading lists, themes and teams, practice questions, and the exams themselves.
import { store } from './store.js';
import { nextLine } from './plan.js';
import { h, button, card, toast, dialog } from './ui.js';
import { formatDate, isDate, todayISO } from './dates.js';
import { READING, titleOf } from './model.js';
import { parts, listCard, single, setUp, reusable, taskCard, linkTo, tag, dayTag, needTags, dueText, itemRow, addBox, byDue } from './fields.js';
import { categoryPage, countWords } from './steps.js';
import { repeats } from './teaching.js';
import { change } from './wins.js';
import { timer, clearTimer } from './timer.js';
import { readZotero } from './zotero.js';

const redraw = () => store.emit('change', { source: 'action' });
const PREP = { id: 'pre-exam', type: 'checklist', title: 'Before each exam', steps: [] };
let openList = null, find = '', filter = '';
const byAuthor = (a, b) => (a.author || a.title || '').localeCompare(b.author || b.title || '') || (a.year || '').localeCompare(b.year || '');

function meter(label, readings) {
  const done = readings.filter(r => r.done).length, pct = readings.length ? Math.round(done / readings.length * 100) : 0;
  const fill = h('span', { class: 'fill' }); fill.style.width = `${pct}%`;
  return h('div', { class: 'progress' }, h('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': `${label}: ${pct}% read` }, fill), h('span', {}, readings.length ? `${done} of ${readings.length} read, ${pct}%` : 'No readings yet'));
}
const readingRow = (tab, r) => itemRow(tab.file, r, { meta: [[r.author, r.year].filter(Boolean).join(', '), r.argument && `Argument: ${r.argument.slice(0, 160)}${r.argument.length > 160 ? '...' : ''}`],
  tags: [r.theme && tag(r.theme), r.team && tag(`Team: ${r.team}`)],
  after: h('div', { class: 'decision' }, h('select', { 'data-keep': `st-${r.id}`, 'aria-label': `Status of ${titleOf(r)}`, onchange: e => change(tab.file, r, { status: e.target.value, done: e.target.value === 'Read' }) },
    READING.map(o => (Array.isArray(o) ? o : [o, o])).map(([v, l]) => h('option', { value: v, selected: v === (r.status || '') }, l)))) });

async function importFile(tab, list, file, readings) {
  if (file.size > 10e6) { toast('That file is too large. Export one collection at a time.'); return; }
  let found;
  try { found = readZotero(await file.text(), readings.filter(r => r.list === list.id)); }
  catch (e) { toast(e.message); return; }
  const n = found.readings.length, notes = [found.repeats && `${found.repeats} already on this list, so they will be left out.`, found.skipped && `${found.skipped} rows are attachments, notes, or have no title, so they will be left out.`].filter(Boolean);
  const yes = await dialog({ title: n ? `Add ${n} ${n === 1 ? 'reading' : 'readings'}?` : 'Nothing new to add',
    body: h('div', {}, h('p', {}, `List: ${titleOf(list)}`), notes.map(t => h('p', { class: 'small' }, t)), n > 0 && h('ul', { class: 'dots' }, found.readings.slice(0, 5).map(r => h('li', {}, [r.author, r.year, r.title].filter(Boolean).join(', ')))), n > 5 && h('p', { class: 'small' }, `and ${n - 5} more`)),
    actions: n ? [{ label: 'Add them', value: true, kind: 'main' }, { label: 'Cancel', value: false }] : [{ label: 'Close', value: false }] });
  if (!yes) return;
  store.addMany(tab.file, found.readings.map(r => ({ ...r, list: list.id, status: '', theme: '', team: '', argument: '', notes: '', done: false })));
  toast(`${n} ${n === 1 ? 'reading' : 'readings'} added.`);
}

function listPicker(lists, readings, extra = []) {
  if (!lists.some(l => l.id === openList) && !extra.some(([id]) => id === openList)) openList = lists[0]?.id || extra[0]?.[0] || null;
  return h('div', { class: 'lists' }, [...lists.map(l => [l.id, titleOf(l), readings.filter(r => r.list === l.id)]), ...extra].map(([id, name, mine]) =>
    h('button', { type: 'button', class: 'list-pick', 'aria-pressed': String(openList === id), 'data-keep': `list-${id}`, onclick: () => { openList = id; redraw(); } }, h('strong', {}, name), meter(name, mine))));
}
function readingLists(tab, lists, readings) {
  const loose = readings.filter(r => !lists.some(l => l.id === r.list));
  const picker = listPicker(lists, readings, loose.length ? [['none', 'Not on a list', loose]] : []);
  const list = lists.find(l => l.id === openList), all = list ? readings.filter(r => r.list === list.id) : loose;
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const mine = all.filter(r => (!filter || (filter === 'open' ? !r.done : r.done)) && words.every(w => [r.title, r.author, r.year, r.theme, r.team].join(' ').toLowerCase().includes(w))).sort(byAuthor);
  const search = h('input', { id: 'find-reading', type: 'search', 'data-keep': 'find-reading', value: find, autocomplete: 'off', oninput: e => { find = e.target.value; redraw(); } });
  return [
    card('My reading lists', picker, addBox({ label: 'New reading list', make: title => { openList = store.add(tab.file, { type: 'readingList', title, order: lists.length + 1, done: false }).id; redraw(); } })),
    (list || loose.length > 0) && card(list ? titleOf(list) : 'Not on a list',
      list && h('div', { class: 'tags' }, needTags(list)),
      list && h('a', { class: 'back', href: linkTo(tab, list) }, 'Edit this list and its steps'),
      all.length > 0 && h('div', { class: 'quick' }, h('div', { class: 'grow' }, h('label', { for: 'find-reading' }, 'Find a reading'), search), h('div', {}, h('label', { for: 'filter-reading' }, 'Show'),
        h('select', { id: 'filter-reading', 'data-keep': 'filter-reading', onchange: e => { filter = e.target.value; redraw(); } }, [['', 'All'], ['open', 'Not read yet'], ['read', 'Read']].map(([v, l]) => h('option', { value: v, selected: v === filter }, l))))),
      mine.length ? h('ul', { class: 'tasks' }, mine.map(r => readingRow(tab, r))) : h('p', { class: 'empty' }, all.length ? 'No readings match.' : 'No readings yet. Add one, or bring them in from Zotero.'),
      list && addBox({ label: 'New reading', make: title => { location.hash = linkTo(tab, store.add(tab.file, { type: 'reading', title, list: list.id, author: '', year: '', status: '', theme: '', team: '', done: false })); } }),
      list && h('div', { class: 'import' }, h('h3', {}, 'Bring in readings from Zotero'), h('p', { class: 'small', id: 'zot' }, 'In Zotero, right-click the collection, choose Export Collection, and pick CSV. Then choose that file here. Readings already on this list are not added twice.'),
        h('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': `Zotero CSV file for ${titleOf(list)}`, 'aria-describedby': 'zot', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(tab, list, f, readings); } }))),
  ];
}

function themes(tab, lists, readings) {
  const picker = listPicker(lists, readings, [['all', 'All lists together', readings]]);
  const mine = readings.filter(r => openList === 'all' || r.list === openList), group = (list, key) => {
    const m = new Map(); for (const r of list) { const k = (r[key] || '').trim(); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return [...m].sort(([a], [b]) => !a - !b || a.localeCompare(b));
  };
  return [card('Choose a list', picker), !mine.length && card(null, h('p', { class: 'empty' }, 'No readings here yet.')),
    ...group(mine, 'theme').map(([theme, inside]) => card(theme || 'No theme yet', meter(theme || 'No theme yet', inside), h('div', { class: 'teams' }, group(inside, 'team').map(([team, people]) => h('section', { class: 'team' },
      h('h3', {}, team ? `Team: ${team}` : 'No team yet'), h('ul', { class: 'dots' }, people.sort(byAuthor).map(r => h('li', {}, h('a', { class: 'title', href: linkTo(tab, r), 'data-keep': `th-${r.id}` }, [r.author, r.year].filter(Boolean).join(', ') || titleOf(r)),
        r.author && h('p', { class: 'small' }, titleOf(r)), r.argument && h('p', { class: 'small' }, r.argument), r.done && tag('Read', { name: 'check' })))))))))];
}

export function practicePage(file, item) {
  return [card('Practice this question', timer({ what: 'practice', ref: item.id, choices: [25, 60, 120], done: spent => {
    const how = h('input', { id: 'qa-how', 'data-keep': 'qa-how', autocomplete: 'off', maxlength: 300 });
    return h('form', { class: 'quick', onsubmit: e => {
      e.preventDefault(); const text = how.value.trim(); how.blur();
      store.update(file, item.id, { attempts: [...(store.find(file, item.id)?.attempts || []), { id: crypto.randomUUID(), date: todayISO(), minutes: spent, text }] }); clearTimer(); toast('Practice saved.');
    } }, h('div', { class: 'grow' }, h('p', {}, `${spent} ${spent === 1 ? 'minute' : 'minutes'} of practice.`), h('label', { for: 'qa-how' }, 'How did it go? (optional)'), how), h('button', { class: 'btn btn-main', type: 'submit' }, 'Save practice'), button('Do not save', clearTimer));
  } }))];
}

export function exams(tab) {
  const all = store.items(tab.file), of = type => all.filter(i => i.type === type);
  const lists = of('readingList').sort((a, b) => (a.order || 99) - (b.order || 99) || titleOf(a).localeCompare(titleOf(b))), readings = of('reading'), prep = single(tab, PREP.id);
  const nameOf = id => { const l = lists.find(x => x.id === id); return l && titleOf(l); };
  const left = of('exam').filter(x => !x.done).length, read = readings.filter(r => r.done).length;
  return categoryPage(tab, { noun: 'exam', plural: 'exams', start: { label: 'Name your first exam', make: title => { location.hash = linkTo(tab, store.add(tab.file, { type: 'exam', title, due: '', list: '', done: false })); } },
    overview: `${left ? countWords(left, 'exam', 'exams') : 'No exams'} ahead${readings.length ? `, with ${read} of ${countWords(readings.length, 'reading', 'readings')} read` : ''}.`, details: () => parts(tab, [
    ['exams', 'Exams and meetings', () => [
      listCard(tab, 'Exams', of('exam').sort((a, b) => !!a.done - !!b.done || byDue(a, b)), { type: 'exam', label: 'New exam', make: { due: '', list: '' }, row: x => ({ meta: [dueText(x).replace(/^Due /, ''), nameOf(x.list), nextLine(x)], tags: [!x.done && isDate(x.due) && dayTag(x.due)] }) }),
      prep ? reusable(tab, prep, 'Start over for the next exam') : setUp(tab, PREP.title, PREP, 'A checklist you can use again before each exam.'),
      repeats(tab, 'Regular meetings', { kind: 'Meeting' }, 'New regular meeting'),
      taskCard(tab)]],
    ['lists', 'Reading lists', () => readingLists(tab, lists, readings)],
    ['themes', 'Themes and teams', () => themes(tab, lists, readings)],
    ['practice', 'Practice questions', () => [listCard(tab, 'Practice questions', of('practice').sort((a, b) => (a.attempts || []).length - (b.attempts || []).length), { type: 'practice', label: 'New practice question', make: { list: '', attempts: [] }, intro: 'Open a question to practice it with a timer. The least practiced come first.',
      row: q => ({ meta: [nameOf(q.list), (q.attempts || []).length ? `Practiced ${q.attempts.length} ${q.attempts.length === 1 ? 'time' : 'times'}, last on ${formatDate(q.attempts.map(a => a.date).filter(isDate).sort().at(-1)) || 'an unknown date'}` : 'Not practiced yet'] }) })]],
  ]) });
}
