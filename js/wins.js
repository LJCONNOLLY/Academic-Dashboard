// Wins: what got done, big and small. Some are logged by hand. Others log
// themselves when a step, a stage, or a whole item is finished.
import { store } from './store.js';
import { tabFor } from './tabs.js';
import { STAGES, CHAPTER, EDITING, JOB, PROPOSAL, SCHEMA, WIN_AREAS, stepsOf, titleOf } from './model.js';
import { todayISO } from './dates.js';
import { partsOf, partDone, staged, stageOf } from './plan.js';
import { toast } from './ui.js';
import { cheer } from './cheer.js';

export const FILE = 'wins';
export const SMALL = '1', STEP = '2', BIG = '3';
export const allWins = () => store.items(FILE).filter(i => i.type === 'win');
// The newest win, so the timeline can grow its layer in front of you.
export const fresh = { id: null, at: 0 };
const mark = id => { fresh.id = id; fresh.at = performance.now(); };

export function logWin({ title, area = 'writing', size = SMALL, date = todayISO() }) {
  const id = crypto.randomUUID();
  mark(id);
  store.add(FILE, { id, type: 'win', title, area, size, date });
  toast(`Logged: ${title}`, { label: 'Undo', run: () => store.purge(FILE, id) });
  cheer(size, title);
}

/* ---- The one-tap buttons for everyday effort ---- */
const USUAL = [['wrote', 'Wrote', 'writing'], ['read', 'Read', 'exams'], ['revised', 'Revised', 'writing'], ['graded', 'Graded', 'teaching'], ['met', 'Met with someone', 'exams'], ['sent', 'Sent it', 'other'], ['showed-up', 'Showed up on a hard day', 'other']]
  .map(([id, title, area], order) => ({ id: `everyday-${id}`, type: 'winButton', title, area, order }));
const savedButtons = () => store.raw(FILE).some(i => i.type === 'winButton');
export const everyday = () => (savedButtons() ? store.items(FILE).filter(i => i.type === 'winButton') : USUAL).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
// The first change also saves the usual buttons.
export const keepButtons = () => { if (!savedButtons()) store.addMany(FILE, USUAL); };

/* ---- Wins that log themselves ---- */
const AREA_OF = { teaching: 'teaching', center: 'teaching', course: 'exams', dissertation: 'exams', exams: 'exams', articles: 'writing', conferences: 'talks', opportunities: 'talks' };
// type: [field, its choices in order, { choice: [size, words] }]
const STEPS_UP = {
  article: ['stage', STAGES, { Submitted: [BIG, 'Submitted'], Accepted: [BIG, 'Accepted'], Published: [BIG, 'Published'] }],
  chapter: ['status', CHAPTER, { 'With my committee': [STEP, 'Sent to my committee'], Finished: [BIG, 'Finished'] }],
  conference: ['status', PROPOSAL, { 'Submitted, waiting': [STEP, 'Sent a proposal'], Accepted: [BIG, 'Proposal accepted'] }],
  episode: ['status', EDITING, { Recorded: [STEP, 'Recorded'], Released: [BIG, 'Released'] }],
  job: ['status', JOB, { Applied: [STEP, 'Applied'], Interview: [BIG, 'Interview'], Offer: [BIG, 'Offer'] }],
};
const QUIET = new Set(['win', 'winButton', 'tab', 'idea', 'note', 'link', 'checklist', 'repeat', 'session', 'courseInfo', 'question', 'readingList']);
const DONE_SIZE = { task: SMALL, reading: SMALL, readingNote: SMALL, practice: SMALL, exam: BIG, chapter: BIG, project: BIG, dissertation: BIG };

