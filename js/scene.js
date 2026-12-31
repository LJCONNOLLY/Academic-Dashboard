// The heading picture: a pale sky over smooth bands of sandstone that rise
// toward the right.
// It is decoration only. The shapes come from fixed numbers, so the rock looks
// the same on every visit.
import { s } from './ui.js';

const W = 1600, H = 320, STEP = 16;
const ROCK = ['#EADACC', '#DDC3B0', '#CBA892', '#D7BAA6', '#B9907B', '#E3CDBC', '#AE836D', '#C8A38D', '#DBC0AD', '#A3775F', '#C29B85', '#DABFAB'];

// Gentle bumps: random heights joined by smooth curves.
const heights = []; let seed = 21 * 7919 + 13;
for (let i = 0; i < 128; i++) { seed = seed * 16807 % 2147483647; heights.push(seed / 2147483647 * 2 - 1); }
const bump = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return heights[i & 127] * (1 - u) + heights[(i + 1) & 127] * u; };
const rough = x => bump(x) + .48 * bump(x * 2.1 + 31) + .23 * bump(x * 4.4 + 62);

// The top edge of band k. Fractions of k give the fine lines inside a band.
const edge = k => {
  let d = '';
  for (let x = -STEP; x <= W + STEP; x += STEP) {
    const u = Math.max(0, x / W);
    d += `${d ? 'L' : 'M'}${x} ${(118 + k * 21 - 62 * u * u + 46 * Math.sin(u * 4.2 + k * .09 + .4) * (.35 + u) + 34 * Math.sin(u * 8.5 - k * .13) * u * u + 7 * rough(x / 210 + k * .11 + 8)).toFixed(1)}`;
  }
  return d;
};
let rock;
const drawRock = () => {
  const bands = [], light = [], dark = [];
  for (let k = 0; k < 14; k++) {
    bands.push([`${edge(k)}V${H + 9}H${-STEP}Z`, ROCK[k % ROCK.length]]);
    for (let j = 1; j < 5; j++) (j % 2 ? light : dark).push([k, edge(k + j / 5)]);
  }
  return { bands, light, dark };
};

export function scene() {
  rock ||= drawRock();
  const lines = (list, k, o) => s('path', { d: list.filter(x => x[0] === k).map(x => x[1]).join(''), fill: 'none', ...o });
  return s('svg', { class: 'scene', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMaxYMid slice', 'aria-hidden': 'true', focusable: 'false' },
    s('rect', { width: W, height: H, fill: '#C5DCEE' }),
    rock.bands.map(([d, fill], k) => s('g', {}, s('path', { d, fill }),
      lines(rock.light, k, { stroke: '#FAF3EA', 'stroke-width': 1.4, opacity: .5 }), lines(rock.dark, k, { stroke: '#8C5E49', opacity: .28 }))));
}
