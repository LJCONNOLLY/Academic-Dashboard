// Home: what to do next, what is coming up, and all your work in one place.
import { store } from './store.js';
import { h, icon, button } from './ui.js';
import { scene } from './scene.js';
import { todayISO, formatDate, daysBetween, daysLabel as dayLabel } from './dates.js';
import { allDates, upcoming, overdue, progressOf, stepsOf, titleOf, tabOfKind, monthName } from './model.js';
import { linkTo, pickDate, isPassed, setDone } from './fields.js';
import { workTabs, openItems } from './todo.js';
import { focus, isProject, currentPart, currentStep, nextText } from './plan.js';
import { checkStep, checklist, firstStep, focusMenu, rail, subList } from './steps.js';
import { sessionForm } from './dissertation.js';
import { timer, timerFor, startTimer, clearTimer } from './timer.js';

/* ---- One large card ---- */
let last = null, pressed = 0;
// A double click finishes one step, not two.
function finishStep(file, id, step) {
  if (Date.now() - pressed < 600) return;
  pressed = Date.now();
  checkStep(file, id, step);
}
function nextCard() {
  const f = focus();
  const frame = (key, title, ...kids) => { const fresh = last !== null && last !== key; last = key; return h('section', { class: 'next-card' }, scene(), h('div', { class: fresh ? 'next-body arrive' : 'next-body' }, h('h1', { tabindex: '-1' }, title), ...kids, h('div', { class: 'phone-pick' }, focusMenu('focus-pick-phone')))); };
  if (!f) return frame('none', 'Do this next', h('p', { class: 'next-step' }, 'Choose one project to begin with.'), h('p', {}, 'Open any category below and add a project. Its steps will show here, one at a time.'));
  const { file, item, tab } = f, step = currentStep(item), part = currentPart(item), where = h('p', { class: 'next-where' }, h('a', { href: linkTo(tab, item), 'data-keep': 'next-project' }, titleOf(item)), part.id ? `, ${part.name}` : '');
  const running = timerFor('writing');
  const log = running && h('div', { class: 'next-timer' }, timer({ what: 'writing', choices: [25], done: spent => [h('p', {}, `${spent} ${spent === 1 ? 'minute' : 'minutes'} done. Add it to your writing log?`), sessionForm(tabOfKind('dissertation')?.file || 'dissertation', spent, clearTimer, 'home', running.note)] }));
  if (item.done || !step) return frame(`done-${item.id}`, item.done ? 'That one is finished' : 'Every step is done', h('p', { class: 'next-step' }, titleOf(item)),
    !stepsOf(item).length && !item.done ? firstStep(file, item) : h('p', {}, 'Take a breath. Then pick what you want to work on next.'),
    h('div', { class: 'row' }, !item.done && stepsOf(item).length > 0 && button('Mark the project complete', () => setDone(file, item, true), { kind: 'main', 'data-keep': 'finish' })), log);
  return frame(step.id, 'Do this next', h('p', { class: 'next-step' }, step.text || 'Untitled step'), where, step.subs?.length > 0 && subList(file, item, step),
    h('div', { class: 'row next-row' }, button('Done', () => finishStep(file, item.id, step.id), { kind: 'main', name: 'check', class: 'btn btn-main btn-big', 'data-keep': 'next-done', 'aria-label': `Done: ${step.text || 'this step'}` }),
      !running && button('Start 25 minutes', () => startTimer('writing', 25, step.text), { name: 'clock', class: 'btn btn-plain btn-big', 'data-keep': 'next-timer' })), log);
}
// A project without steps gets the question instead of an empty card.
function emptyCard(f) {
  const { file, item } = f;
  last = `first-${item.id}`;
  return h('section', { class: 'next-card' }, scene(), h('div', { class: 'next-body' }, h('h1', { tabindex: '-1' }, 'Do this next'), h('p', { class: 'next-where' }, titleOf(item)), firstStep(file, item), h('div', { class: 'phone-pick' }, focusMenu('focus-pick-phone'))));
}