// Everything about an item that counts as a win right now: { key: { title, size, rank } }.
export function achieved(item) {
  const out = {};
  if (!item || item.deletedAt || QUIET.has(item.type)) return out;
  const name = titleOf(item), steps = SCHEMA[item.type]?.noSteps ? [] : stepsOf(item), all = steps.length > 0 && steps.every(s => s.done);
  for (const s of steps) if (s.done) out[`step-${s.id}`] = { title: s.text ? `${s.text} (${name})` : `A step of ${name}`, size: SMALL };
  for (const s of steps) if (staged(s) && s.text) ['Drafted', 'Edited'].slice(0, stageOf(s)).forEach((word, i) => { out[`${i ? 'edit' : 'draft'}-${s.id}`] = { title: `${word}: ${s.text} (${name})`, size: SMALL }; });
  if (all) out.steps = { title: `Finished every step: ${name}`, size: STEP };
  if (!SCHEMA[item.type]?.noSteps) for (const p of partsOf(item)) if (p.id && partDone(p)) out[`part-${p.id}`] = { title: `Finished ${p.name}: ${name}`, size: STEP };
  const up = STEPS_UP[item.type];
  if (up) {
    const [key, order, wins] = up, now = item[key], rank = order.findIndex(o => (Array.isArray(o) ? o[0] : o) === (now ?? ''));
    if (Object.hasOwn(wins, now)) out[now === 'Finished' ? 'finished' : `stage-${now.replace(/\W+/g, '-')}`] = { size: wins[now][0], title: `${wins[now][1]}: ${name}`, rank };
  }
  if (!out.finished && (item.done || item.status === 'Finished')) {
    const size = item.type === 'commitment' && ['Meeting', 'Reminder'].includes(item.kind) ? SMALL : DONE_SIZE[item.type] || STEP;
    // Finishing every step already counted, unless this is a milestone.
    out.finished = { quiet: all && size !== BIG, title: `${item.type === 'article' ? 'Met the deadline' : item.type === 'reading' ? 'Read' : 'Finished'}: ${name}`, size };
  }
  return out;
}

const rankNow = item => { const up = STEPS_UP[item?.type]; return up ? up[1].findIndex(o => (Array.isArray(o) ? o[0] : o) === (item[up[0]] ?? '')) : 0; };
// The same id on every device, so one achievement is never counted twice.
const idFor = (item, key) => `win-${item.id}-${key}`.replace(/--+/g, '-').slice(0, 100).replace(/-$/, '');

// Saves a change to an item, and logs whatever it just achieved.
// quiet: the caller says something kinder itself.
export function change(file, item, patch, { quiet = false } = {}) {
  const before = structuredClone(store.find(file, item.id)), today = todayISO();
  let best = null;
  store.batch(() => {
    store.update(file, item.id, patch);
    const after = store.find(file, item.id), had = achieved(before), has = achieved(after), area = AREA_OF[tabFor(file, item)?.kind] || 'other';
    for (const [key, w] of Object.entries(has)) {
      const id = idFor(item, key), old = store.find(FILE, id);
      const again = key === 'stage-Submitted' && before.stage === 'Revising';
      if (had[key] || w.quiet || (old && !old.deletedAt && !again)) continue;
      const win = { id: again ? idFor(item, `again-${today}`) : id, type: 'win', title: (again ? `Resubmitted: ${titleOf(after)}` : w.title).slice(0, 500), area, size: w.size, date: today, createdAt: `${today}T12:00:00.000Z` };
      store.put(FILE, win.id, { ...win, updatedAt: new Date().toISOString() });
      if (!best || win.size > best.size) best = win;
    }
    // Unchecking takes the win back. Moving on to a later stage does not.
    for (const [key, w] of Object.entries(had)) {
      const id = idFor(item, key), old = store.find(FILE, id);
      if (has[key] || !old || old.deletedAt || old.notes) continue;
      if (w.rank !== undefined && (rankNow(after) >= w.rank || old.date !== today)) continue;
      store.put(FILE, id, null);
    }
    if (best) mark(best.id);
  });
  if (best && !quiet) {
    if (best.size !== SMALL) toast(`Added to your wins: ${best.title}`, { label: 'Undo', run: () => store.put(FILE, best.id, null) });
    // The big celebration is kept for milestones and finished parts.
    if (best.size === BIG) cheer(BIG, best.title);
  }
  return best;
}
// For efforts that are not a change to one field, such as a writing session.
export function alsoWin(item, key, title, area) {
  const id = idFor(item, key), today = todayISO();
  mark(id);
  store.put(FILE, id, { id, type: 'win', title, area, size: SMALL, date: item.date || today, createdAt: `${today}T12:00:00.000Z`, updatedAt: new Date().toISOString() });
}
// Returns a way to bring it back.
export function takeBack(item, key) {
  const id = idFor(item, key), was = store.find(FILE, id);
  if (!was) return null;
  store.put(FILE, id, null);
  return () => store.put(FILE, id, was);
}
export const areaName = a => (WIN_AREAS.find(([v]) => v === a) || WIN_AREAS.at(-1))[1];
