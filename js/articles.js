import { store } from './store.js';
import { nextLine } from './plan.js';
import { h, button, card, toast } from './ui.js';
import { change, BIG } from './wins.js';
import { isDate } from './dates.js';
import { STAGES, titleOf, fileOfKind } from './model.js';
import { linkTo, tag, dayTag, needTags, dueText, byDue, addBox, taskCard, bar } from './fields.js';
import { categoryPage, countWords } from './steps.js';
import { formatDate, todayISO } from './dates.js';

const num = n => Number(n).toLocaleString('en-US');
export function goalText(a) {
  const { wordMin: lo, wordMax: hi } = a;
  const goal = lo && hi && lo !== hi ? `${num(lo)} to ${num(hi)} words` : hi ? `Up to ${num(hi)} words` : lo ? `At least ${num(lo)} words` : 'No word goal yet';
  return a.wordNote ? `${goal}, ${a.wordNote}` : goal;
}
const nowText = a => (a.wordsNow || a.wordsNow === 0 ? `${num(a.wordsNow)} words so far` : 'Word count not entered');

function progress(a) {
  const goal = a.wordMin || a.wordMax;
  if (!goal || a.wordsNow === '' || a.wordsNow === undefined) return null;
  const pct = Math.min(100, Math.round(a.wordsNow / goal * 100));
  return h('progress', { max: 100, value: pct, 'aria-label': `${pct} percent of the word goal` });
}

function move(file, a, stage) {
  if ((a.stage || 'Idea') === stage) return;
  if (change(file, a, { stage })?.size !== BIG) toast(`Moved to ${stage}.`);
}

function articleCard(tab, a) {
  const id = `move-${a.id}`;
  return h('li', { class: a.done ? 'board-card done' : 'board-card', draggable: 'true',
    ondragstart: e => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; } },
  h('a', { class: 'title', href: linkTo(tab, a), draggable: 'false', 'data-keep': `a-${a.id}` }, titleOf(a)),
  a.venue && h('p', { class: 'small' }, a.venue),
  a.status && h('p', { class: 'small' }, a.status),
  h('p', { class: 'small' }, `Goal: ${goalText(a)}`), h('p', { class: 'small' }, nowText(a)), progress(a), bar(a, { small: true }),
  dueText(a) && h('p', { class: 'small' }, dueText(a)),
  nextLine(a) && h('p', { class: 'small' }, nextLine(a)),
  h('div', { class: 'tags' }, isDate(a.due) && !a.done && a.stage !== 'Published' && dayTag(a.due), a.done && tag('Deadline met', { name: 'check' }), needTags(a)),
  h('div', { class: 'move' }, h('label', { for: id }, 'Move to'),
    h('select', { id, 'data-keep': id, 'aria-label': `Move ${titleOf(a)} to`, onchange: e => move(tab.file, a, e.target.value) }, STAGES.map(s => h('option', { value: s, selected: s === (a.stage || 'Idea') }, s)))));
}

let view = 'board';
export function articles(tab) {
  const file = fileOfKind('articles');
  const list = store.items(file).filter(i => i.type === 'article').sort(byDue);
  const pick = (v, label) => button(label, () => { view = v; store.emit('change', { source: 'action' }); }, { 'aria-pressed': String(view === v), 'data-keep': `view-${v}` });

  const board = () => h('div', { class: 'board' }, STAGES.map(stage => {
    const mine = list.filter(a => (a.stage || 'Idea') === stage);
    return h('section', { class: 'column', 'aria-label': stage,
      ondragover: e => { e.preventDefault(); e.currentTarget.classList.add('over'); },
      ondragleave: e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('over'); },
      ondrop: e => {
        e.preventDefault(); e.currentTarget.classList.remove('over');
        const a = list.find(x => x.id === e.dataTransfer.getData('text/plain'));
        if (a) move(file, a, stage);
      } },
    h('h2', {}, stage, h('span', { class: 'count' }, String(mine.length))),
    mine.length ? h('ul', {}, mine.map(a => articleCard(tab, a))) : h('p', { class: 'small' }, 'Empty'));
  }));
  const rows = () => card(null, h('ul', { class: 'tasks' }, list.map(a => h('li', { class: a.done ? 'task done' : 'task' },
    h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tab, a) }, titleOf(a)),
      h('p', { class: 'small' }, dueText(a) || 'No deadline yet'), nextLine(a) && h('p', { class: 'small' }, nextLine(a)), bar(a, { small: true }),
      h('div', { class: 'tags' }, tag(a.stage || 'Idea'), isDate(a.due) && !a.done && a.stage !== 'Published' && dayTag(a.due), needTags(a)))))));

  const open = list.filter(a => !a.done && a.stage !== 'Published'), soon = open.find(a => isDate(a.due) && a.due >= todayISO());
  const add = (label, x = {}) => ({ label, ...x, make: title => { location.hash = linkTo(tab, store.add(file, { type: 'article', title, stage: 'Idea', due: '', done: false })); } });
  return categoryPage(tab, { noun: 'article', plural: 'articles', start: add('Name your first article'),
    overview: open.length ? `${countWords(open.length, 'article', 'articles')} in progress${soon ? `, the next one due ${formatDate(soon.due, { month: 'long', day: 'numeric' })}` : ''}.` : 'No articles in progress yet.', details: () => [
    card(null, addBox({ label: 'New article', make: title => { location.hash = linkTo(tab, store.add(file, { type: 'article', title, stage: 'Idea', due: '', done: false })); } })),
    h('div', { class: 'row', role: 'group', 'aria-label': 'View' }, pick('board', 'Board'), pick('list', 'List by deadline')),
    view === 'board' ? board() : list.length ? rows() : card(null, h('p', { class: 'empty' }, 'No articles yet.')),
    taskCard(tab),
  ] });
}
