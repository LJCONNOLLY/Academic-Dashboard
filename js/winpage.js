// The Wins tab, and the smaller version of it on Home.
import { store } from './store.js';
import { h, icon, button, card, panel, toast } from './ui.js';
import { todayISO, formatDate, isDate } from './dates.js';
import { allDates, titleOf, WIN_AREAS, WIN_SIZES, AREA_COLORS } from './model.js';
import { linkTo, removeWithUndo } from './fields.js';
import { FILE, STEP, BIG, SMALL, allWins, logWin, everyday, keepButtons, areaName } from './wins.js';
import { timeline } from './timeline.js';

// The dashboard starts in 2027. Anything logged before that counts toward it.
const FIRST = 2027;
let year = null, size = SMALL, editing = false, showAll = false;
const redraw = () => store.emit('change', { source: 'action' });
const thisYear = today => Math.max(FIRST, Number(today.slice(0, 4)));
const dated = w => (isDate(w.date) ? w.date : String(w.createdAt || '').slice(0, 10));
function winsOf(y) {
  return allWins().map(w => ({ ...w, title: titleOf(w), date: dated(w) })).filter(w => isDate(w.date) && (Number(w.date.slice(0, 4)) === y || (y === FIRST && w.date < `${FIRST}-01-01`)));
}
const newest = (a, b) => b.date.localeCompare(a.date) || (b.updatedAt || '').localeCompare(a.updatedAt || '');
// Real dates ahead, one pot each. Small tasks and calls you have not said yes to stay off.
function ahead(y, today) {
  const seen = new Set();
  return allDates().filter(d => d.date >= today && Number(d.date.slice(0, 4)) === y && d.committed && d.item.type !== 'task' && (d.kind === 'deadline' || ['conference', 'committee'].includes(d.item.type)))
    .filter(d => !seen.has(d.item.id) && seen.add(d.item.id))
    .map(d => ({ key: `${d.item.id}-ahead`, d: d.date, t: titleOf(d.item), when: `${d.what === 'Due' ? '' : `${d.what} `}${formatDate(d.date, { month: 'short', day: 'numeric' })}`, href: linkTo(d.tab, d.item) }));
}
// A colored dot. The type is always written out too.
const dot = area => { const i = h('i', { class: 'win-dot', 'aria-hidden': 'true' }); if (area) i.style.background = AREA_COLORS[area] || AREA_COLORS.other; else i.classList.add('dashed'); return i; };
const sizes = size => WIN_SIZES.find(([v]) => v === size)?.[1] || WIN_SIZES[0][1];

const taps = () => h('div', { class: 'taps', role: 'group', 'aria-label': 'Everyday wins' }, everyday().map(b =>
  button(titleOf(b), () => logWin({ title: titleOf(b), area: b.area, size: SMALL }), { name: 'plus', 'data-keep': `tap-${b.id}`, 'aria-label': `Log a win: ${titleOf(b)}` })));

const options = (list, now) => list.map(([v, l]) => h('option', { value: v, selected: v === now }, l));
function logForm(full) {
  const title = h('input', { id: 'qa-win', 'data-keep': 'qa-win', autocomplete: 'off', maxlength: 300, required: true });
  const area = h('select', { id: 'qa-win-area', 'data-keep': 'qa-win-area' }, options(WIN_AREAS, 'writing'));
  const date = full && h('input', { id: 'qa-win-date', 'data-keep': 'qa-win-date', type: 'date', value: todayISO(), min: '2000-01-01', max: todayISO() });
  return h('form', { class: 'quick', 'aria-label': 'Log a win', onsubmit: e => {
    e.preventDefault();
    const text = title.value.trim(), day = date && isDate(date.value) ? date.value : todayISO(), big = size;
    if (!text) return;
    title.value = ''; if (date) date.value = todayISO();
    size = SMALL;
    if (date) year = Math.max(FIRST, Number(day.slice(0, 4)));
    logWin({ title: text, area: area.value, size: big, date: day });
    if (big === BIG) document.querySelector('.timeline-art')?.scrollIntoView({ block: 'nearest' });
  } },
  h('div', { class: 'grow' }, h('label', { for: 'qa-win' }, full ? 'What did you get done?' : 'Something else'), title),
  h('div', {}, h('label', { for: 'qa-win-area' }, 'Type'), area),
  date && h('div', {}, h('label', { for: 'qa-win-date' }, 'Date'), date),
  h('fieldset', { class: 'sizes' }, h('legend', {}, 'How big?'), WIN_SIZES.map(([v, l]) => button(l, e => { size = v; for (const b of e.currentTarget.parentElement.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === e.currentTarget)); }, { 'aria-pressed': String(v === size), 'data-keep': `size-${v}` }))),
  h('button', { class: 'btn btn-main', type: 'submit' }, 'Log it'));
}

/* ---- Home ---- */
export function winsCard(tab, today = todayISO()) {
  const y = thisYear(today), mine = winsOf(y);
  return h('section', { class: 'card wins-card' },
    h('div', { class: 'widget-head' }, h('h2', {}, 'What did you get done today?'), h('a', { href: linkTo(tab), 'data-keep': 'all-wins' }, 'All wins')),
    taps(), logForm(false), h('a', { class: 'btn btn-plain phone-more', href: linkTo(tab) }, 'Log something bigger'), timeline({ year: y, wins: mine, goals: ahead(y, today), today, small: true }));
}

