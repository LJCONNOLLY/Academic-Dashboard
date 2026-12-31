// Steps as you see them: the bar at the top, the numbered list, and the
// quieter "Edit steps" view. Checking a step fills its segment and shows the next.
import { store } from './store.js';
import { h, icon, button, card, panel, toast } from './ui.js';
import { formatDate, isDate, todayISO } from './dates.js';
import { SCHEMA, stepsOf, progressOf, titleOf, monthName } from './model.js';
import { linkTo, listField, setDone, addBox, itemRow, pickDate, isPassed, dueText } from './fields.js';
import { partsOf, partDone, currentPart, currentStep, dueOf, dueWords, focus, setFocus, share, projects, projectsIn, projectOf, nextLine } from './plan.js';
import { allTabs } from './tabs.js';
import { change } from './wins.js';
import { cheer } from './cheer.js';
import { STARTERS } from './starters.js';

const redraw = () => store.emit('change', { source: 'action' });
const uid = () => crypto.randomUUID();
const KIND_WORDS = ['One more piece in place.', 'That moved it forward.', 'Good work. That one is behind you.', 'Nicely done.', 'That counts.', 'You kept it moving.'];

/* ---- Checking a step ---- */
const viewing = new Map(); // item id: the part you chose to look at
export function checkStep(file, id, stepId, done = true) {
  const item = store.find(file, id), key = (item.steps || []).some(s => s.id === stepId) ? 'steps' : 'checks';
  // Checking a step checks its substeps. Undo puts them back as they were.
  const before = item[key].find(s => s.id === stepId)?.subs;
  const patch = d => ({ [key]: store.find(file, id)[key].map(s => (s.id === stepId ? { ...s, done: d, ...(s.subs ? { subs: d ? s.subs.map(x => ({ ...x, done: true })) : done ? before : s.subs.map((x, i) => (i === s.subs.length - 1 ? { ...x, done: false } : x)) } : {}) } : s)) });
  // Stays with this project from now on, even once its last step is done.
  const f = focus();
  if (done && f?.item.id === id && !f.chosen) setFocus(id);
  const part = partsOf(item).find(p => p.steps.some(s => s.id === stepId));
  if (done) viewing.delete(id);
  change(file, item, patch(done), { quiet: true });
  if (!done) { toast('Unchecked. It is back in your steps.'); return; }
  const now = store.find(file, id), next = currentStep(now), parts = partsOf(now), over = partDone(parts.find(p => p.id === part.id));
  const undo = { label: 'Undo', run: () => { viewing.delete(id); change(file, store.find(file, id), patch(false), { quiet: true }); } };
  const name = part.name && part.id ? part.name : titleOf(now);
  if (over) {
    cheer('3', `${name}: every step is done.`);
    toast(next ? `${name} is finished. Next part: ${currentPart(now).name}.` : `Every step of ${titleOf(now)} is done.`, undo);
  } else toast(`${KIND_WORDS[(stepsOf(now).filter(s => s.done).length + stepId.charCodeAt(0)) % KIND_WORDS.length]}${next?.text ? ` Next: ${next.text}` : ''}`, undo);
}

// Finishing the last substep finishes the step.
function checkSub(file, id, stepId, subId, done) {
  const item = store.find(file, id), key = (item.steps || []).some(s => s.id === stepId) ? 'steps' : 'checks', step = item[key].find(s => s.id === stepId);
  const put = (d, over) => change(file, store.find(file, id), { [key]: store.find(file, id)[key].map(s => (s.id === stepId ? { ...s, ...over, subs: s.subs.map(x => (x.id === subId ? { ...x, done: d } : x)) } : s)) }, { quiet: true });
  if (done && !step.done && step.subs.every(x => x.done || x.id === subId)) { checkStep(file, id, stepId); return; }
  put(done, done ? {} : { done: false });
  const left = step.subs.filter(x => !x.done && x.id !== subId).length;
  toast(done ? `Good. ${left} smaller ${left === 1 ? 'step' : 'steps'} left in this one.` : 'Unchecked. It is back on your list.', done ? { label: 'Undo', run: () => put(false) } : undefined);
}

