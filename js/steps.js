// Steps as you see them: the checklist, with the next step marked, and the
// quieter "Edit steps" view. Checking a step moves the bar on its page and on Home.
import { store } from './store.js';
import { h, icon, button, card, panel, toast } from './ui.js';
import { formatDate, isDate, todayISO } from './dates.js';
import { SCHEMA, stepsOf, progressOf, titleOf, monthName, tabOfKind } from './model.js';
import { linkTo, listField, setDone, addBox, itemRow, pickDate, isPassed, dueText } from './fields.js';
import { partsOf, partDone, currentPart, currentStep, dueWords, focus, setFocus, projectsIn, projectOf, nextLine, itemPercent, tabPercent, staged, stageOf, suggested, STAGE_NAMES } from './plan.js';
import { trail, waveBar, wavy } from './wave.js';
import { timer, timerFor, otherTimer, startTimer, clearTimer } from './timer.js';
import { sessionForm } from './dissertation.js';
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

// Finishing the last substep finishes the step, unless it still needs editing.
function checkSub(file, id, stepId, subId, done) {
  const item = store.find(file, id), key = (item.steps || []).some(s => s.id === stepId) ? 'steps' : 'checks', step = item[key].find(s => s.id === stepId);
  const put = (d, over) => change(file, store.find(file, id), { [key]: store.find(file, id)[key].map(s => (s.id === stepId ? { ...s, ...over, subs: s.subs.map(x => (x.id === subId ? { ...x, done: d } : x)) } : s)) }, { quiet: true });
  if (done && !step.done && !staged(step) && step.subs.every(x => x.done || x.id === subId)) { checkStep(file, id, stepId); return; }
  put(done, done ? {} : { done: false });
  const left = step.subs.filter(x => !x.done && x.id !== subId).length;
  toast(done && !left ? 'Good. Every piece of this draft is in place.' : done ? `Good. ${left} smaller ${left === 1 ? 'step' : 'steps'} left in this one.` : 'Unchecked. It is back on your list.', done ? { label: 'Undo', run: () => put(false) } : undefined);
}

/* ---- Draft, edit, finalize ---- */
export function patchStep(file, id, stepId, patch) {
  const item = store.find(file, id), key = (item.steps || []).some(s => s.id === stepId) ? 'steps' : 'checks';
  return { [key]: item[key].map(s => (s.id === stepId ? { ...s, ...patch } : s)) };
}
export function setStage(file, id, stepId, to, more = {}) {
  const step = stepsOf(store.find(file, id)).find(s => s.id === stepId), was = stageOf(step);
  change(file, store.find(file, id), patchStep(file, id, stepId, { ...more, stage: to }), { quiet: true });
  toast(to > was ? `${['Draft', 'Editing'][to - 1]} done. On to ${['', 'editing', 'finalizing'][to]}.` : `Back to ${STAGE_NAMES[to].toLowerCase()}.`, { label: 'Undo', run: () => change(file, store.find(file, id), patchStep(file, id, stepId, { stage: was }), { quiet: true }) });
}
// Without a file it only shows where you are. With one, each stage can be chosen.
export function stageTrack(step, pick) {
  const at = stageOf(step);
  return h('ol', { class: 'stages', 'aria-label': 'Draft, edit, finalize' }, STAGE_NAMES.map((name, i) => {
    const words = i < at ? `${name} done` : i === at ? `${name}: you are here` : name, look = { class: `stage${i < at ? ' stage-over' : ''}`, 'aria-current': i === at ? 'step' : null };
    return h('li', {}, wavy(pick ? h('button', { type: 'button', ...look, 'data-keep': `stage-${step.id}-${i}`, onclick: () => i !== at && pick(i) }, words) : h('span', look, words), { fill: i < at ? '#8C5E49' : i === at ? '#EAD6C9' : '#FFFFFF', seed: name + step.id }));
  }));
}

