// The to-do list: every open project with its steps and substeps, then loose tasks and dates.
import { store } from './store.js';
import { h, card, icon, panel } from './ui.js';
import { todayISO, formatDate } from './dates.js';
import { allDates, titleOf, stepsOf } from './model.js';
import { visibleTabs, tabFor, isMain, NO_TASKS } from './tabs.js';
import { linkTo, itemRow, dueText } from './fields.js';
import { projects, isProject, isOpen, categories, dueWords, focus } from './plan.js';
import { checklist, rail } from './steps.js';

const LISTED = new Set(['task', 'commitment', 'opportunity', 'repeat']);
export const workTabs = () => [...categories(), ...visibleTabs().filter(t => !isMain(t) && !NO_TASKS.has(t.kind))];
// Everything still open in one tab, soonest first.
export function openItems(tab, dates = allDates().sort((a, b) => a.date.localeCompare(b.date))) {
  const today = todayISO();
  return store.all().filter(({ file, item }) => (isProject(item) || LISTED.has(item.type)) && isOpen(item) && tabFor(file, item)?.id === tab.id)
    .map(({ file, item }) => ({ file, item, next: dates.find(d => d.item.id === item.id && d.date >= today && !d.what.startsWith('Step')) }))
    // A call nobody said yes to, or a meeting, is over once its date has passed.
    .filter(({ item, next }) => next || !['opportunity', 'repeat'].includes(item.type) || !(item.due || item.start))
    .sort((a, b) => (a.next?.date || a.item.approx || '9999').localeCompare(b.next?.date || b.item.approx || '9999') || titleOf(a.item).localeCompare(titleOf(b.item)));
}

export function todo() {
  const tabs = workTabs(), first = focus()?.item.id, list = projects().sort((a, b) => (b.item.id === first) - (a.item.id === first)), home = visibleTabs().find(t => t.kind === 'home');
  const loose = [...tabs, home].filter(Boolean).flatMap(t => openItems(t)).filter(x => ['task', 'commitment'].includes(x.item.type) && !list.some(p => p.item.id === x.item.id));
  const cards = list.map(({ file, item, tab }) => h('section', { class: 'card work', 'aria-label': titleOf(item) }, h('h2', { class: 'work-head' }, icon(tab.icon), h('a', { href: linkTo(tab, item), 'data-keep': `t-${item.id}` }, titleOf(item))),
      h('div', { class: 'todo-body' }, h('p', { class: 'work-facts' }, h('span', { class: 'tag' }, tab.name), dueWords(item) && h('span', {}, dueWords(item))), stepsOf(item).length > 0 && rail('todo', item), checklist(file, item))));
  return [panel('To-do list', 'Every project, with its steps and substeps. Check them off as you go.'),
    ...cards.slice(0, 1), loose.length > 0 && card('Loose tasks and dates', h('ul', { class: 'tasks' }, loose.map(x => itemRow(x.file, x.item, { meta: [x.next ? `${x.next.what} ${formatDate(x.next.date)}` : dueText(x.item)] })))), ...cards.slice(1)].filter(Boolean);
}
