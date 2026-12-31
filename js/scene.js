// The red rock scene in the heading panels: layered mesas on a perspective grid.
// On Home, each upcoming date stands on the grid. The farther away it is in
// time, the farther back it stands. It is a picture only: the same dates are
// listed in words on the page.
import { s } from './ui.js';

const W = 1200, H = 340, HORIZON = 212, VX = 640;
const C = { ink: '#2C1210', dark: '#6E1A15', brick: '#AF332A', sienna: '#E47E61', melon: '#EFB7A2', rose: '#CEAEAB', sage: '#567A5F', pine: '#35503C', cream: '#FFF4EC' };
const p = (d, fill, o) => s('path', { d, fill, ...o });
const stops = (id, list, o = {}) => s('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1, ...o }, list.map(([offset, color]) => s('stop', { offset, 'stop-color': color })));

// One mesa: a lit front, a shaded side, a pale rim, and bands of rock.
function mesa(x, w, h, lit, shade, rim, base = HORIZON + 2) {
  const at = (fx, fy) => `${(x + w * fx).toFixed(1)} ${(base - h * fy).toFixed(1)}`;
  const band = y => s('path', { d: `M${at(.19, y)}L${at(.4, y - .015)}L${at(.62, y + .01)}L${at(.81, y)}`, fill: 'none', stroke: shade, 'stroke-width': Math.max(1.2, h / 45), opacity: .55 });
  return s('g', {},
    p(`M${at(0, 0)}L${at(.16, .38)}L${at(.2, 1)}L${at(.8, 1)}L${at(.84, .38)}L${at(1, 0)}Z`, lit),
    p(`M${at(.62, 1)}L${at(.8, 1)}L${at(.84, .38)}L${at(1, 0)}L${at(.7, 0)}L${at(.64, .38)}L${at(.66, .7)}Z`, shade),
    p(`M${at(.2, 1)}L${at(.24, 1.05)}L${at(.77, 1.05)}L${at(.8, 1)}Z`, rim),
    band(.86), band(.7), band(.56), band(.4));
}

// How big something looks when it is this many days away. Today is 1.
const depth = days => 1 / (1 + Math.max(0, days) / 14);
const LANES = [-170, 150, -580, 640, -10];

function pin({ days, top, label, urgent, optional }, i) {
  const k = depth(days), x = VX + LANES[i % LANES.length] * k, y = HORIZON + (H - 26 - HORIZON) * k;
  const w = 34 + 50 * k, high = 52 + 36 * k, d = w * .28;
  const [front, side, lid] = optional ? [C.cream, C.rose, C.cream] : urgent ? [C.brick, C.dark, C.sienna] : [C.sage, C.pine, '#8FB098'];
  const words = optional ? C.ink : '#FFFFFF', L = x - w / 2, T = y - high;
  const text = (t, dy, size) => s('text', { x, y: T + dy, 'text-anchor': 'middle', fill: words, 'font-size': size, class: 'pin-text' }, t);
  return s('g', {}, s('ellipse', { cx: x + d / 2, cy: y, rx: w * .8, ry: 6 * k + 2, fill: C.ink, opacity: .4 }),
    p(`M${L} ${T}h${w}v${high}h${-w}z`, front, { stroke: C.cream, 'stroke-width': 1.2 }), p(`M${L + w} ${T}l${d} ${-d * .6}v${high}l${-d} ${d * .6}z`, side), p(`M${L} ${T}l${d} ${-d * .6}h${w}l${-d} ${d * .6}z`, lid),
    text(label, high * .33, 11 + 5 * k), text(top, high * .82, 20 + 16 * k));
}

export function scene(pins = []) {
  const floor = [];
  for (let i = -14; i <= 14; i++) floor.push(`M${VX + i * 14} ${HORIZON}L${VX + i * 170} ${H + 20}`);
  for (const d of [0, 3, 7, 14, 24, 38, 60, 100, 180]) { const y = (HORIZON + (H - 26 - HORIZON) * depth(d)).toFixed(1); floor.push(`M0 ${y}H${W}`); }
  return s('svg', { class: 'scene', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true', focusable: 'false' },
    s('defs', {}, stops('sc-sky', [[0, C.rose], [.45, C.melon], [1, '#F6CDBB']]), stops('sc-sun', [[0, C.cream], [1, C.sienna]]), stops('sc-floor', [[0, C.brick], [1, '#4A100D']]),
      stops('sc-near', [[0, '#C4463A'], [1, C.brick]]), stops('sc-mid', [[0, '#EE9478'], [1, '#D26A4F']])),
    s('rect', { width: W, height: H, fill: 'url(#sc-sky)' }),
    s('circle', { cx: 760, cy: 118, r: 58, fill: 'url(#sc-sun)' }),
    [78, 98, 122].map((r, i) => s('circle', { cx: 760, cy: 118, r, fill: 'none', stroke: C.cream, 'stroke-width': 2, 'stroke-dasharray': ['3 9', '44 10', '2 14'][i], opacity: .85 })),
    mesa(330, 250, 74, '#DDA79B', '#C08D85', '#EBC1B4'), mesa(560, 180, 52, '#DDA79B', '#C08D85', '#EBC1B4'), mesa(840, 290, 84, '#DDA79B', '#C08D85', '#EBC1B4'),
    mesa(430, 170, 62, 'url(#sc-mid)', '#B9523A', C.melon), mesa(690, 230, 96, 'url(#sc-mid)', '#B9523A', C.melon), mesa(1010, 260, 118, 'url(#sc-mid)', '#B9523A', C.melon),
    mesa(880, 200, 134, 'url(#sc-near)', '#7E211A', C.sienna), mesa(1090, 210, 70, 'url(#sc-near)', '#7E211A', C.sienna),
    s('rect', { y: HORIZON, width: W, height: H - HORIZON, fill: 'url(#sc-floor)' }),
    s('path', { d: floor.join(''), stroke: C.melon, 'stroke-width': 1.3, fill: 'none', opacity: .5 }), s('path', { d: `M0 ${HORIZON}H${W}`, stroke: C.cream, 'stroke-width': 2, opacity: .8 }),
    // Farthest first, so nearer ones stand in front.
    pins.map((x, i) => [x, i]).reverse().map(([x, i]) => pin(x, i)));
}
