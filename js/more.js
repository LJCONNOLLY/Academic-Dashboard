// The center and its podcast, the job market, ideas, and tabs made in Settings.
import { store } from './store.js';
import { h, button, card, panel, toast, safeLink } from './ui.js';
import { change } from './wins.js';
import { formatDate, isDate } from './dates.js';
import { EDITING, JOB, JOB_CLOSED, movedTo, titleOf } from './model.js';
import { linkTo, listCard, itemRow, tag, dayTag, dueText, byDue, taskCard } from './fields.js';
import { allTabs, tabFor, visibleTabs, NO_TASKS } from './tabs.js';

const pairs = list => list.map(o => (Array.isArray(o) ? o : [o, o]));
const pick = (tab, item, options, label) => h('div', { class: 'decision' }, h('select', { 'data-keep': `st-${item.id}`, 'aria-label': `${label}: ${titleOf(item)}`, onchange: e => change(tab.file, item, { status: e.target.value }) },
  pairs(options).map(([v, l]) => h('option', { value: v, selected: v === (item.status || '') }, l))));
const openFirst = (a, b) => !!a.done - !!b.done || byDue(a, b);

/* ---- The center ---- */
export function center(tab) {
  const all = store.items(tab.file), episodes = all.filter(i => i.type === 'episode'), out = e => e.done || e.status === 'Released';
  const soonest = e => [!e.status && e.start, e.due].filter(isDate).sort()[0] || '9999';
  const row = e => ({ meta: [e.guest && `Guest: ${e.guest}`, e.book && `Book: ${e.book}`, isDate(e.start) && `${e.status ? 'Recorded' : 'Recording'} ${formatDate(e.start)}${e.recordTime ? ', ' + e.recordTime : ''}`, isDate(e.due) && `${e.status === 'Released' ? 'Released' : 'Release'} ${formatDate(e.due)}`, e.nextStep && `Next: ${e.nextStep}`],
    tags: [!out(e) && !e.status && isDate(e.start) && tag('Recording date set', { name: 'mic' }), !out(e) && isDate(e.due) && dayTag(e.due)], after: pick(tab, e, EDITING, 'Editing status') });
  const old = episodes.filter(out).sort((a, b) => (b.due || '').localeCompare(a.due || ''));
  return [panel(tab.name, null),
    listCard(tab, 'Episodes', episodes.filter(e => !out(e)).sort((a, b) => soonest(a).localeCompare(soonest(b))), { type: 'episode', label: 'New episode', empty: 'No episodes in progress.', make: { guest: '', book: '', start: '', due: '', status: '' }, row }),
    listCard(tab, 'Other center projects', all.filter(i => i.type === 'centerProject').sort(openFirst), { type: 'centerProject', label: 'New center project', make: { due: '' },
      row: p => ({ meta: [dueText(p), p.nextStep && `Next: ${p.nextStep}`], tags: [p.status && tag(p.status), !p.done && isDate(p.due) && dayTag(p.due)] }) }),
    taskCard(tab),
    old.length > 0 && listCard(tab, 'Released episodes', old, { row })].filter(Boolean);
}

