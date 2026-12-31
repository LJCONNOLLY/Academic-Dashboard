// The course being taken: details, schedule, assignments, notes, questions, and the final project.
import { store } from './store.js';
import { nextLine } from './plan.js';
import { h, button, card, toast } from './ui.js';
import { formatDate, isDate } from './dates.js';
import { SCHEMA, fileOfKind, tabOfKind, movedTo } from './model.js';
import { parts, listCard, single, setUp, fieldsCard, taskCard, linkTo, tag, dayTag, needTags, dueText, byDue, bar } from './fields.js';
import { categoryPage, countWords } from './steps.js';

const INFO = { id: 'course-info', type: 'courseInfo' };
const PROJECT = { id: 'final-project', type: 'project', title: 'Final project', topic: '', due: '', steps: [] };

// Sends the final project on as a new idea. The project itself stays here.
function send(file, item) {
  const made = store.add(fileOfKind('articles'), { type: 'article', stage: 'Idea', title: item.topic || 'Idea from my final project', question: item.question || '', due: '', done: false,
    sources: (item.sources || []).map(s => ({ ...s, id: crypto.randomUUID() })), notes: item.method ? `Method: ${item.method}` : '', fromProject: item.id });
  store.update(file, item.id, { movedTo: made.id });
  toast('Sent as a new idea.', { label: 'Open', run: () => { location.hash = linkTo(tabOfKind('articles'), made); } });
}
export function projectPage(file, item) {
  const there = movedTo(item), name = tabOfKind('articles')?.name || 'Articles';
  return [card('Turn this into an article', there ? h('p', {}, 'Already sent. ', h('a', { href: linkTo(tabOfKind('articles'), there.item) }, `Open it in ${name}`)) : h('p', { class: 'small' }, `This makes a new card in the Idea column with your topic, research question, method, and sources.`),
    !there && button(`Send to ${name}`, () => send(file, item), { kind: 'main' }))];
}

export function course(tab) {
  const all = store.items(tab.file), of = type => all.filter(i => i.type === type);
  const info = single(tab, INFO.id), project = single(tab, PROJECT.id);
  const by = k => (a, b) => !!a.done - !!b.done || (a[k] || '9999').localeCompare(b[k] || '9999') || (a.createdAt || '').localeCompare(b.createdAt || '');
  const due = of('assignment').filter(a => !a.done).length;
  return categoryPage(tab, { noun: 'assignment', plural: 'assignments and projects', start: { label: 'Name your first assignment', make: title => { location.hash = linkTo(tab, store.add(tab.file, { type: 'assignment', title, due: '', weight: '', done: false })); } },
    overview: `${due ? countWords(due, 'assignment', 'assignments') : 'No assignments'} to do${project && !project.done ? ', plus your final project' : ''}.`, details: () => parts(tab, [
    ['overview', 'Overview', () => [
      info ? fieldsCard(tab.file, info, 'Course details', SCHEMA.courseInfo.sections[0].fields) : setUp(tab, 'Course details', INFO),
      listCard(tab, 'Assignments', of('assignment').sort((a, b) => !!a.done - !!b.done || byDue(a, b)), { type: 'assignment', label: 'New assignment', make: { due: '', weight: '' },
        row: a => ({ meta: [dueText(a), a.weight && `Weight: ${a.weight}`, nextLine(a)], tags: [a.status && tag(a.status), !a.done && isDate(a.due) && dayTag(a.due)] }) }),
      taskCard(tab)]],
    ['schedule', 'Weekly schedule', () => [listCard(tab, 'Weekly schedule', of('week').sort(by('start')), { type: 'week', label: 'New week, by topic', empty: 'No weeks yet. Add each topic from the syllabus.', make: { start: '', readings: [] },
      row: w => ({ meta: [isDate(w.start) && formatDate(w.start), (w.readings || []).length > 0 && `Readings: ${w.readings.filter(r => r.done).length} of ${w.readings.length} done`, ...(w.readings || []).slice(0, 4).map(r => r.text)] }) })]],
    ['notes', 'Reading notes', () => [listCard(tab, 'Reading notes', of('readingNote').sort((a, b) => (a.title || '').localeCompare(b.title || '')), { type: 'readingNote', label: 'New reading note', row: n => ({ meta: [n.citation, n.argument && `Argument: ${n.argument.slice(0, 160)}${n.argument.length > 160 ? '...' : ''}`], tags: [(n.quotes || []).length > 0 && tag(`${n.quotes.length} ${n.quotes.length === 1 ? 'quotation' : 'quotations'}`)] }) })]],
    ['questions', 'Discussion questions', () => [listCard(tab, 'Discussion questions', of('question').sort(by('due')), { type: 'question', label: 'New question for class', openNew: false, make: { due: '' }, intro: 'Check a question off once you have used it.', row: q => ({ meta: [isDate(q.due) && `For class on ${formatDate(q.due)}`, q.reading] }) })]],
    ['project', 'Final project', () => [project ? card('Final project',
      h('p', {}, h('strong', {}, 'Topic: '), project.topic || 'Not chosen yet'), project.question && h('p', {}, h('strong', {}, 'Research question: '), project.question), project.method && h('p', {}, h('strong', {}, 'Method: '), project.method),
      dueText(project) && h('p', {}, dueText(project)), bar(project), h('div', { class: 'tags' }, needTags(project)),
      h('a', { class: 'btn btn-main', href: linkTo(tab, project), 'data-keep': 'open-project' }, 'Open the project')) : setUp(tab, 'Final project', PROJECT, 'Track your topic, research question, method, sources, and milestones.'),
      ...(project ? projectPage(tab.file, project) : [])]],
  ]) });
}
