// The dissertation: question and its history, chapters, writing log, and committee meetings.
import { store } from './store.js';
import { nextLine, projectOf } from './plan.js';
import { h, icon, button, card, toast } from './ui.js';
import { addDays, formatDate, isDate, todayISO } from './dates.js';
import { CHAPTER, SCHEMA } from './model.js';
import { parts, listCard, single, setUp, fieldsCard, taskCard, linkTo, tag, dayTag, dueText, removeWithUndo } from './fields.js';
import { categoryPage, countWords } from './steps.js';
import { alsoWin } from './wins.js';
import { timer, timerFor, clearTimer } from './timer.js';

const MAIN = { id: 'dissertation-main', type: 'dissertation', title: '', question: '', questionHistory: [], docs: [] };
const redraw = () => store.emit('change', { source: 'action' });
const num = n => Number(n || 0).toLocaleString('en-US');

/* ---- Research question, with every past version kept ---- */
let editing = false;
function question(file, d) {
  const past = d.questionHistory || [];
  if (editing || !d.question) {
    const box = h('textarea', { id: 'qa-question', rows: 4, 'data-keep': 'qa-question', value: d.question || '' });
    const save = fresh => {
      const text = box.value.trim();
      editing = false;
      if (!text || text === d.question) { redraw(); return; }
      store.update(file, d.id, { question: text, ...(fresh && d.question ? { questionHistory: [{ id: crypto.randomUUID(), date: todayISO(), text: d.question }, ...past] } : {}) });
      toast(fresh && d.question ? 'Saved. The old version is in the history.' : 'Saved.');
    };
    return card('Research question', h('div', {}, h('label', { for: 'qa-question' }, 'Current research question'), box),
      h('div', { class: 'row' }, button(d.question ? 'Save as a new version' : 'Save', () => save(true), { kind: 'main' }), d.question && button('Only fix the wording', () => save(false)), d.question && button('Cancel', () => { editing = false; redraw(); })));
  }
  return card('Research question', h('p', { class: 'lead' }, d.question), button('Change the question', () => { editing = true; redraw(); document.getElementById('qa-question')?.focus(); }, { name: 'pen', 'data-keep': 'change-question' }),
    h('details', { open: historyOpen, ontoggle: e => { historyOpen = e.target.open; } }, h('summary', {}, `Past versions (${past.length})`),
      past.length ? h('ul', { class: 'tasks' }, past.map(v => h('li', { class: 'task' }, h('div', { class: 'grow' }, h('p', {}, v.text), h('p', { class: 'small' }, `Used until ${formatDate(v.date)}`)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove the version used until ${formatDate(v.date)}`, onclick: () => {
          store.update(file, d.id, { questionHistory: past.filter(x => x.id !== v.id) });
          toast('Removed.', { label: 'Undo', run: () => store.update(file, d.id, { questionHistory: past }) });
        } }, icon('trash'))))) : h('p', { class: 'small' }, 'When you change the question, the old version is kept here with the date.')));
}
let historyOpen = false;

/* ---- Writing log ---- */
let showAll = false, byHand = false;
export function sessionForm(file, minutes, after, name, about = '') {
  const f = (key, label, attrs) => { const id = `qa-${name}-${key}`; const el = h('input', { id, 'data-keep': id, ...attrs }); return [el, h('div', {}, h('label', { for: id }, label), el)]; };
  const [date, d] = f('date', 'Date', { type: 'date', value: todayISO(), required: true }), [mins, m] = f('minutes', 'Minutes', { type: 'number', min: 1, max: 1440, value: minutes ?? '', required: true, inputmode: 'numeric' });
  const [words, w] = f('words', 'Words', { type: 'number', min: 0, value: '', inputmode: 'numeric' }), [note, n] = f('note', 'Short note', { type: 'text', maxlength: 300, autocomplete: 'off', value: about });
  return h('form', { class: 'fields', onsubmit: e => {
    e.preventDefault();
    const item = { type: 'session', date: date.value, minutes: Number(mins.value), words: words.value === '' ? '' : Number(words.value), note: note.value.trim() };
    document.activeElement?.blur();
    after(); const made = store.add(file, item); toast('Added to the writing log.');
    alsoWin(made, 'session', `${name === 'home' ? 'Worked' : 'Wrote'} for ${item.minutes} minutes${item.words ? `, ${num(item.words)} words` : ''}${name === 'home' && item.note ? `: ${item.note}` : ''}`, 'exams');
  } }, d, m, w, n, h('div', { class: 'row wide' }, h('button', { class: 'btn btn-main', type: 'submit' }, 'Add to the log'), button('Cancel', () => { after(); redraw(); })));
}
function log(tab, sessions) {
  const today = todayISO(), week = sessions.filter(s => s.date > addDays(today, -7) && s.date <= today), sum = k => week.reduce((n, s) => n + (Number(s[k]) || 0), 0);
  const list = showAll ? sessions : sessions.slice(0, 10);
  return [
    // A running timer already shows with the steps at the top, so it is not drawn twice.
    card('Writing timer', timerFor('writing') && projectOf(tab) ? h('p', {}, 'Your timer is at the top of this page.') : timer({ what: 'writing', choices: [25], done: spent => [h('p', {}, `${spent} ${spent === 1 ? 'minute' : 'minutes'} of writing. Add it to the log?`), sessionForm(tab.file, spent, clearTimer, 'timed', timerFor('writing')?.note)] })),
    card('Writing log', h('p', {}, h('strong', {}, 'Last 7 days: '), `${num(sum('minutes'))} minutes, ${num(sum('words'))} words, ${week.length} ${week.length === 1 ? 'session' : 'sessions'}`),
      byHand ? sessionForm(tab.file, '', () => { byHand = false; }, 'hand') : button('Add a session by hand', () => { byHand = true; redraw(); document.getElementById('qa-hand-minutes')?.focus(); }, { name: 'plus', 'data-keep': 'by-hand' }),
      list.length ? h('ul', { class: 'tasks' }, list.map(s => h('li', { class: 'task' }, h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tab, s), 'data-keep': `a-${s.id}` }, formatDate(s.date) || 'No date'),
        h('p', { class: 'small' }, `${num(s.minutes)} minutes${s.words === '' || s.words === undefined ? '' : `, ${num(s.words)} words`}`), (s.about || s.note) && h('p', { class: 'small' }, [s.about, s.note].filter(Boolean).join(': '))),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete the session from ${formatDate(s.date)}`, onclick: () => removeWithUndo(tab.file, s) }, icon('trash'))))) : h('p', { class: 'empty' }, 'No sessions yet.'),
      sessions.length > 10 && button(showAll ? 'Show the latest 10' : `Show all ${sessions.length}`, () => { showAll = !showAll; redraw(); }, { 'data-keep': 'show-all' })),
  ];
}

