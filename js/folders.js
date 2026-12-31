// The 3D folders. Each print is drawn as a small repeating tile, using only
// the site's own colors.
import { h, s } from './ui.js';
import { linkTo } from './fields.js';

const C = { cream: '#FFF1E6', white: '#FFF8F2', blue: '#567A5F', pale: '#D9BDB2', terra: '#B5674F', blush: '#F0C9B6', sienna: '#D99A80', brown: '#3D2119' };
const rect = (x, y, width, height, fill, o) => s('rect', { x, y, width, height, fill, ...o });
const dot = (cx, cy, r, fill, o) => s('circle', { cx, cy, r, fill, ...o });
const path = (d, fill, o) => s('path', { d, fill, ...o });
const line = (d, stroke, w, o) => s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o });

const zig = (y, color, w) => line(`M-10 ${y + 8}L0 ${y}L10 ${y + 8}L20 ${y}L30 ${y + 8}L40 ${y}L50 ${y + 8}`, color, w);
const PRINTS = {
  steps: [48, 48, () => [rect(0, 0, 48, 48, C.terra), path('M0 48V38H8V28H16V18H32V28H40V38H48V48z', C.blush), path('M16 48V38H32V48z', C.terra), path('M0 0H48V4H32V10H16V4H0z', C.sienna)]],
  zigzag: [40, 48, () => [rect(0, 0, 40, 48, C.cream), zig(4, C.terra, 6), zig(16, C.sienna, 6), zig(28, C.blue, 6), zig(40, C.blush, 5)]],
  diamonds: [56, 56, () => [rect(0, 0, 56, 56, C.blue), path('M28 3L53 28L28 53L3 28z', C.blush), path('M28 13L43 28L28 43L13 28z', C.terra), path('M28 22L34 28L28 34L22 28z', C.cream), ...[[0, 0], [56, 0], [0, 56], [56, 56]].map(([x, y]) => path(`M${x} ${y - 9}L${x + 9} ${y}L${x} ${y + 9}L${x - 9} ${y}z`, C.cream))]],
  strata: [120, 70, () => [rect(0, 0, 120, 70, C.blush), ...[[12, C.sienna], [24, C.terra], [36, C.pale], [46, C.sienna], [56, C.terra]].map(([y, color]) => path(`M0 ${y}C20 ${y - 7} 40 ${y + 7} 60 ${y}S100 ${y - 7} 120 ${y}V70H0z`, color))]],
  sunrise: [64, 44, () => [rect(0, 0, 64, 44, C.blush), dot(32, 44, 30, C.sienna), dot(32, 44, 23, C.cream), dot(32, 44, 16, C.terra), dot(32, 44, 8, C.blush)]],
  cactus: [64, 66, () => [rect(0, 0, 64, 66, C.cream), line('M22 60V20M22 46H10V32M22 40H34V26', C.blue, 8), dot(50, 16, 8, C.sienna), line('M44 58H60', C.terra, 4), dot(52, 42, 2.5, C.terra)]],
  serape: [40, 72, () => [[0, 14, C.terra], [14, 4, C.cream], [18, 8, C.sienna], [26, 4, C.blue], [30, 10, C.blush], [40, 4, C.blue], [44, 8, C.sienna], [52, 4, C.cream], [56, 16, C.terra]].map(([y, height, color]) => rect(0, y, 40, height, color))],
  arrows: [44, 40, () => [rect(0, 0, 44, 40, C.pale), line('M4 2L22 16L40 2', C.terra, 6), line('M4 20L22 34L40 20', C.cream, 5), dot(0, 26, 3, C.blue), dot(44, 26, 3, C.blue)]],
  mesas: [110, 72, () => [rect(0, 0, 110, 72, C.blush), dot(80, 18, 10, C.cream), path('M0 72V52L8 50L12 28H40L45 50L58 56V72z', C.terra), path('M52 72L60 50L64 40H92L97 52L110 58V72z', C.sienna), rect(0, 64, 110, 8, C.blue)]],
  polka: [32, 32, () => [rect(0, 0, 32, 32, C.terra), dot(8, 8, 5, C.cream), dot(24, 24, 5, C.cream)]],
  gingham: [32, 32, () => [rect(0, 0, 32, 32, C.white), rect(0, 0, 16, 32, C.blue, { opacity: .6 }), rect(0, 0, 32, 16, C.blue, { opacity: .6 }), rect(0, 0, 16, 16, C.blue)]],
  stripes: [36, 36, () => [rect(0, 0, 36, 36, C.cream), rect(0, 0, 14, 36, C.terra), rect(23, 0, 4, 36, C.blue)]],
  floral: [64, 64, () => {
    const flower = (x, y, r, petal, mid) => [0, 72, 144, 216, 288].map(a => dot(x + r * Math.sin(a * Math.PI / 180), y - r * Math.cos(a * Math.PI / 180), r * .72, petal)).concat(dot(x, y, r * .55, mid));
    const leaf = (x, y, a) => path('M0 0c5-6 11-6 15 0c-4 6-10 6-15 0z', C.white, { transform: `translate(${x} ${y}) rotate(${a})` });
    return [rect(0, 0, 64, 64, C.blue), leaf(25, 20, 30), leaf(6, 44, -50), leaf(36, 58, -20), leaf(48, 26, -70), flower(17, 17, 7, C.terra, C.cream), flower(47, 45, 8, C.cream, C.terra), dot(50, 12, 3, C.blush), dot(16, 54, 3, C.white)];
  }],
  lace: [40, 40, () => [rect(0, 0, 40, 40, C.blue), line('M0 20a20 20 0 0 1 40 0M0 40a20 20 0 0 1 40 0M-20 40a20 20 0 0 1 40 0M20 40a20 20 0 0 1 40 0M-20 0a20 20 0 0 0 40 0M20 0a20 20 0 0 0 40 0', C.white, 2.4),
    ...[[20, 7], [11, 11], [29, 11], [20, 27], [11, 31], [29, 31], [0, 27], [40, 27], [0, 8], [40, 8]].map(([x, y]) => dot(x, y, 1.9, C.white)), dot(20, 18, 3.2, 'none', { stroke: C.white, 'stroke-width': 1.6 }), dot(20, 38, 3.2, 'none', { stroke: C.white, 'stroke-width': 1.6 })]],
  knit: [22, 15, () => [rect(0, 0, 22, 15, C.terra),
    ...[-15, 0, 15].flatMap(y => [path(`M1 ${y}C4 ${y - 2} 9 ${y + 5} 10.6 ${y + 10}V${y + 18}C6 ${y + 17} 1 ${y + 10} 1 ${y}z`, C.blush), path(`M21 ${y}C18 ${y - 2} 13 ${y + 5} 11.4 ${y + 10}V${y + 18}C16 ${y + 17} 21 ${y + 10} 21 ${y}z`, C.blush),
      line(`M3.5 ${y + 3}Q5 ${y + 9} 9 ${y + 13}M18.5 ${y + 3}Q17 ${y + 9} 13 ${y + 13}`, C.terra, .8, { opacity: .5 })])]],
  leopard: [72, 64, () => {
    const spot = (x, y, a, k = 1) => s('g', { transform: `translate(${x} ${y}) rotate(${a}) scale(${k})` }, path('M-7-3c3-6 11-5 13 0s-3 9-8 8-7-4-5-8z', C.blush), line('M-8 1c-2-6 3-10 7-9M3-8c6 1 7 6 5 9M5 5c-3 4-7 4-10 2', C.terra, 4));
    return [rect(0, 0, 72, 64, C.cream), spot(14, 14, 10), spot(43, 10, 100, .85), spot(62, 33, 40), spot(32, 36, -30, 1.05), spot(8, 47, 80, .8), spot(50, 55, 160, .85), dot(27, 57, 2.6, C.terra), dot(56, 16, 2.4, C.terra), dot(17, 30, 2.4, C.terra), dot(45, 25, 2, C.terra)];
  }],
  zebra: [80, 60, () => [rect(0, 0, 80, 60, C.white), ...[0, 20, 40].map((y, i) => path(`M0 ${y + 4}C14 ${y - 3 + i} 26 ${y + 13} 40 ${y + 6}S66 ${y - 2} 80 ${y + 4}V${y + 11}C66 ${y + 6} 56 ${y + 9 + i} 42 ${y + 14}S14 ${y + 6} 0 ${y + 11}z`, C.terra)),
    path('M18 17c8-3 13 4 22 1c-7 6-15 4-22-1zM52 36c8-4 13 3 20 0c-6 6-13 5-20 0zM6 56c7-3 12 3 19 1c-6 5-13 4-19-1z', C.terra)]],
  cow: [96, 80, () => [rect(0, 0, 96, 80, C.white), path('M10 14c8-10 24-9 28 0s-2 12-9 13-6 10-14 8S2 24 10 14z', C.blue), path('M58 6c9-5 24-2 25 8s-9 9-13 15-14 5-17-2-4-16 5-21z', C.terra), path('M36 48c9-6 20 0 22 8s-5 18-15 16-19-4-18-12 4-8 11-12z', C.terra), path('M76 46c7-3 14 3 13 10s-8 13-14 9-6-16 1-19z', C.blue), path('M8 58c5-4 11 0 10 6s-8 9-12 4-2-7 2-10z', C.blue), path('M46 32c3-3 8-1 8 3s-6 5-8 3-2-4 0-6z', C.blue)]],
};
export const PRINT_LABELS = { steps: 'Adobe steps', zigzag: 'Zigzag', diamonds: 'Diamond weave', strata: 'Red rock layers', sunrise: 'Sunrise', cactus: 'Cactus', serape: 'Blanket stripes', arrows: 'Chevrons', mesas: 'Mesas', polka: 'Polka dots', gingham: 'Gingham', stripes: 'Stripes', floral: 'Floral', lace: 'Lace', knit: 'Knit', leopard: 'Leopard', zebra: 'Zebra', cow: 'Cow' };
export const PRINT_NAMES = Object.keys(PRINTS);
const BY_KIND = { teaching: 'steps', course: 'sunrise', dissertation: 'diamonds', exams: 'zigzag', articles: 'strata', conferences: 'mesas', opportunities: 'cactus', center: 'serape', jobs: 'arrows', ideas: 'polka' };

