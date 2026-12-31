// Home: a welcome and one bar for each part of your work. Nothing else.
import { h } from './ui.js';
import { allTabs } from './tabs.js';
import { linkTo } from './fields.js';
import { categories, tabPercent } from './plan.js';
import { waveBar } from './wave.js';
import { workTimer } from './steps.js';

export function home() {
  const name = (allTabs().find(t => t.kind === 'home')?.greeting || '').trim(), running = workTimer();
  return [h('div', { class: 'home' },
    h('header', { class: 'welcome' }, h('h1', { tabindex: '-1' }, name ? `Welcome, ${name}` : 'Welcome'), h('p', {}, 'Let\'s get to work!')),
    h('ul', { class: 'bars' }, categories().map((t, i) => {
      const p = tabPercent(t);
      return h('li', {}, h('a', { class: 'bar-row', href: linkTo(t), 'data-keep': `bar-${t.id}` }, h('span', { class: 'bar-name' }, t.name), ' ', waveBar(`tab-${t.id}`, p, { tone: i % 2 ? 'clay' : 'sky' })));
    })),
    running)];
}