/* ---- The timeline at the top of every page ---- */
// Slides from where it was to where it is now.
const places = new Map();
function slide(el, prop, key, to) {
  const from = places.get(key) ?? to;
  places.set(key, to);
  el.style[prop] = `${from}%`;
  if (from !== to) requestAnimationFrame(() => requestAnimationFrame(() => { el.style[prop] = `${to}%`; }));
  return el;
}
export function rail(key, item) {
  const p = progressOf(item), now = currentStep(item);
  return h('span', { class: 'cat-bar' }, h('span', { class: 'meter', 'aria-hidden': 'true' }, slide(h('span', { class: 'fill' }), 'width', `${key}-${item.id}`, p ? (p.done + share(now)) / p.total * 100 : 0)), h('span', { class: 'cat-count' }, p ? `${p.done} of ${p.total} steps` : 'No steps yet'));
}
export function focusMenu(id, label = 'Focus project') {
  const f = focus(), all = projects(), list = f && !all.some(p => p.item.id === f.item.id) ? [f, ...all] : all;
  if (!list.length) return null;
  const groups = allTabs().map(t => [t, list.filter(p => p.tab?.id === t.id)]).filter(([, l]) => l.length);
  return h('div', { class: 'focus-menu' }, h('label', { for: id }, label), h('select', { id, 'data-keep': id, onchange: e => { setFocus(e.target.value); toast('This is your focus now.'); } },
    groups.map(([t, l]) => h('optgroup', { label: t.name }, l.map(p => h('option', { value: p.item.id, selected: p.item.id === f?.item.id }, titleOf(p.item)))))));
}
export function track(x, { own, date }) {
  if (!x) return h('section', { class: 'track', 'aria-label': 'Progress' }, h('p', {}, 'Your progress will show here once you have a project with steps.'));
  const { file, item, tab } = x, parts = partsOf(item), part = currentPart(item), steps = part.steps, p = progressOf({ steps }), next = currentStep(item), mine = focus()?.item.id === item.id, due = dueOf(item);
  const at = next ? steps.indexOf(next) : -1, place = at < 0 ? 100 : Math.min(99, (at + .5 + share(next)) / steps.length * 100), id = `${item.id}-${part.id}`;
  const count = p ? `${p.done} of ${p.total} ${p.total === 1 ? 'step' : 'steps'} done` : 'No steps yet';
  const flag = h('span', { class: next ? 'here' : 'here made-it' }, next ? 'You are here' : 'All done');
  slide(flag, 'left', `flag-${id}`, place);
  const inner = h('div', { class: steps.length > 7 ? 'way-in many' : 'way-in' }); inner.style.minWidth = `${steps.length * 32}px`;
  const stop = (s, i) => h('li', { class: `stop${s.done ? ' filled' : s === next ? ' now' : ''}` },
    h('button', { type: 'button', role: 'checkbox', class: 'stop-btn', 'aria-checked': String(!!s.done), 'aria-label': `Check off step ${i + 1}: ${s.text || 'untitled'}`, title: s.text || 'Untitled step', 'data-keep': `stop-${s.id}`, onclick: () => checkStep(file, item.id, s.id, !s.done) }, s.done ? icon('check') : String(i + 1)),
    h('span', { class: 'stop-name', 'aria-hidden': 'true' }, s.text || 'Untitled step'));
  return h('section', { class: 'track', 'aria-label': `Progress: ${titleOf(item)}` },
    h('div', { class: 'track-head' },
      h('div', { class: 'track-name' }, own ? h('a', { class: 'title', href: linkTo(tab, item), 'data-keep': 'track-name' }, titleOf(item)) : focusMenu('focus-pick'),
        part.name && h('span', { class: 'track-part' }, part.id ? `Part ${parts.findIndex(q => q.id === part.id) + 1} of ${parts.length}: ${part.name}` : part.name)),
      h('div', { class: 'track-facts' }, h('strong', { class: 'track-count' }, count), dueWords(item) && h('span', { class: 'track-due' }, dueWords(item)), date && due?.passed && h('span', { class: 'track-due' }, pickDate(file, item)),
        own && !item.done && (mine ? h('span', { class: 'tag track-mine' }, icon('star'), 'Your focus') : button('Make this my focus', () => { setFocus(item.id); toast('This is your focus now.'); }, { class: 'btn btn-plain track-mine', 'data-keep': 'make-focus' })))),
    p ? (inner.append(flag, h('div', { class: 'rail', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': p.total, 'aria-valuenow': p.done, 'aria-label': `${part.name || titleOf(item)}`, 'aria-valuetext': `${count}.${next ? ` You are here: step ${at + 1}, ${next.text || 'untitled'}.` : ''}` }, slide(h('span', { class: 'rail-fill' }), 'width', `rail-${id}`, place)), h('ol', { class: 'stops' }, steps.map(stop))), h('div', { class: 'way' }, inner))
      : h('div', { class: 'rail none' }),
    h('p', { class: 'track-now' }, next ? [h('strong', {}, 'Now: '), next.text || 'Untitled step'] : p ? 'Every step is done.' : h('a', { href: linkTo(tab, item) }, 'Add the first step')));
}

/* ---- The first step, or one more ---- */
const adding = new Set();
export function firstStep(file, item) {
  const more = stepsOf(item).length > 0, id = `qa-step-${item.id}`, starter = STARTERS[item.type];
  const input = h('input', { id, 'data-keep': id, autocomplete: 'off', maxlength: 500, required: true, 'aria-describedby': more ? null : `${id}-hint` });
  return h('div', { class: 'first-step' }, h('form', { class: 'quick', onsubmit: e => {
    e.preventDefault();
    const text = input.value.trim(), now = store.find(file, item.id);
    if (!text) return;
    input.value = ''; adding.add(item.id);
    store.update(file, item.id, { steps: [...(now.steps || []), { id: uid(), text, due: '', done: false, ...((now.parts || []).length ? { part: now.parts.at(-1).id } : {}) }] });
  } }, h('div', { class: 'grow' }, h('label', { for: id }, more ? 'What comes after that?' : 'What is the first step?'), input), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add step')),
  !more && h('p', { class: 'small', id: `${id}-hint` }, 'Small is good. Pick something you could do in 25 minutes.'),
  h('div', { class: 'row' }, more && button('Done adding', () => { adding.delete(item.id); redraw(); }, { 'data-keep': 'done-adding' }),
    !more && starter && button('Use a starter list', () => {
      store.update(file, item.id, { steps: starter.map(text => ({ id: uid(), text, due: '', done: false })) });
      toast('Starter steps added. Change them however you like.', { label: 'Undo', run: () => store.update(file, item.id, { steps: item.steps || [] }) });
    }, { 'data-keep': 'starter' })));
}
// Older "Next step" notes are kept as they are, and can become a step.
function oldNext(file, item) {
  const text = item.nextStep;
  if (!text || item.done || stepsOf(item).some(s => s.text === text)) return null;
  return h('div', { class: 'notice calm' }, h('p', { class: 'grow' }, h('strong', {}, 'Your earlier note: '), text), button('Make this a step', () => {
    const now = store.find(file, item.id), steps = [...(now.steps || [])], part = currentPart(now), first = steps.findIndex(s => !s.done && (s.part || '') === part.id);
    steps.splice(first < 0 ? steps.length : first, 0, { id: uid(), text, due: '', done: false, ...(part.id ? { part: part.id } : {}) });
    store.update(file, item.id, { steps });
    toast('Added as your next step. The note is still in Details.', { label: 'Undo', run: () => store.update(file, item.id, { steps: now.steps || [] }) });
  }, { 'data-keep': 'note-step' }));
}

/* ---- The numbered list ---- */
const editing = new Set(), showing = new Set(), lastStep = new Map();
let asking = '';
export function subList(file, item, s) {
  const id = `qa-sub-${s.id}`, input = asking === s.id && h('input', { id, 'data-keep': id, autocomplete: 'off', maxlength: 300, required: true });
  if (!s.subs?.length && !input) return null;
  return h('div', { class: 'subs' }, s.subs?.length > 0 && h('ul', {}, s.subs.map(x => h('li', { class: x.done ? 'sub step-done' : 'sub' }, h('label', { class: 'step-line' }, h('input', { type: 'checkbox', checked: !!x.done, 'data-keep': `sub-${x.id}`, 'aria-label': `Complete substep: ${x.text}`, onchange: e => checkSub(file, item.id, s.id, x.id, e.target.checked) }), h('span', { class: 'step-words' }, x.text))))),
    input && h('form', { class: 'quick', onsubmit: e => {
      e.preventDefault();
      const text = input.value.trim(), now = store.find(file, item.id), key = (now.steps || []).some(x => x.id === s.id) ? 'steps' : 'checks';
      if (!text) return;
      input.value = '';
      store.update(file, item.id, { [key]: now[key].map(x => (x.id === s.id ? { ...x, subs: [...(x.subs || []), { id: uid(), text, done: false }] } : x)) });
    } }, h('div', { class: 'grow' }, h('label', { for: id }, `Substep of "${s.text || 'this step'}"`), input), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'), button('Done adding', () => { asking = ''; redraw(); }, { 'data-keep': 'sub-done' })));
}
function row(file, item, s, n, now) {
  const words = h('span', { class: 'step-words' }, s.text || 'Untitled step'), passed = !s.done && isDate(s.due) && s.due < todayISO();
  return h('li', { class: `step${now ? ' step-now' : s.done ? ' step-done' : ''}${now && lastStep.has(item.id) && lastStep.get(item.id) !== s.id ? ' arrive' : ''}`, 'aria-current': now ? 'step' : null },
    h('label', { class: 'step-line' }, h('input', { type: 'checkbox', checked: !!s.done, 'data-keep': `step-${s.id}`, 'aria-label': `Complete: ${s.text || 'step'}`, onchange: e => {
      const done = e.target.checked;
      checkStep(file, item.id, s.id, done);
      // The finished step is tucked away, so the keyboard moves on to the next one.
      if (done && (document.activeElement === document.body || !document.activeElement)) ['.step-now input', '[data-keep="finish"]', '[data-keep="edit-steps"]'].map(q => document.querySelector(q)).find(Boolean)?.focus({ preventScroll: true });
    } }), h('span', { class: 'step-number', 'aria-hidden': 'true' }, String(n)), words),
    isDate(s.due) && !s.done && h('span', { class: 'step-date' }, passed ? `Was planned for ${formatDate(s.due, { month: 'short', day: 'numeric' })}` : formatDate(s.due, { weekday: 'short', month: 'short', day: 'numeric' }), passed && pickDate(file, item, s)),
    !s.done && asking !== s.id && h('button', { type: 'button', class: 'add-sub', 'data-keep': `add-sub-${s.id}`, 'aria-label': `Add a substep to: ${s.text || 'this step'}`, onclick: () => { asking = s.id; redraw(); document.getElementById(`qa-sub-${s.id}`)?.focus(); } }, icon('plus'), 'Substep'),
    subList(file, item, s));
}
// The whole checklist of one project, finished steps included.
export function checklist(file, item) {
  const now = currentStep(item), id = `qa-todo-${item.id}`, input = h('input', { id, 'data-keep': id, autocomplete: 'off', maxlength: 500, required: true });
  const out = h('div', { class: 'checklist' }, partsOf(item).map(p => [p.name && h('h4', {}, p.name), p.steps.length > 0 && h('ol', { class: 'steps' }, p.steps.map((s, i) => row(file, item, s, i + 1, s === now)))]),
    h('form', { class: 'quick', onsubmit: e => {
      e.preventDefault();
      const text = input.value.trim(), it = store.find(file, item.id);
      if (!text) return;
      input.value = '';
      store.update(file, item.id, { steps: [...(it.steps || []), { id: uid(), text, due: '', done: false, ...((it.parts || []).length ? { part: it.parts.at(-1).id } : {}) }] });
    } }, h('div', { class: 'grow' }, h('label', { for: id }, stepsOf(item).length ? 'Add a step' : 'What is the first step?'), input), h('button', { class: 'btn btn-main', type: 'submit', 'aria-label': `Add step to ${titleOf(item)}` }, 'Add')));
  lastStep.set(item.id, now?.id);
  return out;
}
export function stepsCard(file, item, title = 'Steps') {
  const parts = partsOf(item), part = parts.find(p => p.id === viewing.get(item.id)) || currentPart(item), all = progressOf(item), p = progressOf({ steps: part.steps });
  if (editing.has(item.id)) return editor(file, item);
  const now = currentStep(item), open = part.steps.filter(s => !s.done), closed = part.steps.filter(s => s.done), show = showing.has(item.id), number = s => part.steps.indexOf(s) + 1;
  const out = card(null,
    h('div', { class: 'widget-head' }, h('h2', {}, part.name || title),
      all && button('Edit steps', () => { editing.add(item.id); adding.delete(item.id); redraw(); }, { name: 'pen', 'data-keep': 'edit-steps' })),
    parts.length > 1 && h('div', { class: 'part-pick' }, h('label', { for: 'part-pick' }, 'Part'), h('select', { id: 'part-pick', 'data-keep': 'part-pick', onchange: e => { viewing.set(item.id, e.target.value); redraw(); } },
      parts.map(x => { const q = progressOf({ steps: x.steps }); return h('option', { value: x.id, selected: x.id === part.id }, `${x.name} (${q.done} of ${q.total})`); }))),
    oldNext(file, item),
    closed.length > 0 && button(show ? 'Hide finished steps' : `Show finished steps (${closed.length})`, () => { showing[show ? 'delete' : 'add'](item.id); redraw(); }, { class: 'btn btn-plain btn-quiet', 'aria-expanded': String(show), 'data-keep': 'finished-steps' }),
    show && closed.length > 0 && h('ol', { class: 'steps' }, closed.map(s => row(file, item, s, number(s), false))),
    open.length > 0 && h('ol', { class: 'steps' }, open.map(s => row(file, item, s, number(s), s === now))),
    all && all.done === all.total && !item.done && h('div', { class: 'notice calm' }, icon('check'), h('p', { class: 'grow' }, 'Every step is done.'), button('Mark complete', () => setDone(file, item, true), { kind: 'main', 'data-keep': 'finish' })),
    p && open.length === 0 && all.done < all.total && h('p', { class: 'small' }, 'This part is finished.'),
    (!all || adding.has(item.id)) && !item.done && firstStep(file, item));
  lastStep.set(item.id, now?.id);
  return out;
}

/* ---- Edit steps: text boxes, dates, order, and parts ---- */
function editor(file, item) {
  const parts = item.parts || [], ids = new Set(parts.map(p => p.id)), fresh = () => store.find(file, item.id), has = parts.length > 0;
  const columns = [{ key: 'text', label: 'What needs to get done', type: 'area', rows: 1 }, { key: 'due', label: 'Date, optional', type: 'date' }, ...(has ? [{ key: 'part', label: 'Part', type: 'select', options: [['', 'No part'], ...parts.map(p => [p.id, p.text || 'Untitled part'])] }] : [])];
  const list = (id, where) => listField(file, item, { key: 'steps', type: 'list', noun: 'step', enter: true, move: true, className: 'edit-steps', columns, where, slot: `steps${id && `-${id}`}`, make: { done: false, ...(id ? { part: id } : {}) } });
  const setParts = (next, quiet) => store.update(file, item.id, { parts: next }, { quiet });
  const name = h('input', { id: 'qa-part', 'data-keep': 'qa-part', autocomplete: 'off', maxlength: 120, required: true });
  const loose = (item.steps || []).some(s => !ids.has(s.part));
  return card(null,
    h('div', { class: 'widget-head' }, h('h2', {}, 'Edit steps'), button('Done editing', () => { editing.delete(item.id); redraw(); }, { kind: 'main', 'data-keep': 'edit-steps' })),
    (loose || !has) && [has && h('h3', {}, 'Steps without a part'), list('', s => !ids.has(s.part))],
    parts.map((p, n) => h('section', { class: 'part-edit' }, h('div', { class: 'part-head' },
      h('div', { class: 'grow' }, h('label', { for: `part-${p.id}` }, `Name of part ${n + 1}`), h('input', { id: `part-${p.id}`, 'data-keep': `part-${p.id}`, autocomplete: 'off', maxlength: 120, value: p.text || '', oninput: e => setParts(fresh().parts.map(q => (q.id === p.id ? { ...q, text: e.target.value } : q)), true) })),
      n > 0 && h('button', { type: 'button', class: 'icon-btn up', 'aria-label': `Move ${p.text || 'this part'} up`, 'data-keep': `part-${p.id}-up`, onclick: () => { const l = [...fresh().parts]; [l[n - 1], l[n]] = [l[n], l[n - 1]]; setParts(l); } }, icon('collapse')),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove the part ${p.text || 'without a name'}, keep its steps`, onclick: () => {
        const was = { parts: fresh().parts, steps: fresh().steps || [] };
        store.update(file, item.id, { parts: was.parts.filter(q => q.id !== p.id), steps: was.steps.map(s => (s.part === p.id ? { ...s, part: '' } : s)) });
        toast('Part removed. Its steps are still here.', { label: 'Undo', run: () => store.update(file, item.id, was) });
      } }, icon('close'))), list(p.id, s => s.part === p.id))),
    (item.checks || []).length > 0 && listField(file, item, { key: 'checks', type: 'list', label: SCHEMA[item.type]?.checksTitle || 'Checklist', noun: 'item', enter: true, move: true, className: 'edit-steps', columns: [{ key: 'text', label: 'What needs to get done' }], make: { done: false } }),
    ['steps', 'checks'].flatMap(key => (item[key] || []).filter(s => s.subs?.length).map(s => {
      const set = (subs, quiet) => store.update(file, item.id, { [key]: fresh()[key].map(x => (x.id === s.id ? { ...x, subs } : x)) }, { quiet }), subs = () => fresh()[key].find(x => x.id === s.id).subs;
      return h('section', { class: 'part-edit' }, h('h3', {}, `Substeps of "${s.text || 'untitled step'}"`), s.subs.map((x, i) => h('div', { class: 'part-head' }, h('input', { class: 'grow', id: `subtext-${x.id}`, 'data-keep': `subtext-${x.id}`, 'aria-label': `Substep ${i + 1}`, maxlength: 300, autocomplete: 'off', value: x.text, oninput: e => set(subs().map(y => (y.id === x.id ? { ...y, text: e.target.value } : y)), true) }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove substep: ${x.text}`, onclick: () => { const was = subs(); set(was.filter(y => y.id !== x.id)); toast('Substep removed.', { label: 'Undo', run: () => set(was) }); } }, icon('close')))));
    })),
    h('form', { class: 'quick part-new', onsubmit: e => { e.preventDefault(); const text = name.value.trim(); if (!text) return; name.value = ''; setParts([...(fresh().parts || []), { id: uid(), text }]); toast('Part added. Give it some steps.'); } },
      h('div', { class: 'grow' }, h('label', { for: 'qa-part' }, 'New part, such as "Prospectus" or "Chapter 1"'), name), h('button', { class: 'btn btn-plain', type: 'submit' }, 'Add part')));
}

/* ---- Sections that stay closed until you ask ---- */
// Remembers what you opened or closed until the page is reloaded.
const opened = new Map();
export const openDetails = id => opened.set(id, true);
export function closed(key, label, build, start = false) {
  const open = opened.get(key) ?? start;
  opened.set(key, open);
  return [h('div', { class: 'closed' }, h('button', { type: 'button', class: 'btn btn-plain disclose', 'aria-expanded': String(open), 'data-keep': `open-${key}`, onclick: () => { opened.set(key, !open); redraw(); } }, icon('down'), label)),
    ...(open ? [build()].flat(Infinity).filter(Boolean) : [])];
}

/* ---- A category page: overview, the steps of one project, and the rest closed ---- */
export function categoryPage(tab, { overview, noun, plural, start, details }) {
  const main = projectOf(tab), rest = projectsIn(tab).filter(p => p.item.id !== main?.item.id);
  return [panel(tab.name, overview),
    main ? passed(main.file, main.item) : null,
    main ? stepsCard(main.file, main.item, titleOf(main.item) === tab.name || main.item.type === 'dissertation' ? 'Steps' : titleOf(main.item)) : start ? card(`Start with one ${noun}`, addBox(start)) : null,
    rest.length ? card(`Other ${plural} (${rest.length})`, h('ul', { class: 'tasks' }, rest.map(p => itemRow(p.file, p.item, { meta: [dueText(p.item), nextLine(p.item)] })))) : null,
    ...closed(tab.id, 'Details', details, !rest.length && matchMedia('(min-width: 900px)').matches)].filter(Boolean);
}
// Dates that went by are a fact, not a failure.
export function passed(file, item) {
  if (!isPassed(file, item)) return null;
  return h('div', { class: 'notice calm' }, h('p', { class: 'grow' }, `The date for this was ${formatDate(item.due, { weekday: 'long', month: 'long', day: 'numeric' })}. That happens. Pick a new one when you are ready.`), pickDate(file, item));
}
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const countWords = count;
export function overviewOf(item) {
  const noun = (SCHEMA[item.type]?.noun || 'item').replace(/^./, c => c.toUpperCase()), p = progressOf(item), state = item.done ? 'finished' : (item.stage || item.status || '').toLowerCase();
  const place = item.venue || item.institution ? ` for ${item.venue || item.institution}` : item.location ? `, ${item.location}` : '', when = item.done ? '' : dueWords(item).replace(/^./, c => c.toLowerCase()) || (item.approx ? `expected ${monthName(item.approx)}` : '');
  return `${[`${noun}${place}`, state && (item.type === 'conference' ? `proposal ${state}` : state), when, p && `${p.done} of ${count(p.total, 'step', 'steps')} done${item.parts?.length ? ' in all' : ''}`].filter(Boolean).join(', ')}.`;
}