export function dissertation(tab) {
  const all = store.items(tab.file), of = type => all.filter(i => i.type === type), d = single(tab, MAIN.id), [details, docs] = SCHEMA.dissertation.sections;
  const chapters = of('chapter').sort((a, b) => (a.order || 999) - (b.order || 999) || (a.createdAt || '').localeCompare(b.createdAt || '')), finished = chapters.filter(c => c.done || c.status === 'Finished').length;
  const names = Object.fromEntries(CHAPTER.map(o => (Array.isArray(o) ? o : [o, o])));
  return categoryPage(tab, { noun: 'chapter', plural: 'chapters and projects', start: { label: 'Name your first chapter', make: title => { location.hash = linkTo(tab, store.add(tab.file, { type: 'chapter', title, order: 1, due: '', wordsNow: '', wordGoal: '', done: false })); } },
    overview: chapters.length ? `${finished} of ${countWords(chapters.length, 'chapter', 'chapters')} finished.` : 'One long project, taken one step at a time.', details: () => parts(tab, [
    ['overview', 'Overview', () => (d ? [question(tab.file, d), fieldsCard(tab.file, d, 'Title and notes', details.fields), fieldsCard(tab.file, { ...d, needsInfo: '' }, 'Google Docs', docs.fields), taskCard(tab)]
      : [setUp(tab, 'Dissertation', MAIN), taskCard(tab)])],
    ['chapters', 'Chapters', () => [listCard(tab, chapters.length ? `Chapters (${finished} of ${chapters.length} finished)` : 'Chapters', chapters, { type: 'chapter', label: 'New chapter', make: { order: chapters.length + 1, due: '', wordsNow: '', wordGoal: '' },
      row: c => ({ meta: [(c.wordsNow || c.wordGoal) && `${num(c.wordsNow)}${c.wordGoal ? ` of ${num(c.wordGoal)}` : ''} words`, dueText(c), nextLine(c)], tags: [c.order && tag(`Chapter ${c.order}`), tag(names[c.status || '']), !c.done && isDate(c.due) && dayTag(c.due)] }) })]],
    ['log', 'Writing log', () => log(tab, of('session').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')))],
    ['committee', 'Committee meetings', () => [listCard(tab, 'Committee meetings', of('committee').sort((a, b) => (b.start || '9999').localeCompare(a.start || '9999')), { type: 'committee', label: 'New committee meeting', make: { start: '' },
      row: m => ({ meta: [isDate(m.start) && `${formatDate(m.start)}${m.dueTime ? ', ' + m.dueTime : ''}`, m.decisions && `Decided: ${m.decisions.slice(0, 160)}`] }) })]],
  ]) });
}
