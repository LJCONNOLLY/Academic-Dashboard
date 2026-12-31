// One countdown for writing and for exam practice. It keeps going on other tabs
// and after a reload, because it remembers when it ends, not how far it got.
import { store } from './store.js';
import { h, button, toast } from './ui.js';
import { local } from './local.js';

const KEY = 'timer';
let t = local.get(KEY); // { what, ref, minutes, endAt, left, state: running, paused, or finished, spent }
const keep = next => { t = next; if (t) local.set(KEY, t); else local.remove(KEY); store.emit('change', { source: 'action' }); };
const left = () => (t.state === 'running' ? Math.max(0, t.endAt - Date.now()) : t.left);
const clockText = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const finish = () => { const spent = Math.max(1, Math.round((t.minutes * 60000 - left()) / 60000)); keep({ ...t, state: 'finished', spent }); if (t.work) workDone?.(t); };

export const timerFor = (what, ref) => (t && t.what === what && (ref === undefined || t.ref === ref) ? t : null);
export const clearTimer = () => keep(null);
export const otherTimer = what => !!t && t.what !== what;
// work: { file, id, step, from }, the step this time is for and the page it was started on.
export const startTimer = (what, minutes, note = '', work) => keep({ what, minutes, note, work, startedAt: Date.now(), endAt: Date.now() + minutes * 60000, state: 'running' });
let workDone;
export const onWorkDone = run => { workDone = run; };

setInterval(() => {
  if (t?.state !== 'running' || !store.loaded) return;
  if (left() <= 0) { const { what, work } = t; finish(); if (!work) toast(what === 'writing' ? 'Time is up. Add your writing session to the log.' : 'Time is up. Add your practice to the question.'); return; }
  for (const el of document.querySelectorAll('.clock')) el.textContent = clockText(left());
}, 500);

// choices: lengths in minutes. done(minutes): draws the form for saving the result.
export function timer({ what, ref, choices, done }) {
  if (t && !timerFor(what, ref)) {
    return h('div', { class: 'timer' }, h('p', {}, t.state === 'finished' ? 'Another timer has finished and is waiting to be saved.' : 'Another timer is running. One runs at a time.'), button('Stop the other timer', clearTimer));
  }
  if (!t) {
    return h('div', { class: 'timer' }, h('p', { class: 'clock-idle' }, 'Start a timer'), h('div', { class: 'row' }, choices.map((m, i) =>
      button(`${m} minutes`, () => keep({ what, ref, minutes: m, endAt: Date.now() + m * 60000, state: 'running' }), { kind: i ? 'plain' : 'main', name: 'clock', 'data-keep': `t-${m}` }))));
  }
  if (t.state === 'finished') return h('div', { class: 'timer' }, done(t.spent));
  const running = t.state === 'running';
  return h('div', { class: 'timer' }, h('p', { class: 'clock', role: 'timer' }, clockText(left())),
    h('div', { class: 'row' },
      button(running ? 'Pause' : 'Keep going', () => keep(running ? { ...t, left: left(), state: 'paused' } : { ...t, endAt: Date.now() + t.left, state: 'running' }), { kind: 'main', 'data-keep': 't-pause' }),
      button('Finish early', finish), button('Cancel', clearTimer)));
}
