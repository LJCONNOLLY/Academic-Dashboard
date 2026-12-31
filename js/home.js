// Home answers one question: what do I do next?
import { h, icon, button, panel } from './ui.js';
import { scene } from './scene.js';
import { todayISO, formatDate, daysBetween } from './dates.js';
import { upcoming, overdue, progressOf, stepsOf, titleOf, tabOfKind } from './model.js';
import { linkTo, addBox, pickDate, setDone } from './fields.js';
import { focus, projectOf, categories, currentPart, currentStep, nextText } from './plan.js';
import { checkStep, firstStep, focusMenu } from './steps.js';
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
  return frame(step.id, 'Do this next', h('p', { class: 'next-step' }, step.text || 'Untitled step'), where,
    h('div', { class: 'row next-row' }, button('Done', () => finishStep(file, item.id, step.id), { kind: 'main', name: 'check', class: 'btn btn-main btn-big', 'data-keep': 'next-done', 'aria-label': `Done: ${step.text || 'this step'}` }),
      !running && button('Start 25 minutes', () => startTimer('writing', 25, step.text), { name: 'clock', class: 'btn btn-plain btn-big', 'data-keep': 'next-timer' })), log);
}
// A project without steps gets the question instead of an empty card.
function emptyCard(f) {
  const { file, item } = f;
  last = `first-${item.id}`;
  return h('section', { class: 'next-card' }, scene(), h('div', { class: 'next-body' }, h('h1', { tabindex: '-1' }, 'Do this next'), h('p', { class: 'next-where' }, titleOf(item)), firstStep(file, item), h('div', { class: 'phone-pick' }, focusMenu('focus-pick-phone'))));
}

/* ---- One calm card for each category ---- */
function category(tab) {
  const p = projectOf(tab), pct = p && progressOf(p.item), next = p && nextText(p.item), fill = h('span', { class: 'fill' });
  fill.style.width = `${pct?.pct || 0}%`;
  return h('li', {}, h('a', { class: 'cat', href: linkTo(tab), 'data-keep': `cat-${tab.id}` },
    h('span', { class: 'cat-name' }, h('span', { class: 'cat-icon' }, icon(tab.icon)), tab.name),
    h('span', { class: 'cat-bar' }, h('span', { class: 'meter', 'aria-hidden': 'true' }, fill), h('span', { class: 'cat-count' }, pct ? `${pct.done} of ${pct.total}` : 'No steps yet')),
    h('span', { class: 'cat-next' }, !p ? 'Add your first project' : next ? [h('strong', {}, 'Next: '), next] : pct ? 'Every step is done' : 'Choose a first step'),
    p && titleOf(p.item) !== tab.name && h('span', { class: 'cat-project' }, titleOf(p.item))));
}

/* ---- One line for the next deadline ---- */
const ahead = n => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
function deadline() {
  const today = todayISO(), next = upcoming(today).find(d => d.kind === 'deadline' && d.committed), mine = focus()?.item.id, late = overdue(today).filter(d => d.item.due === d.date).sort((a, b) => (b.item.id === mine) - (a.item.id === mine));
  return h('div', { class: 'one-line' }, icon('calendar'), h('div', { class: 'grow' },
    h('p', {}, next ? [h('strong', {}, 'Next deadline: '), h('a', { href: linkTo(next.tab, next.item), 'data-keep': 'next-deadline' }, titleOf(next.item)), `, ${formatDate(next.date, { weekday: 'long', month: 'long', day: 'numeric' })}, ${ahead(daysBetween(today, next.date))}.`] : 'No deadlines ahead.'),
    late.length > 0 && h('p', { class: 'late-line' }, h('a', { href: linkTo(late[0].tab, late[0].item) }, titleOf(late[0].item)), ` was due ${formatDate(late[0].date, { month: 'long', day: 'numeric' })}. `, pickDate(late[0].file, late[0].item), late.length > 1 && h('a', { href: '#everything' }, `See ${late.length - 1} more`))));
}

export function home() {
  const f = focus();
  return [f && !f.item.done && !stepsOf(f.item).length ? emptyCard(f) : nextCard(),
    h('section', { class: 'cats-wrap', 'aria-labelledby': 'cats' }, h('h2', { id: 'cats', class: 'sr' }, 'Your categories'), h('ul', { class: 'cats' }, categories().map(category))),
    deadline()];
}
