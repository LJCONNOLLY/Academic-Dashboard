import { store } from './store.js';
import { h, card, panel } from './ui.js';
import { formatDate, isDate, todayISO } from './dates.js';
import { fileOfKind, newChecks, titleOf } from './model.js';
import { linkTo, tag, dayTag, itemRow, dueText, byDue, addBox, taskCard } from './fields.js';

const when = c => (isDate(c.start) ? `${formatDate(c.start)}${isDate(c.end) && c.end !== c.start ? ' to ' + formatDate(c.end) : ''}` : '');

export function conferences(tab) {
  const file = fileOfKind('conferences'), today = todayISO();
  const all = store.items(file);
  const confs = all.filter(i => i.type === 'conference').sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  const past = c => c.done || (isDate(c.end || c.start) && (c.end || c.start) < today);
  const row = c => {
    const checks = c.checks || [], left = checks.filter(x => !x.done).length;
    return itemRow(file, c, {
      meta: [when(c), c.location, c.nextStep && `Next: ${c.nextStep}`, checks.length > 0 && `Checklists: ${checks.length - left} of ${checks.length} done`],
      tags: [c.status && tag(`Proposal: ${c.status.toLowerCase()}`), !past(c) && isDate(c.start) && c.start >= today && tag(dayText(c.start, today))],
    });
  };
  const jobs = all.filter(i => i.type === 'commitment').sort((a, b) => !!a.done - !!b.done || byDue(a, b));
  const open = confs.filter(c => !past(c)), old = confs.filter(past);
  return [
    panel(tab.name, null),
    card('Conferences', open.length ? h('ul', { class: 'tasks' }, open.map(row)) : h('p', { class: 'empty' }, 'No conferences yet.'),
      addBox({ label: 'New conference', make: title => { location.hash = linkTo(tab, store.add(file, { type: 'conference', title, status: '', checks: newChecks(), done: false })); } })),
    card('Dates, reviewing, and service', jobs.length > 0 && h('ul', { class: 'tasks' }, jobs.map(j => itemRow(file, j, {
      meta: [dueText(j).replace(/^Due /, ['Meeting', 'Reminder'].includes(j.kind) ? '' : 'Due '), j.location, j.nextStep && `Next: ${j.nextStep}`, j.notes],
      tags: [tag(j.kind || 'Deadline'), !j.done && isDate(j.due) && dayTagFor(j, today)],
    }))),
    addBox({ label: 'New date or commitment', make: title => { location.hash = linkTo(tab, store.add(file, { type: 'commitment', kind: 'Deadline', title, due: '', done: false })); } })),
    taskCard(tab),
    old.length > 0 && card('Past', h('ul', { class: 'tasks' }, old.map(row))),
  ].filter(Boolean);
}
const dayText = (d, today) => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return n === 0 ? 'Starts today' : n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`; };
const dayTagFor = (j, today) => (j.kind === 'Meeting' ? j.due >= today && tag(dayText(j.due, today).replace('Starts', 'Meets')) : j.kind === 'Reminder' ? j.due >= today && tag(dayText(j.due, today).replace('Starts ', '').replace(/^./, c => c.toUpperCase())) : dayTag(j.due));