/* ---- Changing the everyday buttons ---- */
function editor() {
  const list = everyday(), save = (b, patch, quiet) => { keepButtons(); store.update(FILE, b.id, patch, { quiet }); };
  return h('div', { class: 'import' }, h('h3', {}, 'Your everyday buttons'),
    h('ul', { class: 'tasks' }, list.map((b, n) => h('li', { class: 'task tap-row' },
      h('div', { class: 'grow' }, h('label', { class: 'sr', for: `tap-${b.id}-name` }, `Name of button ${n + 1}`), h('input', { id: `tap-${b.id}-name`, 'data-keep': `tap-${b.id}-name`, autocomplete: 'off', maxlength: 60, value: b.title, oninput: e => save(b, { title: e.target.value }, true) })),
      h('div', {}, h('label', { class: 'sr', for: `tap-${b.id}-area` }, `Type of button ${n + 1}`), h('select', { id: `tap-${b.id}-area`, 'data-keep': `tap-${b.id}-area`, onchange: e => save(b, { area: e.target.value }) }, options(WIN_AREAS, b.area))),
      h('button', { type: 'button', class: 'icon-btn up', disabled: n === 0, 'aria-label': `Move ${titleOf(b)} up`, 'data-keep': `tap-${b.id}-up`, onclick: () => { keepButtons(); const order = [...list]; [order[n - 1], order[n]] = [order[n], order[n - 1]]; store.batch(() => order.forEach((x, i) => store.update(FILE, x.id, { order: i }))); } }, icon('collapse')),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete the button: ${titleOf(b)}`, onclick: () => { keepButtons(); removeWithUndo(FILE, b); } }, icon('trash'))))),
    h('form', { class: 'quick', onsubmit: e => {
      e.preventDefault();
      const box = e.currentTarget.querySelector('input'), title = box.value.trim();
      if (!title) return;
      box.value = ''; keepButtons();
      store.add(FILE, { type: 'winButton', title, area: 'other', order: list.length });
      toast('Button added.');
    } }, h('div', { class: 'grow' }, h('label', { for: 'qa-tap' }, 'New button'), h('input', { id: 'qa-tap', 'data-keep': 'qa-tap', autocomplete: 'off', maxlength: 60, required: true })), h('button', { class: 'btn btn-main', type: 'submit' }, 'Add')));
}

/* ---- The Wins tab ---- */
export function winsPage(tab) {
  const today = todayISO(), now = thisYear(today), y = year || now, mine = winsOf(y).sort(newest), next = ahead(y, today);
  const years = [...new Set([now, ...allWins().map(w => Math.max(FIRST, Number(dated(w).slice(0, 4)) || FIRST))])].sort();
  const month = mine.filter(w => w.date.slice(0, 7) === today.slice(0, 7)).length, big = mine.filter(w => w.size === BIG).length;
  const stat = (n, words, kind = '') => h('section', { class: `card tile ${kind}` }, h('strong', { class: 'big' }, String(n)), h('p', {}, words));
  const list = showAll ? mine : mine.slice(0, 12);
  return [
    panel(tab.name, 'Small efforts add layers. Milestones stand on top.'),
    h('section', { class: 'card' }, h('div', { class: 'full-width widget-head' }, h('h2', {}, 'Log a win'), button(editing ? 'Done changing buttons' : 'Change these buttons', () => { editing = !editing; redraw(); }, { 'aria-expanded': String(editing), 'data-keep': 'edit-taps' })),
      taps(), editing && editor(), logForm(true)),
    h('section', { class: 'card' }, h('div', { class: 'widget-head' }, h('h2', {}, `Your ${y}`),
      years.length > 1 && h('div', { class: 'row', role: 'group', 'aria-label': 'Year' }, years.map(n => button(String(n), () => { year = n; redraw(); }, { 'aria-pressed': String(n === y), 'data-keep': `year-${n}` })))),
      timeline({ year: y, wins: mine, goals: next, today, small: false }),
      h('ul', { class: 'win-key', 'aria-label': 'What the colors mean' }, WIN_AREAS.map(([v, l]) => h('li', {}, dot(v), l)), h('li', {}, dot(), 'Coming up'))),
    h('div', { class: 'tiles tiles-4' }, stat(mine.length, `${mine.length === 1 ? 'win' : 'wins'} in ${y}`, 'tile-brick'), stat(month, month === 1 ? 'win this month' : 'wins this month'), stat(big, big === 1 ? 'milestone reached' : 'milestones reached', 'tile-sage'), stat(next.length, next.length === 1 ? 'date ahead' : 'dates ahead')),
    card('Latest wins', mine.length ? h('ul', { class: 'tasks' }, list.map(w => h('li', { class: 'task' }, dot(w.area || 'other'), h('div', { class: 'grow' }, h('a', { class: 'title', href: linkTo(tab, w), 'data-keep': `w-${w.id}` }, w.title), h('p', { class: 'small' }, [formatDate(w.date), sizes(w.size), areaName(w.area)].join(', '))),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete: ${w.title}`, onclick: () => removeWithUndo(FILE, store.find(FILE, w.id)) }, icon('trash'))))) : h('p', { class: 'empty' }, 'Your first win goes here. Showing up counts.'),
    mine.length > 12 && button(showAll ? 'Show the latest 12' : `Show all ${mine.length}`, () => { showAll = !showAll; redraw(); }, { 'data-keep': 'show-wins' })),
    card('Coming up', next.length ? h('ul', { class: 'tasks' }, next.slice(0, 6).map(g => h('li', { class: 'task' }, dot(), h('div', { class: 'grow' }, h('a', { class: 'title', href: g.href }, g.t), h('p', { class: 'small' }, g.when))))) : h('p', { class: 'empty' }, 'No dates ahead yet.')),
  ];
}
