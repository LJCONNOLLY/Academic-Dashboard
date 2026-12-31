// The year as rock. Each win is a layer, thicker for bigger wins, and
// milestones stand on top as clay pots. Dashed pots are dates still ahead.
import { h, s } from './ui.js';
import { formatDate, daysBetween } from './dates.js';
import { AREA_COLORS } from './model.js';
import { fresh } from './wins.js';

const p = (d, o) => s('path', { d, ...o });
const wobble = (x, k) => Math.sin(x * 9 + k * 1.7) * .5 + Math.sin(x * 21 + k * 2.9) * .3 + Math.sin(x * 43 + k) * .2;
const HIGH = { 1: 9, 2: 17, 3: 32 }, WIDE = { 1: .075, 2: .09, 3: .105 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lastWidth = {};
let chosen = null;

const pot = (x, y, k, fill, ahead) => s('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})` },
  p('M-7 0C-17 -7 -17 -22 -6 -27V-33H6V-27C17 -22 17 -7 7 0Z', { fill, stroke: '#6B4636', 'stroke-width': ahead ? 1.8 : 1.2, 'stroke-dasharray': ahead ? '4 3' : null }),
  !ahead && p('M-13 -14l4 4 4-4 5 4 4-4 4 4 5-4', { fill: 'none', stroke: '#FFF4EA', 'stroke-width': 1.8 }));

// Layers in order. A long list is grouped by week, so a full year still draws fast.
function layersOf(wins) {
  const list = wins.slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  if (list.length <= 120) return list.map(w => ({ ...w, h: HIGH[w.size] || 9, w: WIDE[w.size] || .075 }));
  const m = new Map();
  for (const w of list) {
    const key = w.id === fresh.id ? w.id : `${Math.floor(daysBetween('2020-01-01', w.date) / 7)}-${w.area}`;
    const g = m.get(key); if (g) g.h += HIGH[w.size] || 9; else m.set(key, { ...w, h: HIGH[w.size] || 9, w: .085 });
  }
  return [...m.values()];
}

function draw(box, { year, wins, goals, today, small }) {
  const W = box.clientWidth || lastWidth[small] || 1000, H = box.clientHeight || (small ? 230 : 440), wide = W > 760;
  if (box.clientWidth) lastWidth[small] = W;
  const base = H - 32, pad = wide ? 34 : 16, days = daysBetween(`${year}-01-01`, `${year}-12-31`);
  const X = d => pad + Math.min(1, Math.max(0, daysBetween(`${year}-01-01`, d) / days)) * (W - 2 * pad);
  const grow = box.grow ?? 1, list = layersOf(wins), N = 70, xs = Array.from({ length: N + 1 }, (_, i) => i * W / N), all = .05 / (1 + list.length / 40);
  const layers = list.map((w, k) => { const x0 = X(w.date), high = w.h * (w.id === fresh.id ? grow : 1); return xs.map(x => high * (Math.exp(-(((x - x0) / (w.w * W)) ** 2)) + all) * (1 + .12 * wobble(x / W, k))); });
  const peak = Math.max(1, ...xs.map((_, i) => layers.reduce((n, l) => n + l[i], 0))), fit = Math.min(1, (H - (small ? 140 : wide ? 245 : 170)) / peak);
  const line = a => a.map((y, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)} ${y.toFixed(1)}`).join('');
  let top = xs.map(x => base - (small ? 9 : 16) - 4 * wobble(x / W, 3));
  const art = [p(`${line(top)}V${base}H0Z`, { fill: '#EBCDBA' })];
  layers.forEach((l, k) => {
    const next = top.map((y, i) => y - l[i] * fit);
    art.push(p(`${line(next)}${top.map((y, i) => `L${xs[i].toFixed(1)} ${y.toFixed(1)}`).reverse().join('')}Z`, { fill: AREA_COLORS[list[k].area] || AREA_COLORS.other }), p(line(next), { fill: 'none', stroke: '#FFF1E6', 'stroke-width': 1.3, opacity: .75 }));
    top = next;
  });
  const Y = x => { const i = Math.min(N - 1, Math.max(0, Math.floor(x / W * N))), t = x / W * N - i; return top[i] * (1 - t) + top[i + 1] * t; };
  const words = (x, y, t, o) => s('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', ...o }, t);
  art.push(Array.from({ length: 12 }, (_, i) => { const d = `${year}-${String(i + 1).padStart(2, '0')}-15`, m = formatDate(d, { month: 'short' }); return words(X(d), H - 9, wide ? m : m[0], { 'font-size': wide ? 17 : 13, 'font-weight': 600 }); }));

  const ends = [], now = today.slice(0, 4) === String(year) || (today < `${year}-01-01`) ? X(today) : null;
  if (now !== null) {
    const at = Math.min(W - 38, Math.max(38, now));
    ends.push({ a: at - 38, b: at + 38, t: 0, y: 40 });
    art.push(p(`M${now.toFixed(1)} 36V${base}`, { stroke: '#382B25', 'stroke-width': 2, 'stroke-dasharray': '2 5' }), s('g', { class: 'today-pill' }, s('rect', { x: at - 34, y: 8, width: 68, height: 29, rx: 14.5, fill: '#382B25' }), words(at, 28, 'Today', { 'font-size': 16, 'font-weight': 700, class: 'on-dark' })));
  }
  const marks = [...wins.filter(w => w.size === '3').map(w => ({ key: w.id, d: w.date, t: w.title, when: formatDate(w.date, { month: 'short', day: 'numeric' }), fill: AREA_COLORS[w.area] || AREA_COLORS.other, href: `#wins--${w.id}`, done: true })), ...goals];
  const stems = [], pots = [];
  // The newest win gets its label first, then the rest from left to right.
  marks.sort((a, b) => (b.key === fresh.id) - (a.key === fresh.id) || a.d.localeCompare(b.d)).forEach(m => {
    const x = X(m.d), y = Y(x) + 2, k = small ? .8 : wide ? 1.05 : .85, label = [];
    if (wide) {
      const lines = [''];
      for (const w of m.t.split(/\s+/)) if (lines.at(-1) && (lines.at(-1) + ' ' + w).length > 20) lines.push(w); else lines.push(`${lines.pop()} ${w}`.trim());
      if (lines.length > (small ? 1 : 2)) { lines.length = small ? 1 : 2; lines.push(`${lines.pop().slice(0, 21)}...`); }
      const text = lines.map(l => l.slice(0, 26)), width = Math.max(...text.map(l => l.length), m.when.length) * 8.2, cx = Math.min(W - width / 2 - 8, Math.max(width / 2 + 8, x)), high = (text.length + 1) * 18;
      let low = Math.min(...[cx - width / 2, cx, cx + width / 2].map(q => Y(Math.min(W, Math.max(0, q))))) - 34 * k - 8;
      for (let i = 0; i < 20; i++) { const hit = ends.find(e => cx - width / 2 < e.b + 8 && cx + width / 2 > e.a - 8 && low > e.t - 6 && low - high < e.y + 6); if (!hit) break; low = hit.t - 10; }
      if (low - high >= 6) {
        ends.push({ a: cx - width / 2, b: cx + width / 2, y: low, t: low - high });
        if (low < y - 34 * k - 14) stems.push(p(`M${x.toFixed(1)} ${(y - 36 * k).toFixed(1)}V${(low + 6).toFixed(1)}`, { stroke: '#A1715F', 'stroke-width': 1.3 }));
        [...text, m.when].forEach((t, i, a) => label.push(words(cx, low - (a.length - 1 - i) * 18, t, { 'font-size': 15.5, 'font-weight': i === a.length - 1 ? 500 : 700, class: 'halo' })));
      }
    }
    const fall = m.key === fresh.id ? (grow - 1) * 150 : 0;
    const pick = () => { chosen = m.key; tell(box, m); };
    pots.push(s('g', { class: 'pot', tabindex: 0, role: 'button', 'data-keep': `pot-${small ? 's' : 'l'}-${m.key}`, 'aria-label': `${m.done ? 'Done' : 'Coming up'}: ${m.t}, ${m.when}`, onclick: pick, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } },
      s('circle', { class: 'pot-ring', cx: x, cy: y - 17 * k, r: 26 * k, fill: 'none', stroke: '#382B25', 'stroke-width': 3 }), s('rect', { x: x - 22, y: y - 44, width: 44, height: 48, fill: 'transparent' }), pot(x, y + fall, k, m.done ? m.fill : '#FFFBF6', !m.done)),
      label.length > 0 && s('g', { class: 'pot-label', 'aria-hidden': 'true', onclick: pick }, label));
  });
  const focus = box.contains(document.activeElement) && document.activeElement.dataset.keep;
  box.replaceChildren(s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': `Timeline of ${year}. ${wins.length} ${wins.length === 1 ? 'win' : 'wins'} logged.` }, art, stems, pots));
  if (focus) box.querySelector(`[data-keep="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}
function tell(box, m) {
  const info = box.nextElementSibling;
  info.replaceChildren(h('strong', {}, m.done ? 'Done: ' : 'Coming up: '), `${m.t}, ${m.when} `, h('a', { href: m.href, 'data-keep': 'pot-open' }, 'Open'));
}

export function timeline(data) {
  const box = h('div', { class: data.small ? 'timeline-art small-art' : 'timeline-art' }), info = h('p', { class: 'pot-info', 'aria-live': 'polite' }, 'Choose a pot to see what it is.');
  const wrap = h('div', { class: 'full-width timeline-wrap' }, box, info);
  const run = () => draw(box, data);
  const age = () => (performance.now() - fresh.at) / 900, moving = !calm.matches && fresh.id && data.wins.some(w => w.id === fresh.id) && age() < 1;
  if (moving) box.grow = 0;
  run();
  if (moving) requestAnimationFrame(function go() { const t = Math.min(1, age()); box.grow = 1 - (1 - t) ** 3; if (box.isConnected) run(); if (t < 1) requestAnimationFrame(go); });
  let width = 0;
  new ResizeObserver(() => { if (box.clientWidth && box.clientWidth !== width) { width = box.clientWidth; run(); } }).observe(box);
  const w = chosen && data.wins.find(x => x.id === chosen), g = data.goals.find(x => x.key === chosen);
  if (w || g) tell(box, g || { done: true, t: w.title, when: formatDate(w.date, { month: 'short', day: 'numeric' }), href: `#wins--${w.id}` });
  return wrap;
}
