import { store } from './store.js';
import { nextLine } from './plan.js';
import { h, button, card, panel, dialog, toast } from './ui.js';
import { isDate, todayISO } from './dates.js';
import { DECISIONS, fileOfKind, tabOfKind, movedTo, newChecks, titleOf } from './model.js';
import { linkTo, tag, dayTag, itemRow, dueText, byDue, addBox, taskCard } from './fields.js';
import { tabFor } from './tabs.js';

// After a Yes: offer to start a card where the work will happen.
export async function offerCard(file, o) {
  if (movedTo(o)) return;
  const A = tabOfKind('articles'), C = tabOfKind('conferences');
  const choice = await dialog({
    title: 'Create a card for this?',
    body: h('p', {}, `You marked "${titleOf(o)}" Yes. A new card can carry over its deadline, link, and notes.`),
    actions: [{ label: `Add to ${A.name}`, value: 'article', kind: 'main' }, { label: `Add to ${C.name}`, value: 'conference' }, { label: 'Not now', value: null }],
  });
  if (!choice) return;
  const shared = { type: choice, title: o.title, due: o.due || '', dueTime: o.dueTime || '', approx: o.approx || '', link: o.link || '', needsInfo: o.needsInfo || '', nextStep: o.nextStep || '',
    notes: [o.requirements && `What to send: ${o.requirements}`, o.notes].filter(Boolean).join('\n'), done: false, fromCall: o.id };
  const made = store.add((choice === 'article' ? A : C).file, choice === 'article' ? { ...shared, stage: 'Idea' } : { ...shared, location: o.location || '', status: 'Not submitted yet', checks: newChecks() });
  store.update(file, o.id, { movedTo: made.id });
  toast('Card created.', { label: 'Open', run: () => { location.hash = linkTo(choice === 'article' ? A : C, made); } });
}
export function decide(file, o, decision) {
  store.update(file, o.id, { decision });
  if (decision === 'yes') offerCard(file, { ...o, decision });
}

let filter = 'all';
export function opportunities(tab) {
  const file = fileOfKind('opportunities'), today = todayISO();
  const all = store.items(file).filter(i => i.type === 'opportunity').sort(byDue);
  const archived = o => o.done || (isDate(o.due) && o.due < today);
  const row = o => {
    const id = `dec-${o.id}`, to = movedTo(o);
    return itemRow(file, o, {
      meta: [dueText(o), o.location, o.requirements && `Send: ${o.requirements}`, nextLine(o)],
      tags: [o.kind && tag(o.kind), !archived(o) && isDate(o.due) && o.decision !== 'no' && dayTag(o.due, { committed: o.decision === 'yes' }),
        o.decision !== 'yes' && o.decision !== 'no' && tag('Optional', { kind: 'optional' }),
        to && h('a', { class: 'tag', href: linkTo(tabFor(to.file, to.item), to.item) }, 'Open its card'),
        o.decision === 'yes' && !to && !archived(o) && button('Create a card', () => offerCard(file, o), { 'aria-label': `Create a card for ${titleOf(o)}` })],
      after: h('div', { class: 'decision' }, h('label', { for: id, class: 'small' }, 'Decision'),
        h('select', { id, 'data-keep': id, 'aria-label': `Decision for ${titleOf(o)}`, onchange: e => decide(file, o, e.target.value) }, DECISIONS.map(([v, l]) => h('option', { value: v, selected: v === (o.decision || '') }, l)))),
    });
  };
  const open = all.filter(o => !archived(o)), old = all.filter(archived).reverse();
  const shown = open.filter(o => filter === 'all' || (o.decision || '') === filter);
  return [
    panel(tab.name, null),
    h('div', { class: 'row', role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ...DECISIONS].map(([v, l]) =>
      button(`${l} (${open.filter(o => v === 'all' || (o.decision || '') === v).length})`, () => { filter = v; store.emit('change', { source: 'action' }); }, { 'aria-pressed': String(filter === v), 'data-keep': `filter-${v}` }))),
    card('Open calls', shown.length ? h('ul', { class: 'tasks' }, shown.map(row)) : h('p', { class: 'empty' }, 'Nothing here.'),
      addBox({ label: 'New call or fellowship', make: title => { location.hash = linkTo(tab, store.add(file, { type: 'opportunity', title, due: '', decision: '', done: false })); } })),
    taskCard(tab),
    old.length > 0 && card(null, h('details', {}, h('summary', {}, h('h2', {}, `Archive (${old.length})`)), h('ul', { class: 'tasks' }, old.map(row)))),
  ].filter(Boolean);
}
