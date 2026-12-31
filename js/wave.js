// The hand-drawn look: gently wavy outlines, drawn to fit each box and redrawn
// when it changes size. The waves come from fixed numbers, so they never jitter.
import { h, s } from './ui.js';

const INK = '#382B25';
const smooth = p => p.slice(1).map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[i], d = p[Math.min(p.length - 1, i + 2)]; return `C${[b[0] + (q[0] - a[0]) / 6, b[1] + (q[1] - a[1]) / 6, q[0] - (d[0] - b[0]) / 6, q[1] - (d[1] - b[1]) / 6, ...q].map(n => n.toFixed(1)).join(' ')}`; }).join('');
function shape(w, high, { amp = 3, step = 200, lean = 3, seed = 7 }) {
  let r = 100 + seed * 7919 % 2147483000;
  const rnd = () => { r = r * 16807 % 2147483647; return r / 2147483647 * 2 - 1; };
  for (let i = 0; i < 3; i++) rnd();
  const n = Math.max(2, Math.round(w / step)), top = [], low = [];
  for (let i = 0; i <= n; i++) { top.push([(w - lean) * i / n, rnd() * amp]); low.push([w - (w - lean) * i / n, high + rnd() * amp]); }
  const at = p => p.map(x => x.toFixed(1)).join(' ');
  return `M${at(top[0])}${smooth(top)}L${at(low[0])}${smooth(low)}Z`;
}
const number = text => [...String(text)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7);

const draws = new WeakMap(), watch = new ResizeObserver(list => { for (const { target } of list) draws.get(target)?.(target.offsetWidth, target.offsetHeight); });
const follow = (el, draw) => { draws.set(el, draw); watch.observe(el); return el; };

// Puts a wavy, filled outline behind any box. Its class needs "position: relative".
export function wavy(el, { fill = '#FFFFFF', line = 2.5, seed = 1, ...o } = {}) {
  const path = s('path', { fill, stroke: INK, 'stroke-width': line, 'stroke-linejoin': 'round' });
  el.classList.add('wavy');
  el.prepend(s('svg', { class: 'wave', 'aria-hidden': 'true', focusable: 'false' }, path));
  return follow(el, (w, high) => path.setAttribute('d', shape(w, high, { seed: number(seed), ...o })));
}

/* ---- The trail: a path through every step, walked as far as you have come ---- */
const walked = new Map();
export function trail(list, key, reached) {
  const back = [19, 14, 14].map((width, i) => s('path', { fill: 'none', stroke: [INK, '#FFFFFF', '#D9B5A0'][i], 'stroke-width': width, 'stroke-linecap': 'round', ...(i === 2 ? { class: 'trail-walked' } : {}) }));
  list.prepend(s('svg', { class: 'wave', 'aria-hidden': 'true', focusable: 'false' }, back));
  let first = true;
  return follow(list, () => {
    const top = list.getBoundingClientRect(), at = [...list.querySelectorAll('.stone')].map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2 - top.x, r.y + r.height / 2 - top.y]; });
    const line = p => p.map((q, i) => { if (!i) return `M${q}`; const b = p[i - 1], m = (b[1] + q[1]) / 2; return `C${b[0]} ${m} ${q[0]} ${m} ${q}`; }).join('');
    const go = n => { back[2].setAttribute('d', line(at.slice(0, Math.max(1, n + 1)))); return back[2].getTotalLength(); };
    if (!at.length) return;
    back[0].setAttribute('d', line(at)); back[1].setAttribute('d', line(at));
    const now = Math.min(reached, at.length - 1), was = Math.min(walked.get(key) ?? now, now), from = go(was), to = go(now);
    walked.set(key, now);
    back[2].style.opacity = now > 0 ? 1 : 0;
    if (!first || was === now) { back[2].style.strokeDasharray = 'none'; first = false; return; }
    first = false; back[2].style.strokeDasharray = `${from} 9999`;
    requestAnimationFrame(() => requestAnimationFrame(() => { back[2].style.strokeDasharray = `${to} 9999`; }));
  });
}

/* ---- A progress bar: one wavy shape, filled up to the percent ---- */
const was = new Map(); // where each bar stood, so it can slide from there
let count = 0;
export const doneText = p => (p === null ? 'No steps yet' : `${p}% done`);
export function waveBar(key, percent, { tone = 'sky', label, small = false } = {}) {
  const id = `wave-${count += 1}`, to = percent || 0, from = was.get(key) ?? to;
  was.set(key, to);
  const clip = s('path'), track = s('path', { fill: '#FFFFFF' }), edge = s('path', { fill: 'none', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
  const fill = s('path', { class: 'wave-fill', fill: tone === 'clay' ? '#EAD6C9' : '#C5DCEE', stroke: INK, 'stroke-width': 2.5 });
  const words = h('span', { class: 'wave-words' }, doneText(percent));
  const box = h('span', { class: small ? 'wave-bar small-bar' : 'wave-bar', ...(label ? { role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': to, 'aria-valuetext': doneText(percent) } : { 'data-percent': to }) },
    s('svg', { class: 'wave', 'aria-hidden': 'true', focusable: 'false' }, s('clipPath', { id }, clip), track, s('g', { 'clip-path': `url(#${id})` }, fill), edge), words);
  let first = true;
  const place = (p, w) => {
    // Even at zero there is a sliver of color, ready to grow.
    const x = p >= 100 ? w + 20 : Math.max(small ? 9 : 14, w * p / 100), wide = words.offsetWidth, pad = small ? 14 : Math.min(34, w * .06);
    fill.style.transform = `translateX(${x.toFixed(1)}px)`;
    words.style.left = `${(x >= wide + pad * 1.6 ? pad : x + pad * .8).toFixed(1)}px`;
  };
  return follow(box, (w, high) => {
    if (!w) return;
    const d = shape(w, high, { seed: number(key) });
    for (const p of [clip, track, edge]) p.setAttribute('d', d);
    fill.setAttribute('d', `M${-w - 60} -12H-1l3 ${high + 24}H${-w - 60}Z`);
    if (!first || from === to) { place(to, w); first = false; return; }
    first = false; place(from, w);
    requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('sliding'); place(to, box.offsetWidth); setTimeout(() => box.classList.remove('sliding'), 1000); }));
  });
}
