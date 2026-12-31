// The two questions every page answers: "What do I do next?" and "How far
// along am I?" Parts, the current step, and the focus project live here.
import { store } from './store.js';
import { SCHEMA, JOB_CLOSED, stepsOf, titleOf } from './model.js';
import { allTabs, tabFor, isMain, MAIN_KINDS } from './tabs.js';
import { isDate, todayISO, formatDate } from './dates.js';

/* ---- Parts: named groups of steps, such as chapters ---- */
// An item without parts has one unnamed part that holds everything.
export function partsOf(item) {
  const steps = stepsOf(item), named = item.parts || [];
  if (!named.length) return [{ id: '', name: '', steps }];
  const ids = new Set(named.map(p => p.id)), loose = steps.filter(s => !ids.has(s.part));
  const list = [{ id: '', name: 'Steps without a part', steps: loose }, ...named.map(p => ({ id: p.id, name: p.text || 'Untitled part', steps: steps.filter(s => s.part === p.id) }))].filter(p => p.steps.length);
  return list.length ? list : [{ id: '', name: '', steps: [] }];
}
export const partDone = p => p.steps.length > 0 && p.steps.every(s => s.done);
// The first part with something left to do, or the last one when all are finished.
export const currentPart = item => partsOf(item).find(p => !partDone(p)) || partsOf(item).at(-1);
export const currentStep = item => (item.done ? null : currentPart(item).steps.find(s => !s.done) || null);
// Old "Next step" text is only used until the item has a step to show.
// How much of a step is done, counted from its substeps.
// A writing step is drafted, edited, and finalized before it is finished. Its substeps belong to the draft.
export const STAGE_NAMES = ['Draft', 'Edit', 'Finalize'];
export function staged(s) {
  if (s?.stages) return s.stages === 'yes';
  const text = s?.text || '';
  return (/^write\b/i.test(text) && !/\b(draft|one|timed)\b/i.test(text)) || (/\bchapter$/i.test(text) && !/^(outline|revise|edit|plan|read|send|submit)\b/i.test(text));
}
export const stageOf = s => Math.min(2, Math.max(0, Number(s?.stage) || 0));
const subShare = s => (s?.subs?.length ? s.subs.filter(x => x.done).length / s.subs.length : 0);
export const share = s => (staged(s) ? (stageOf(s) || subShare(s)) / 3 : subShare(s));
// A first guess at how long to sit down for, from 5 to 30 minutes.
export function suggested(s) {
  const text = s?.text || '';
  if (staged(s)) return [30, 25, 20][stageOf(s)];
  if (/^(send|submit|ask|save|confirm|hand|post|email|call|register)\b/i.test(text)) return 5;
  if (/^(find|get|check|mark|list|format|choose|look)\b/i.test(text)) return 10;
  if (/^(write|draft|revise|edit)\b|\bchanges\b/i.test(text)) return 30;
  return /^(read|reread|outline|make|sort|collect|gather|set|turn|prepare|test|count|do)\b/i.test(text) ? 20 : 15;
}
export const nextText = item => { const s = currentStep(item); return s ? s.text : stepsOf(item).length ? '' : item.nextStep || ''; };
export const nextLine = item => (!item.done && nextText(item) ? `Next: ${nextText(item)}` : '');

/* ---- Projects ---- */
const KINDS = new Set(['article', 'conference', 'dissertation', 'chapter', 'exam', 'project', 'assignment', 'module', 'revision', 'episode', 'centerProject', 'job']);
const NEVER = new Set(['checklist', 'win', 'winButton', 'tab', 'focus']);
export const isProject = item => !NEVER.has(item.type) && !!SCHEMA[item.type] && !SCHEMA[item.type].noSteps && (KINDS.has(item.type) || stepsOf(item).length > 0);
export function isOpen(item) {
  if (item.done || item.stage === 'Published' || item.status === 'Not accepted' || item.status === 'Released' || item.decision === 'no' || JOB_CLOSED.includes(item.status)) return false;
  return item.type !== 'conference' || !isDate(item.end || item.start) || (item.end || item.start) >= todayISO();
}
const dateKey = i => (isDate(i.due) ? i.due : isDate(i.start) ? i.start : i.approx || '9999');
const hasNext = i => !!currentStep(i);
// Projects with a next step come first, soonest first.
const order = (a, b) => hasNext(b.item) - hasNext(a.item) || dateKey(a.item).localeCompare(dateKey(b.item)) || (a.item.order || 999) - (b.item.order || 999) || titleOf(a.item).localeCompare(titleOf(b.item));
export const projects = () => store.all().filter(({ item }) => isProject(item) && isOpen(item)).map(x => ({ ...x, tab: tabFor(x.file, x.item) })).filter(x => x.tab).sort(order);
export const projectsIn = tab => projects().filter(p => p.tab.id === tab.id);
export function dueOf(item) {
  if (isDate(item.due) && !(item.type === 'conference' && !['', undefined, 'Not submitted yet'].includes(item.status))) return { date: item.due, words: 'Due', passed: item.due < todayISO() && !item.done };
  return ['conference', 'module'].includes(item.type) && isDate(item.start) ? { date: item.start, words: item.type === 'module' ? 'Opens' : 'Starts', passed: false } : null;
}
export const dueWords = item => { const d = dueOf(item); return d ? `${d.passed ? 'Was due' : d.words} ${formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}` : ''; };

/* ---- The focus project, saved with your settings so every device agrees ---- */
const ID = 'focus';
export function focus() {
  const id = store.items('settings').find(i => i.type === 'focus')?.project;
  const x = id && store.all().find(({ item }) => item.id === id && isProject(item));
  if (x) return { ...x, tab: tabFor(x.file, x.item), chosen: true };
  const list = projects();
  return list.find(p => isMain(p.tab)) || list[0] || null;
}
export function setFocus(id) {
  if (store.find('settings', ID)) store.update('settings', ID, { project: id, deletedAt: undefined }); else store.add('settings', { id: ID, type: 'focus', project: id });
}
// The project a category page is about: your focus if it lives there, or the soonest one.
export function projectOf(tab) {
  const f = focus();
  return f && f.tab?.id === tab.id && isOpen(f.item) ? f : projectsIn(tab)[0] || null;
}
export const categories = () => MAIN_KINDS.slice(1).map(k => allTabs().find(t => t.kind === k && !t.hidden)).filter(Boolean);

/* ---- How far along, in percent. Each step counts once, and substeps count as parts of a step. ---- */
const percent = (done, total) => (!total ? null : done >= total ? 100 : Math.min(99, Math.max(done > 0 ? 1 : 0, Math.round(done / total * 100))));
const isOver = i => !!i.done || i.stage === 'Published' || i.status === 'Released' || (i.type === 'conference' && i.status !== 'Not accepted' && !isOpen(i));
function amount(item) {
  const steps = stepsOf(item), total = steps.length || 1;
  return [isOver(item) ? total : steps.reduce((n, s) => n + (s.done ? 1 : share(s)), 0), total];
}
export const itemPercent = item => (stepsOf(item).length || isOver(item) ? percent(...amount(item)) : null);
// A tab counts every step in it. A task, or a project without steps yet, counts as one.
export function tabPercent(tab) {
  const list = store.all().filter(({ file, item }) => (isProject(item) || ['task', 'commitment'].includes(item.type)) && (isOpen(item) || isOver(item))
    && !(item.type === 'dissertation' && !stepsOf(item).length) && tabFor(file, item)?.id === tab.id).map(x => amount(x.item));
  return percent(list.reduce((n, a) => n + a[0], 0), list.reduce((n, a) => n + a[1], 0));
}