/* ---- The timer for the step you are on ---- */
// The first two are the main ones; the rest keep it from going stale.
const CHEERS = ['Keep it up. The world needs your work.', 'Keep going. The world needs your work.', 'You are closer than you think.', 'Keep it up. The world needs your work.', 'Someone out there needs to read this.', 'Future you will be so glad you did.'];
const lengths = new Map(); // step: the minutes you chose
export const chooseLength = (stepId, minutes) => lengths.set(stepId, minutes);
function pushButton(file, item, s) {
  const key = `${s.id}-${stageOf(s)}`, minutes = lengths.get(s.id) || suggested(s), again = s.last !== undefined;
  const line = again ? CHEERS[(new Date().getDate() + key.charCodeAt(0)) % CHEERS.length] : 'The world needs your work.';
  return h('div', { class: 'push-wrap' },
    h('div', { class: 'lengths', role: 'group', 'aria-label': 'How many minutes' }, [5, 10, 15, 20, 25, 30].map(m => button(String(m), () => { lengths.set(s.id, m); redraw(); }, { 'aria-pressed': String(m === minutes), 'aria-label': `${m} minutes`, 'data-keep': `length-${m}` })), h('span', { 'aria-hidden': 'true' }, 'minutes')),
    h('button', { type: 'button', class: 'push', 'data-keep': 'next-timer', onclick: () => startTimer('writing', minutes, s.text, { file, id: item.id, step: s.id, from: location.hash }) },
      h('span', {}, line), ' ', h('strong', {}, `Just ${minutes}${again ? ' more' : ''} minutes`)));
}
export function workTimer() {
  const running = timerFor('writing');
  if (running?.work) return card(running.note || 'Your timer', runningTimer(running));
  return running && card(null, timer({ what: 'writing', choices: [25], done: spent => [h('p', {}, `${spent} ${spent === 1 ? 'minute' : 'minutes'} done. Add it to your writing log?`), sessionForm(tabOfKind('dissertation')?.file || 'dissertation', spent, clearTimer, 'home', running.note)] }));
}

const runningTimer = () => timer({ what: 'writing', choices: [25], done: spent => [h('p', {}, `You did ${spent} ${spent === 1 ? 'minute' : 'minutes'}. It is saved as a win.`), button('Say what you got done', () => { location.hash = 'time-up'; }, { kind: 'main', 'data-keep': 'time-up' })] });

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
  if (!text || item.done || stepsOf(item).length) return null;
  return h('div', { class: 'notice calm' }, h('p', { class: 'grow' }, h('strong', {}, 'Your earlier note: '), text), button('Make this a step', () => {
    const now = store.find(file, item.id), steps = [...(now.steps || [])], part = currentPart(now), first = steps.findIndex(s => !s.done && (s.part || '') === part.id);
    steps.splice(first < 0 ? steps.length : first, 0, { id: uid(), text, due: '', done: false, ...(part.id ? { part: part.id } : {}) });
    store.update(file, item.id, { steps });
    toast('Added as your next step. The note is still in Details.', { label: 'Undo', run: () => store.update(file, item.id, { steps: now.steps || [] }) });
  }, { 'data-keep': 'note-step' }));
}