/* ---- Job market ---- */
const MATERIALS = ['CV', 'Cover letter', 'Research statement', 'Teaching statement', 'Writing sample', 'References'];
export function jobs(tab) {
  const all = store.items(tab.file).filter(i => i.type === 'job'), closed = j => j.done || JOB_CLOSED.includes(j.status), sent = j => ['Applied', 'Interview', 'Offer'].includes(j.status);
  const row = j => ({ meta: [[j.institution, j.location].filter(Boolean).join(', '), j.closes === 'rolling' && !isDate(j.due) ? 'Open until filled' : dueText(j), j.nextStep && `Next: ${j.nextStep}`],
    tags: [!closed(j) && !sent(j) && isDate(j.due) && dayTag(j.due, { committed: j.status === 'Preparing' })],
    after: h('div', {}, pick(tab, j, JOB, 'Status'), safeLink(j.link) && h('a', { class: 'small', href: safeLink(j.link), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open the posting: ${titleOf(j)}` }, 'Open the posting')) });
  const list = want => all.filter(want).sort(byDue), done = list(closed), applied = list(j => sent(j) && !closed(j));
  return [panel(tab.name, null),
    listCard(tab, 'Positions', list(j => !closed(j) && !sent(j)), { type: 'job', label: 'New position', empty: 'No positions yet.', row, intro: 'Deadlines count as commitments once you mark a position Preparing. Each new position starts with a list of common materials you can change.',
      make: { institution: '', due: '', status: '', get checks() { return MATERIALS.map(text => ({ id: crypto.randomUUID(), text, done: false })); } } }),
    applied.length > 0 && listCard(tab, 'Applied', applied, { row }),
    taskCard(tab),
    done.length > 0 && listCard(tab, 'Closed', done, { row })].filter(Boolean);
}

/* ---- Ideas ---- */
// Turns an idea into real work in its tab. The idea stays, marked as used.
function useIdea(file, idea) {
  const tab = allTabs().find(t => t.id === idea.forTab) || allTabs().find(t => t.kind === 'home'), article = tab.kind === 'articles';
  const shared = { title: idea.title, link: idea.link || '', notes: idea.notes || '', due: '', done: false, fromIdea: idea.id };
  const made = store.batch(() => {
    const x = store.add(article ? tab.file : 'tasks', article ? { ...shared, type: 'article', stage: 'Idea' } : { ...shared, type: 'task', tab: tab.id });
    store.update(file, idea.id, { done: true, movedTo: x.id });
    return x;
  });
  toast(article ? 'Added as a new article idea.' : `Added as a task in ${tab.name}.`, { label: 'Open', run: () => { location.hash = linkTo(tab, made); } });
}
const useLabel = idea => (allTabs().find(t => t.id === idea.forTab)?.kind === 'articles' ? 'Make it an article' : 'Make it a task');
export function ideaPage(file, idea) {
  const there = movedTo(idea);
  return [card('Use this idea', there ? h('p', {}, h('a', { href: linkTo(tabFor(there.file, there.item), there.item) }, `Open what it became: ${titleOf(there.item)}`)) : button(useLabel(idea), () => useIdea(file, idea), { kind: 'main' }))];
}
let lastTab = '', show = '';
export function ideas(tab) {
  const places = visibleTabs().filter(t => !NO_TASKS.has(t.kind) && t.kind !== 'ideas'), all = store.items(tab.file).filter(i => i.type === 'idea').sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const nameOf = i => allTabs().find(t => t.id === i.forTab)?.name || 'Home';
  const text = h('textarea', { id: 'qa-idea', 'data-keep': 'qa-idea', rows: 3, required: true, maxlength: 5000, onkeydown: e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.form.requestSubmit(); } } });
  const where = h('select', { id: 'qa-idea-tab', 'data-keep': 'idea-tab', onchange: e => { lastTab = e.target.value; } }, places.map(t => h('option', { value: t.id, selected: t.id === lastTab }, t.name)));
  const used = [...new Set(all.map(i => i.forTab || 'home'))];
  if (show && !used.includes(show)) show = '';
  const mine = all.filter(i => !show || (i.forTab || 'home') === show), fresh = mine.filter(i => !i.done), old = mine.filter(i => i.done);
  const row = i => itemRow(tab.file, i, { tags: [tag(nameOf(i))], after: !i.done && button(useLabel(i), () => useIdea(tab.file, i), { 'data-keep': `use-${i.id}`, 'aria-label': `${useLabel(i)}: ${titleOf(i)}` }) });
  return [panel(tab.name, null),
    card('Capture an idea', h('form', { class: 'quick', onsubmit: e => {
      e.preventDefault(); const title = text.value.trim(); if (!title) return;
      text.value = ''; lastTab = where.value;
      store.add(tab.file, { type: 'idea', title, forTab: where.value, done: false }); toast('Idea saved.'); document.getElementById('qa-idea')?.focus();
    } }, h('div', { class: 'grow full' }, h('label', { for: 'qa-idea' }, 'Your idea'), text), h('div', {}, h('label', { for: 'qa-idea-tab' }, 'Tab it belongs to'), where), h('button', { class: 'btn btn-main', type: 'submit' }, 'Save idea'))),
    card('Ideas', used.length > 1 && h('div', {}, h('label', { for: 'idea-show' }, 'Show ideas for'), h('select', { id: 'idea-show', 'data-keep': 'idea-show', onchange: e => { show = e.target.value; store.emit('change', { source: 'action' }); } },
      h('option', { value: '' }, 'All tabs'), used.map(id => h('option', { value: id, selected: id === show }, nameOf({ forTab: id }))))),
    fresh.length ? h('ul', { class: 'tasks' }, fresh.map(row)) : h('p', { class: 'empty' }, 'No ideas waiting.')),
    old.length > 0 && card('Used or finished', h('ul', { class: 'tasks' }, old.map(row))),
    taskCard(tab)].filter(Boolean);
}

/* ---- Tabs made in Settings: tasks, deadlines, notes, and links ---- */
export function custom(tab) {
  const mine = type => store.items('tasks').filter(i => i.type === type && i.tab === tab.id).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  const dated = mine('task').filter(t => isDate(t.due)).sort(openFirst), make = { tab: tab.id }, box = { ...tab, file: 'tasks' };
  const title = h('input', { id: 'qa-deadline', 'data-keep': 'qa-deadline', required: true, autocomplete: 'off', maxlength: 500 }), due = h('input', { id: 'qa-deadline-date', 'data-keep': 'qa-deadline-date', type: 'date', required: true });
  const name = h('input', { id: 'qa-link', 'data-keep': 'qa-link', autocomplete: 'off', maxlength: 500 }), url = h('input', { id: 'qa-link-url', 'data-keep': 'qa-link-url', type: 'url', required: true, placeholder: 'https://', maxlength: 2000 });
  return [panel(tab.name, null),
    taskCard(tab, 'Tasks', t => !isDate(t.due)),
    card('Deadlines', dated.length ? h('ul', { class: 'tasks' }, dated.map(t => itemRow('tasks', t, { meta: [dueText(t), t.nextStep && `Next: ${t.nextStep}`], tags: [!t.done && dayTag(t.due)] }))) : h('p', { class: 'empty' }, 'None yet.'),
      h('form', { class: 'quick', onsubmit: e => { e.preventDefault(); const text = title.value.trim(), date = due.value; if (!text) return; title.value = due.value = ''; store.add('tasks', { type: 'task', tab: tab.id, title: text, due: date, done: false }); } },
        h('div', { class: 'grow' }, h('label', { for: 'qa-deadline' }, 'New deadline'), title), h('div', {}, h('label', { for: 'qa-deadline-date' }, 'Date'), due), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'))),
    listCard(box, 'Notes', mine('note'), { type: 'note', label: 'New note, by title', make: { ...make, notes: '' }, row: n => ({ meta: [n.notes && n.notes.slice(0, 200) + (n.notes.length > 200 ? '...' : '')] }) }),
    card('Links', mine('link').length ? h('ul', { class: 'tasks' }, mine('link').map(l => itemRow('tasks', l, { after: safeLink(l.link) && h('a', { class: 'btn btn-plain', href: safeLink(l.link), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open link: ${titleOf(l)}` }, 'Open') }))) : h('p', { class: 'empty' }, 'None yet.'),
      h('form', { class: 'quick', onsubmit: e => {
        e.preventDefault(); const link = safeLink(url.value); if (!link) { toast('Links need to start with https://'); return; }
        const text = name.value.trim() || new URL(link).hostname; name.value = url.value = ''; store.add('tasks', { type: 'link', tab: tab.id, title: text, link, done: false });
      } }, h('div', { class: 'grow' }, h('label', { for: 'qa-link-url' }, 'New link'), url), h('div', {}, h('label', { for: 'qa-link' }, 'Name (optional)'), name), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add')))];
}