export const printFor = (tab, i = 0) => (PRINTS[tab.print] ? tab.print : BY_KIND[tab.kind] || PRINT_NAMES[i % PRINT_NAMES.length]);

const FRONT = 'M20 92Q20 82 30 82H290Q300 82 300 92L311 216Q312 230 298 230H22Q8 230 9 216Z';

export function folder(tab, i, note) {
  const print = printFor(tab, i), id = `p${i}-${print}`;
  const [width, height, draw] = PRINTS[print];
  const paper = (x, y, a, fill) => s('rect', { x, y, width: 262, height: 130, rx: 3, fill, stroke: C.brown, 'stroke-opacity': .22, 'stroke-width': 1, transform: `rotate(${a} 160 140)` });
  const art = s('svg', { viewBox: '0 0 320 244', class: 'folder-art', 'aria-hidden': 'true', focusable: 'false' },
    s('defs', {},
      s('pattern', { id, width, height, patternUnits: 'userSpaceOnUse' }, draw().flat(2)),
      s('linearGradient', { id: `${id}-light`, x1: 0, y1: 0, x2: 0, y2: 1 },
        s('stop', { offset: 0, 'stop-color': C.white, 'stop-opacity': .5 }), s('stop', { offset: .12, 'stop-color': C.white, 'stop-opacity': .1 }),
        s('stop', { offset: .6, 'stop-color': C.brown, 'stop-opacity': 0 }), s('stop', { offset: 1, 'stop-color': C.brown, 'stop-opacity': .24 })),
      s('linearGradient', { id: `${id}-back`, x1: 0, y1: 0, x2: 0, y2: 1 },
        s('stop', { offset: 0, 'stop-color': C.brown, 'stop-opacity': 0 }), s('stop', { offset: .55, 'stop-color': C.brown, 'stop-opacity': .28 }))),
    s('ellipse', { cx: 160, cy: 231, rx: 150, ry: 9, fill: C.brown, opacity: .16 }),
    // Back board with the solid label tab
    path('M14 24Q14 10 28 10H232Q243 10 248 20L256 36Q260 44 270 44H292Q306 44 306 58V214H14Z', C.cream, { stroke: C.brown, 'stroke-opacity': .35, 'stroke-width': 1.2 }),
    path('M14 58H306V214H14Z', `url(#${id}-back)`),
    s('g', { class: 'papers' }, paper(30, 60, -1.6, C.pale), paper(28, 64, 1.1, C.white), paper(29, 70, -.3, C.white),
      line('M44 77H276', C.blue, 1.5)),
    s('g', { class: 'flap' },
      path(FRONT, C.brown, { opacity: .2, transform: 'translate(0 -3)' }),
      path(FRONT, `url(#${id})`), path(FRONT, `url(#${id}-light)`),
      path(FRONT, 'none', { stroke: C.brown, 'stroke-opacity': .4, 'stroke-width': 1.2 }),
      line('M25 85.5H295', C.white, 2, { opacity: .85 })));
  return h('li', {}, h('a', { class: 'folder', href: linkTo(tab), 'data-keep': `folder-${tab.id}` },
    art, h('span', { class: 'folder-label' }, tab.name), h('span', { class: 'folder-note' }, note)));
}