/* ---- What is coming up ---- */
const ahead = n => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
const short = d => formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' });
function soon() {
  const today = todayISO(), next = upcoming(today).filter(d => d.committed).slice(0, 4), mine = focus()?.item.id;
  const late = overdue(today).filter(d => d.item.due === d.date).sort((a, b) => (b.item.id === mine) - (a.item.id === mine));
  return h('section', { class: 'card soon' }, h('h2', {}, 'Coming up'),
    late.length > 0 && h('p', { class: 'late-line' }, h('span', {}, h('a', { href: linkTo(late[0].tab, late[0].item) }, titleOf(late[0].item)), ` was due ${formatDate(late[0].date, { month: 'long', day: 'numeric' })}.`), pickDate(late[0].file, late[0].item), late.length > 1 && h('a', { href: '#everything' }, `See ${late.length - 1} more`)),
    next.length ? h('ul', { class: 'soon-list' }, next.map(d => h('li', {}, h('span', { class: 'soon-date' }, h('strong', {}, formatDate(d.date, { month: 'short', day: 'numeric' })), h('span', {}, ahead(daysBetween(today, d.date)))),
      h('a', { class: 'title', href: linkTo(d.tab, d.item), 'data-keep': `soon-${d.what}-${d.item.id}` }, titleOf(d.item))))) : h('p', {}, 'No dates ahead.'));
}

/* ---- All your work: one card for each tab, with everything still open in it ---- */
const SHOW = 6, shown = new Set();
function workRow(tab, { file, item, next }) {
  const p = progressOf(item), step = nextText(item), state = item.stage || (item.type === 'conference' && item.status ? `Proposal ${item.status.toLowerCase()}` : item.status) || '';
  const when = next ? `${next.what} ${short(next.date)}` : isPassed(file, item) ? dayLabel(item.due) : item.approx ? `Expected ${monthName(item.approx)}` : '';
  const can = isProject(item), open = shown.has(item.id), plain = ['task', 'commitment'].includes(item.type) && !p;
  const name = h('a', { class: 'title', href: linkTo(tab, item), 'data-keep': `w-${item.id}` }, titleOf(item));
  return h('li', {}, plain ? h('div', { class: 'work-check' }, h('input', { type: 'checkbox', 'aria-label': `Complete: ${titleOf(item)}`, 'data-keep': `c-${item.id}`, onchange: () => setDone(file, item, true) }), name) : name,
    (state || when) && h('p', { class: 'work-facts' }, state && h('span', { class: 'tag' }, state), when && h('span', {}, when)),
    p && rail('home', item),
    !open && step && h('p', { class: 'work-next' }, h('strong', {}, 'Next: '), step),
    can && h('button', { type: 'button', class: 'show-steps', 'aria-expanded': String(open), 'data-keep': `show-${item.id}`, 'aria-label': `${open ? 'Hide' : p ? 'Show' : 'Add'} steps: ${titleOf(item)}`, onclick: () => { shown[open ? 'delete' : 'add'](item.id); store.emit('change', { source: 'action' }); } }, icon('down'), open ? 'Hide steps' : p ? 'Show steps' : 'Add steps'),
    open && checklist(file, item));
}
function work() {
  const dates = allDates().sort((a, b) => a.date.localeCompare(b.date)), list = workTabs().map(tab => ({ tab, items: openItems(tab, dates) })), full = list.filter(x => x.items.length), empty = list.filter(x => !x.items.length), total = full.reduce((n, x) => n + x.items.length, 0);
  return [h('div', { class: 'work-title' }, h('h2', {}, 'All your work'), h('p', {}, `${total} open ${total === 1 ? 'item' : 'items'}`), h('a', { class: 'btn btn-plain', href: '#todo' }, 'Open the to-do list')),
    ...full.map(({ tab, items }) => h('section', { class: 'card work', 'aria-label': tab.name }, h('h3', { class: 'work-head' }, icon(tab.icon), h('a', { href: linkTo(tab), 'data-keep': `cat-${tab.id}` }, tab.name), h('span', { class: 'work-count' }, String(items.length), h('span', { class: 'sr' }, ' open'))),
      h('ul', { class: 'work-list' }, items.slice(0, SHOW).map(x => workRow(tab, x))), items.length > SHOW && h('a', { class: 'work-more', href: linkTo(tab) }, `See ${items.length - SHOW} more`))),
    empty.length > 0 && h('p', { class: 'work-empty' }, h('strong', {}, 'Nothing open: '), empty.map(({ tab }, i) => [i > 0 && ', ', h('a', { href: linkTo(tab) }, tab.name)]))];
}

export function home() {
  const f = focus();
  return [h('div', { class: 'home-top' }, f && !f.item.done && !stepsOf(f.item).length ? emptyCard(f) : nextCard(), soon()), work()];
}