/* ---- The checklist ---- */
const editing = new Set(), lastStep = new Map();
let asking = '', stuck = '';
export const askSmaller = stepId => { asking = stepId; stuck = stepId; lengths.set(stepId, 5); };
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
    } }, h('div', { class: 'grow' }, h('label', { for: id }, stuck === s.id ? 'What is one tiny piece you could do in 5 minutes?' : `Substep of "${s.text || 'this step'}"`), input), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add'), button('Done adding', () => { asking = ''; stuck = ''; redraw(); }, { 'data-keep': 'sub-done' })));
}
const tick = (file, item, s, attrs) => h('input', { type: 'checkbox', checked: !!s.done, 'data-keep': `step-${s.id}`, 'aria-label': `Complete: ${s.text || 'step'}`, ...attrs, onchange: e => {
  const done = e.target.checked;
  checkStep(file, item.id, s.id, done);
  // The keyboard stays with the checklist.
  if (done && (document.activeElement === document.body || !document.activeElement)) ['.step-now input', '[data-keep="finish"]', '[data-keep="edit-steps"]'].map(q => document.querySelector(q)).find(Boolean)?.focus({ preventScroll: true });
} });
const subButton = s => asking !== s.id && h('button', { type: 'button', class: 'add-sub', 'data-keep': `add-sub-${s.id}`, 'aria-label': `Add a substep to: ${s.text || 'this step'}`, onclick: () => { asking = s.id; redraw(); document.getElementById(`qa-sub-${s.id}`)?.focus(); } }, icon('plus'), 'Substep');
const stepDate = (file, item, s) => { const passed = !s.done && isDate(s.due) && s.due < todayISO(); return isDate(s.due) && !s.done && h('span', { class: 'step-date' }, passed ? `Was planned for ${formatDate(s.due, { month: 'short', day: 'numeric' })}` : formatDate(s.due, { weekday: 'short', month: 'short', day: 'numeric' }), passed && pickDate(file, item, s)); };
// One stop on the trail. The next step opens into a box with everything needed to start.
// Substeps of the other steps wait on the to-do list, so there is only one thing to look at.
function stop(file, item, s, i, now) {
  const words = h('span', { class: 'step-words' }, s.text || 'Untitled step'), box = tick(file, item, s, { class: 'stone' }), arrive = now && lastStep.has(item.id) && lastStep.get(item.id) !== s.id;
  const stone = h('span', { class: 'stone-spot' }, box, now && h('span', { class: 'stone-number', 'aria-hidden': 'true' }, i + 1));
  stone.style.setProperty('--sway', Math.sin(i * 1.1).toFixed(2));
  if (!now) return h('li', { class: `step stop${s.done ? ' step-done' : ''}` }, h('label', { class: 'step-line' }, stone, h('span', { class: 'stop-number' }, `${i + 1}.`), words), stepDate(file, item, s));
  const timing = timerFor('writing'), mine = timing?.work?.step === s.id, id = `last-${s.id}`, split = staged(s);
  const last = s.last !== undefined && h('div', { class: 'last-time' }, h('label', { for: id }, 'Last time'), h('textarea', { id, 'data-keep': id, rows: 1, maxlength: 2000, placeholder: 'Where did you leave off?', value: s.last, oninput: e => store.update(file, item.id, patchStep(file, item.id, s.id, { last: e.target.value }), { quiet: true }) }));
  const row = (...kids) => h('div', { class: 'row step-tools' }, kids);
  return h('li', { class: `step stop step-now${arrive ? ' arrive' : ''}`, 'aria-current': 'step' }, stone,
    wavy(h('div', { class: 'now-box' }, h('h3', {}, words), stepDate(file, item, s),
      split && stageTrack(s, to => setStage(file, item.id, s.id, to)), last, subList(file, item, s),
      mine ? [h('p', { class: 'lead' }, 'You are doing it. One small piece at a time.'), runningTimer()] : otherTimer('writing') ? timer({ what: 'writing' }) : !timing && pushButton(file, item, s),
      row(button(split ? 'It is all finished' : 'I finished this', () => checkStep(file, item.id, s.id), { class: 'add-sub', 'data-keep': 'finish-step' }), subButton(s),
        button(split ? 'Make it one checkbox' : 'Add draft, edit, finalize', () => store.update(file, item.id, patchStep(file, item.id, s.id, { stages: split ? 'no' : 'yes' })), { class: 'add-sub', 'data-keep': 'split-step' }))), { fill: '#C5DCEE', seed: s.id }));
}
function row(file, item, s, now) {
  const words = h('span', { class: 'step-words' }, s.text || 'Untitled step');
  const line = h('li', { class: `step${now ? ' step-now' : s.done ? ' step-done' : ''}${now && lastStep.has(item.id) && lastStep.get(item.id) !== s.id ? ' arrive' : ''}`, 'aria-current': now ? 'step' : null },
    h('label', { class: 'step-line' }, tick(file, item, s), words),
    now && h('span', { class: 'step-flag' }, 'Do this next'),
    stepDate(file, item, s), now && subButton(s),
    subList(file, item, s));
  return now ? wavy(line, { fill: '#C5DCEE', seed: s.id }) : line;
}
// The whole checklist of one project, finished steps included.
export function checklist(file, item) {
  const now = currentStep(item), id = `qa-todo-${item.id}`, input = h('input', { id, 'data-keep': id, autocomplete: 'off', maxlength: 500, required: true });
  const out = h('div', { class: 'checklist' }, partsOf(item).map(p => [p.name && h('h4', {}, p.name), p.steps.length > 0 && h('ol', { class: 'steps' }, p.steps.map(s => row(file, item, s, s === now)))]),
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
export function stepsCard(file, item, title = 'Steps', facts = true) {
  const parts = partsOf(item), part = parts.find(p => p.id === viewing.get(item.id)) || currentPart(item), all = progressOf(item), p = progressOf({ steps: part.steps });
  if (editing.has(item.id)) return editor(file, item);
  const now = currentStep(item), many = parts.length > 1, timing = timerFor('writing'), due = dueWords(item);
  // The timer sits in the box of its own step. A timer for something else is shown below.
  const running = timing && !(now && timing.work?.step === now.id && part.steps.includes(now)) && workTimer(), at = part.steps.indexOf(now), walked = at >= 0 ? at : part.steps.filter(s => s.done).length - (part.steps.every(s => s.done) ? 1 : 0);
  const list = part.steps.length > 0 && h('ol', { class: 'steps trail' }, part.steps.map((s, i) => stop(file, item, s, i, s === now)));
  if (list) trail(list, `${item.id}-${part.id}`, walked);
  const out = h('section', { class: 'steps-card full-width' },
    h('div', { class: 'steps-head' }, title && h('h2', {}, title),
      many && h('div', { class: 'part-pick' }, h('label', { for: 'part-pick' }, 'Part'), h('select', { id: 'part-pick', 'data-keep': 'part-pick', onchange: e => { viewing.set(item.id, e.target.value); redraw(); } },
        parts.map(x => { const q = progressOf({ steps: x.steps }); return h('option', { value: x.id, selected: x.id === part.id }, `${x.name} (${q.done} of ${q.total})`); }))),
      facts && (due || (p && !many)) && h('p', { class: 'step-facts' }, [due, p && !many && `${p.done} of ${p.total} ${p.total === 1 ? 'step' : 'steps'} done (${itemPercent(item)}%)`].filter(Boolean).join('. '))),
    oldNext(file, item),
    list,
    all && all.done === all.total && !item.done && h('div', { class: 'notice calm' }, h('p', { class: 'grow' }, 'Every step is done.'), button('Mark complete', () => setDone(file, item, true), { kind: 'main', 'data-keep': 'finish' })),
    p && p.done === p.total && all.done < all.total && h('p', {}, 'This part is finished.'),
    (!all || adding.has(item.id)) && !item.done && firstStep(file, item),
    all && h('div', { class: 'row' }, button('Edit steps', () => { editing.add(item.id); adding.delete(item.id); redraw(); }, { 'data-keep': 'edit-steps' })),
    running);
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
    (item.steps || []).length > 0 && newSub(file, item),
    h('form', { class: 'quick part-new', onsubmit: e => { e.preventDefault(); const text = name.value.trim(); if (!text) return; name.value = ''; setParts([...(fresh().parts || []), { id: uid(), text }]); toast('Part added. Give it some steps.'); } },
      h('div', { class: 'grow' }, h('label', { for: 'qa-part' }, 'New part, such as "Prospectus" or "Chapter 1"'), name), h('button', { class: 'btn btn-plain', type: 'submit' }, 'Add part')));
}

function newSub(file, item) {
  const text = h('input', { id: 'qa-new-sub', 'data-keep': 'qa-new-sub', autocomplete: 'off', maxlength: 300, required: true }), to = h('select', { id: 'qa-sub-of', 'data-keep': 'qa-sub-of' }, item.steps.map(s => h('option', { value: s.id }, s.text || 'Untitled step')));
  return h('form', { class: 'quick part-new', onsubmit: e => {
    e.preventDefault();
    const words = text.value.trim(), now = store.find(file, item.id); if (!words) return;
    text.value = '';
    store.update(file, item.id, { steps: now.steps.map(s => (s.id === to.value ? { ...s, done: false, subs: [...(s.subs || []), { id: uid(), text: words, done: false }] } : s)) });
    toast('Substep added.');
  } }, h('div', { class: 'grow' }, h('label', { for: 'qa-new-sub' }, 'New substep'), text), h('div', { class: 'grow' }, h('label', { for: 'qa-sub-of' }, 'Part of this step'), to), h('button', { class: 'btn btn-plain', type: 'submit' }, 'Add substep'));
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
  return [panel(tab.name, null, !(main && stepsOf(main.item).length) && waveBar(`tab-${tab.id}`, tabPercent(tab), { label: tab.name, tone: 'clay' })),
    main ? passed(main.file, main.item) : null,
    main ? stepsCard(main.file, main.item, titleOf(main.item) === tab.name || main.item.type === 'dissertation' ? '' : titleOf(main.item)) : start ? card(`Start with one ${noun}`, addBox(start)) : null,
    rest.length ? card(`Other ${plural} (${rest.length})`, h('ul', { class: 'tasks' }, rest.map(p => itemRow(p.file, p.item, { meta: [dueText(p.item), nextLine(p.item)] })))) : null,
    ...closed(tab.id, 'Details', () => [overview && h('p', {}, overview), ...[details()].flat(Infinity)])].filter(Boolean);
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
  return `${[`${noun}${place}`, state && (item.type === 'conference' ? `proposal ${state}` : state), when, p && `${p.done} of ${count(p.total, 'step', 'steps')} done${item.parts?.length ? ' in all' : ''} (${itemPercent(item)}%)`].filter(Boolean).join(', ')}.`;
}
