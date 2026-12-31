// The to-do list: every open project with its bar, steps, and substeps, then loose tasks and dates.
import { store } from './store.js';
import { h, button, card, panel } from './ui.js';
import { todayISO, formatDate } from './dates.js';
import { allDates, titleOf } from './model.js';
import { visibleTabs, tabFor, isMain, NO_TASKS } from './tabs.js';
import { linkTo, itemRow, dueText } from './fields.js';
import { projects, isProject, isOpen, categories, dueWords, focus, itemPercent, nextText } from './plan.js';
import { checklist } from './steps.js';
import { waveBar } from './wave.js';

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

// Projects you opened or closed. The first one starts open.
const opened = new Map();
const redraw = () => store.emit('change', { source: 'action' });
export function todo() {
  const tabs = workTabs(), first = focus()?.item.id, list = projects().sort((a, b) => (b.item.id === first) - (a.item.id === first)), home = visibleTabs().find(t => t.kind === 'home');
  const loose = [...tabs, home].filter(Boolean).flatMap(t => openItems(t)).filter(x => ['task', 'commitment'].includes(x.item.type) && !list.some(p => p.item.id === x.item.id));
  // Remembered, so checking the last step of a project does not make another one jump open.
  if (list.length && !opened.size) opened.set(list[0].item.id, true);
  const isOpened = id => opened.get(id) || false, all = list.length > 0 && list.every(p => isOpened(p.item.id));
  const cards = list.map(({ file, item, tab }, i) => {
    const open = isOpened(item.id), next = nextText(item), due = dueWords(item);
    return h('section', { class: 'project full-width', 'aria-label': titleOf(item) }, h('h2', {}, h('a', { href: linkTo(tab, item), 'data-keep': `t-${item.id}` }, titleOf(item))),
      due && h('p', {}, due),
      waveBar(`todo-${item.id}`, itemPercent(item), { tone: i % 2 ? 'clay' : 'sky', small: true, label: titleOf(item) }),
      !open && next && h('p', {}, h('strong', {}, 'Next: '), next),
      button(open ? 'Hide steps' : 'Show steps', () => { opened.set(item.id, !open); redraw(); }, { class: 'btn btn-quiet', 'aria-expanded': String(open), 'aria-label': `${open ? 'Hide' : 'Show'} steps: ${titleOf(item)}`, 'data-keep': `show-${item.id}` }),
      open && checklist(file, item));
  });
  return [panel('To-do list'),
    list.length > 1 && h('div', { class: 'row middle' }, button(all ? 'Hide all steps' : 'Show all steps', () => { for (const p of list) opened.set(p.item.id, !all); redraw(); }, { 'data-keep': 'show-all-steps' })),
    ...cards, loose.length > 0 && card('Loose tasks and dates', h('ul', { class: 'tasks' }, loose.map(x => itemRow(x.file, x.item, { meta: [x.next ? `${x.next.what} ${formatDate(x.next.date)}` : dueText(x.item)] }))))].filter(Boolean);
}
