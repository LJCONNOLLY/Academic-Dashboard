// "Time is up": the minutes are saved as a win right away. Then one messy line
// about what got done, and one tap for where the step stands now.
import { store } from './store.js';
import { h, toast } from './ui.js';
import { stepsOf, tabOfKind } from './model.js';
import { todayISO } from './dates.js';
import { staged, stageOf } from './plan.js';
import { timerFor, clearTimer, onWorkDone } from './timer.js';
import { stageTrack, setStage, patchStep, checkStep, askSmaller } from './steps.js';
import { alsoWin } from './wins.js';
import { cheer } from './cheer.js';
import { wavy } from './wave.js';

export const ROUTE = 'time-up';
const minutesWord = n => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
const logFile = () => tabOfKind('dissertation')?.file || 'dissertation';
// The same id in every open window, so the time is only counted once.
const sessionId = t => `session-${t.startedAt}`;

onWorkDone(t => {
  const id = sessionId(t), at = new Date(t.startedAt), date = todayISO(at);
  if (!store.find(logFile(), id)) {
    store.add(logFile(), { id, type: 'session', date, minutes: t.spent, words: '', note: '', about: t.note, createdAt: at.toISOString() });
    alsoWin({ id, date }, 'session', `Worked for ${minutesWord(t.spent)}: ${t.note}`, 'exams');
  }
  // Opens by itself where you were watching the clock, and never while you are typing.
  const here = document.querySelector('.clock, [data-keep="time-up"]'), typing = document.activeElement?.matches('input:not([type=checkbox]), textarea, select');
  if (here && !typing) location.hash = ROUTE;
  else toast(`You did ${minutesWord(t.spent)}. It is saved as a win.`, { label: 'Say what you got done', run: () => { location.hash = ROUTE; } });
});

const finished = () => { const t = timerFor('writing'); return t?.state === 'finished' && t.work ? t : null; };
export const backTo = () => finished()?.work.from || '#home';
// Goes back first, because clearing the timer forgets where it was started.
export const skip = e => { e.preventDefault(); location.hash = backTo(); if (finished()) clearTimer(); };

const WORDS = [['Still drafting', 'Draft is done', 'Moves you to Edit'], ['Still editing', 'Editing is done', 'Moves you to Finalize'], ['Still finalizing', 'It is final', 'Checks it off']];
export function timeUp() {
  const t = finished();
  if (!t) return [h('header', { class: 'panel' }, h('h1', { tabindex: '-1' }, 'Time is up'), h('p', {}, 'There is no finished timer waiting. Go back and start one whenever you are ready.'))];
  const { file, id, step } = t.work, item = store.find(file, id), s = item && !item.deletedAt && stepsOf(item).find(x => x.id === step && !x.done), split = s && staged(s), at = stageOf(s);
  const note = h('textarea', { id: 'qa-got-done', 'data-keep': 'qa-got-done', rows: 2, maxlength: 2000, placeholder: 'One messy line is plenty.' });
  const save = act => {
    const text = note.value.trim(), from = t.work.from, last = text || s?.last || '';
    if (text && store.find(logFile(), sessionId(t))) store.update(logFile(), sessionId(t), { note: text });
    document.activeElement?.blur();
    location.hash = from; clearTimer();
    if (!s) { toast('Saved. That counts.'); return; }
    if (act === 'next' && split && at < 2) { setStage(file, id, step, at + 1, { last }); cheer('2', ''); return; }
    store.update(file, id, patchStep(file, id, step, { last }));
    if (act === 'next') { checkStep(file, id, step); return; }
    if (act === 'stuck') {
      askSmaller(step); store.emit('change', { source: 'action' });
      toast('Getting stuck is part of it. Pick one tiny piece.');
      setTimeout(() => document.getElementById(`qa-sub-${step}`)?.focus(), 80);
      return;
    }
    toast('Saved. That counts, and your place is kept.'); cheer('1', '');
  };
  const [still, over, then] = split ? WORDS[at] : ['Still working on it', 'I finished it', 'Checks it off'];
  const choice = (act, title, sub, fill) => wavy(h('button', { type: 'button', class: `choice choice-${act}`, 'data-keep': `choice-${act}`, onclick: () => save(act) }, h('strong', {}, title), ' ', h('span', {}, sub)), { fill, seed: act });
  return [h('header', { class: 'panel' }, h('h1', { tabindex: '-1' }, `You did ${minutesWord(t.spent)}!`), h('p', { class: 'lead' }, t.note)),
    split && h('div', { class: 'full-width' }, stageTrack(s)),
    h('div', { class: 'got-done' }, h('label', { for: 'qa-got-done' }, 'What did you get done?'), note),
    h('section', { class: 'where full-width' }, h('h2', {}, s ? 'Where is it now?' : 'All set?'), h('div', { class: s ? 'choices' : 'choices one' },
      choice('still', s ? still : 'Save it', 'Saves your win. Keeps your place.', '#8C5E49'), s && choice('next', over, then, '#EAD6C9'), s && choice('stuck', 'I got stuck', 'Pick a smaller piece', '#C5DCEE')))].filter(Boolean);
}
