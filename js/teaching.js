// The course being taught: modules, grading, office hours, revisions, and wrapping up.
import { store } from './store.js';
import { nextLine } from './plan.js';
import { h, icon, button, card, toast } from './ui.js';
import { addDays, formatDate, isDate, todayISO, daysBetween } from './dates.js';
import { occurrences } from './model.js';
import { parts, listCard, single, setUp, reusable, taskCard, linkTo, tag, dayTag, dueText, byDue } from './fields.js';
import { categoryPage, countWords } from './steps.js';

const many = (list, x) => (list || []).includes(x);
const flip = (list, x) => (many(list, x) ? list.filter(y => y !== x) : [...(list || []), x].sort());

/* ---- Repeating tasks and meetings ---- */
export function repeatRow(item) {
  const today = todayISO(), task = item.kind !== 'Meeting';
  const open = occurrences(item).filter(d => !many(item.skipDates, d) && !many(item.doneDates, d)), next = open.find(d => d >= today);
  return { meta: [`${Number(item.every) === 14 ? 'Every other week' : 'Every week'}${item.dueTime ? ', ' + item.dueTime : ''}`, item.location, next && `Next: ${formatDate(next)}`],
    tags: [tag(task ? 'Task' : 'Meeting'), next && task && dayTag(next), next && !task && daysBetween(today, next) <= 7 && tag(next === today ? 'Today' : `In ${daysBetween(today, next)} ${daysBetween(today, next) === 1 ? 'day' : 'days'}`)] };
}
export function repeatPage(file, item) {
  const dates = occurrences(item), today = todayISO();
  const set = (key, d) => store.update(file, item.id, { [key]: flip(item[key], d) });
  return [card('Each date', dates.length ? h('ul', { class: 'tasks' }, dates.map(d => {
    const skipped = many(item.skipDates, d), done = many(item.doneDates, d);
    return h('li', { class: done || skipped ? 'task done' : 'task' },
      h('input', { type: 'checkbox', checked: done, disabled: skipped, 'data-keep': `occ-${d}`, 'aria-label': `Done: ${formatDate(d)}`, onchange: () => set('doneDates', d) }),
      h('div', { class: 'grow' }, h('p', { class: 'title' }, formatDate(d)), h('div', { class: 'tags' }, skipped && tag('Skipped'), d === today && tag('Today'))),
      button(skipped ? 'Put back' : 'Skip', () => set('skipDates', d), { 'data-keep': `skip-${d}`, 'aria-label': `${skipped ? 'Put back' : 'Skip'} ${formatDate(d)}` }));
  })) : h('p', { class: 'empty' }, 'Fill in the first and last dates below, and every date will be listed here.'))];
}
export const repeats = (tab, title, make, label = 'New repeating item') => listCard(tab, title, store.items(tab.file).filter(i => i.type === 'repeat').sort((a, b) => (a.title || '').localeCompare(b.title || '')),
  { type: 'repeat', label, row: repeatRow, make: { every: '7', kind: 'Task', start: '', end: '', ...make } });

/* ---- Weekly modules ---- */
const WEEK_LIST = { id: 'module-steps', type: 'checklist', title: 'Steps for every module', steps: [] };
function makeWeeks(tab, count) {
  const first = h('input', { id: 'qa-first', type: 'date', 'data-keep': 'qa-first' }), n = h('input', { id: 'qa-weeks', type: 'number', min: 1, max: 20, required: true, inputmode: 'numeric', 'data-keep': 'qa-weeks' });
  return h('form', { class: 'quick', onsubmit: e => {
    e.preventDefault();
    const weeks = Math.min(20, Math.max(1, Math.round(Number(n.value)))), steps = (single(tab, WEEK_LIST.id)?.steps || []).filter(s => s.text), start = first.value;
    n.value = ''; first.value = '';
    store.addMany(tab.file, Array.from({ length: weeks }, (_, i) => ({ type: 'module', title: `Week ${count + i + 1}`, order: count + i + 1, start: isDate(start) ? addDays(start, i * 7) : '', due: '', done: false,
      steps: steps.map(s => ({ id: crypto.randomUUID(), text: s.text, due: '', done: false })) })));
    toast(`${weeks} ${weeks === 1 ? 'week' : 'weeks'} added.`);
  } }, h('div', {}, h('label', { for: 'qa-weeks' }, 'How many weeks to add'), n), h('div', {}, h('label', { for: 'qa-first' }, 'First one opens (optional)'), first), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add weeks'));
}

export function teaching(tab) {
  const all = store.items(tab.file), of = type => all.filter(i => i.type === type);
  const modules = of('module').sort((a, b) => (a.start || a.due || '9999').localeCompare(b.start || b.due || '9999') || (a.order || 99) - (b.order || 99) || (a.title || '').localeCompare(b.title || '', 'en', { numeric: true }));
  const template = single(tab, WEEK_LIST.id), END = { id: 'semester-end', type: 'checklist', title: 'End of semester', steps: [] }, end = single(tab, END.id);
  const left = modules.filter(m => !m.done).length;
  return categoryPage(tab, { noun: 'module', plural: 'modules', start: { label: 'Name your first module', make: title => { location.hash = linkTo(tab, store.add(tab.file, { type: 'module', title, start: '', due: '', done: false })); } },
    overview: modules.length ? `${countWords(left, 'module', 'modules')} left to get ready, out of ${modules.length}.` : 'No modules added yet.', details: () => [
    h('p', { class: 'notice calm' }, icon('alert'), h('span', { class: 'grow' }, 'Do not enter student names, grades, or student emails here.')),
    ...parts(tab, [
      ['modules', 'Weekly modules', () => [
        listCard(tab, 'Weekly modules', modules, { type: 'module', label: 'New module', empty: 'No modules yet. Add one, or add all your weeks at once below.', make: { start: '', due: '' },
          row: m => ({ meta: [isDate(m.start) && `Opens ${formatDate(m.start)}`, isDate(m.due) && `Ready by ${formatDate(m.due)}`, nextLine(m)], tags: [m.status && tag(m.status), !m.done && isDate(m.due) && dayTag(m.due)] }) }),
        card('Add several weeks at once', h('p', { class: 'small' }, 'Each new week starts with your steps for every module, if you have listed any.'), makeWeeks(tab, modules.length)),
        template ? reusable(tab, template, 'Uncheck all') : setUp(tab, WEEK_LIST.title, WEEK_LIST, 'List the steps you repeat every week. New weeks will start with them.'),
        taskCard(tab)]],
      ['repeat', 'Grading and office hours', () => [repeats(tab, 'Grading and office hours')]],
      ['revisions', 'Course revisions', () => [listCard(tab, 'Course revisions', of('revision').sort((a, b) => !!a.done - !!b.done || byDue(a, b)), { type: 'revision', label: 'New revision', make: { due: '' },
        row: r => ({ meta: [dueText(r), nextLine(r)], tags: [r.status && tag(r.status), !r.done && isDate(r.due) && dayTag(r.due)] }) })]],
      ['end', 'End of semester', () => [end ? reusable(tab, end, 'Start over for a new semester') : setUp(tab, END.title, END, 'A checklist you can use again every semester.')]],
    ]),
  ] });
}
