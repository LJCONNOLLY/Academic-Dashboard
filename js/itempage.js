// The page for one item. Anything with steps shows those first and keeps the rest closed.
import { h, icon, button, panel } from './ui.js';
import { SCHEMA, needs, stepsOf, titleOf, isMonth, monthName } from './model.js';
import { formatDate, isDate } from './dates.js';
import { linkTo, field, setDone, removeWithUndo, togglePriority } from './fields.js';
import { stepsCard, closed, passed, overviewOf } from './steps.js';

export function itemPage(tab, file, item, { extra = [] } = {}) {
  const schema = SCHEMA[item.type] || SCHEMA.task, missing = needs(item), hasSteps = !schema.noSteps, atHome = tab.kind === 'home';
  const finish = () => button(item.done ? 'Completed' : 'Mark complete', () => setDone(file, item, !item.done), { name: 'check', 'aria-pressed': String(!!item.done), 'data-keep': 'done' });
  const manage = first => h('div', { class: 'row' }, first && finish(),
    !schema.plain && button(item.priority ? 'Top priority' : 'Make top priority', () => togglePriority(file, item), { name: 'star', 'aria-pressed': String(!!item.priority), 'data-keep': 'priority' }),
    button('Delete', () => { removeWithUndo(file, item); location.hash = atHome ? 'everything' : linkTo(tab); }, { name: 'trash' }));
  const gaps = missing.length > 0 && h('div', { class: 'notice calm' }, icon('alert'), h('ul', { class: 'grow' }, missing.map(n => h('li', {}, h('strong', {}, `${n.tag}: `), n.text))));
  // Checklists are part of the steps. An old "Next step" note only shows if there is one.
  const cards = () => schema.sections.map(sec => [sec, sec.fields.filter(f => f.key !== 'checks' && (f.key !== 'nextStep' || item.nextStep))]).filter(([, f]) => f.length)
    .map(([sec, list]) => h('section', { class: 'card' }, h('h2', {}, sec.title), h('div', { class: 'fields' }, list.map(f => field(file, item, f)))));
  const top = [h('a', { class: 'back', href: atHome ? '#everything' : linkTo(tab) }, icon('collapse'), `Back to ${atHome ? 'Everything else' : tab.name}`), panel(titleOf(item), hasSteps ? overviewOf(item) : null)];
  if (!hasSteps) return [...top, manage(!schema.plain), gaps, ...extra, ...cards()].filter(Boolean);
  // What you already know about it, to read beside the steps.
  const say = v => (isDate(v) ? formatDate(v, { weekday: 'long', month: 'long', day: 'numeric' }) : isMonth(v) ? monthName(v) : String(v));
  const known = schema.sections.flatMap(s => s.fields).filter(f => !['title', 'nextStep', 'link', 'needsInfo'].includes(f.key) && ['string', 'number'].includes(typeof item[f.key]) && String(item[f.key]).trim());
  const glance = h('section', { class: 'card' }, h('h2', {}, 'At a glance'), known.length > 0 && h('dl', { class: 'glance' }, known.map(f => h('div', {}, h('dt', {}, f.label), h('dd', {}, say(item[f.key]))))),
    gaps, !known.length && !gaps && h('p', {}, 'Dates, notes, and links you add under Details show here.'));
  const atOnce = item.done || !stepsOf(item).length;
  return [...top, passed(file, item), atOnce && h('div', { class: 'row' }, finish()), stepsCard(file, item, schema.stepsTitle), glance,
    ...closed(item.id, missing.length ? `Details (${missing.length} missing)` : 'Details', () => [manage(!atOnce), ...cards(), ...extra])].filter(Boolean);
}
