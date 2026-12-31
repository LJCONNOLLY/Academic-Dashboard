// The page for one item. Anything with steps shows those first and keeps the rest closed.
import { h, icon, button, panel } from './ui.js';
import { SCHEMA, needs, stepsOf, titleOf } from './model.js';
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
  const atOnce = item.done || !stepsOf(item).length;
  return [...top, passed(file, item), atOnce && h('div', { class: 'row' }, finish()), stepsCard(file, item, schema.stepsTitle),
    ...closed(item.id, missing.length ? `Details (${missing.length} missing)` : 'Details', () => [manage(!atOnce), gaps, ...cards(), ...extra])].filter(Boolean);
}
