// One search over every tab. Every word must appear somewhere in the item.
import { store } from './store.js';
import { h, card, panel } from './ui.js';
import { formatDate, isDate } from './dates.js';
import { SCHEMA, titleOf } from './model.js';
import { linkTo, tag } from './fields.js';
import { allTabs, tabFor } from './tabs.js';

const MOST = 60;
// Ignores capitals and accents, and keeps the length the same so matches can be marked.
export const fold = x => x.replace(/[^\x00-\x7f]/g, c => c.normalize('NFD')[0]).toLowerCase();
const SKIP = new Set(['id', 'type', 'createdAt', 'updatedAt', 'tab', 'forTab', 'movedTo', 'fromCall', 'fromProject', 'fromIdea', 'list', 'zoteroKey', 'file', 'icon', 'kind', 'group', 'part', 'print', 'area', 'size']);
function texts(value, key = '') {
  if (SKIP.has(key)) return [];
  if (Array.isArray(value)) return value.flatMap(v => texts(v));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => texts(v, k));
  if (typeof value === 'number') return [String(value)];
  if (typeof value !== 'string' || !value) return [];
  return [(isDate(value) ? formatDate(value) : value).normalize('NFC')];
}
function mark(text, words) {
  const low = fold(text), out = [];
  let at = 0;
  while (at < text.length) {
    const next = words.map(w => [low.indexOf(w, at), w.length]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0] || b[1] - a[1])[0];
    if (!next) break;
    out.push(text.slice(at, next[0]), h('mark', {}, text.slice(next[0], next[0] + next[1])));
    at = next[0] + next[1];
  }
  return [...out, text.slice(at)];
}
function snippet(text, words) {
  const low = fold(text), first = Math.min(...words.map(w => low.indexOf(w)).filter(i => i >= 0)), from = first > 70 ? first - 50 : 0;
  return [from > 0 && '...', mark(text.slice(from, from + 180), words), from + 180 < text.length && '...'];
}

export function find(query) {
  const words = [...new Set(fold(query.normalize('NFC')).split(/\s+/).filter(Boolean))];
  if (!words.length) return { words, hits: [] };
  const hits = store.all().flatMap(({ file, item }) => {
    if (item.type === 'focus') return [];
    const all = texts(item), joined = fold(all.join('\n'));
    if (!words.every(w => joined.includes(w))) return [];
    const isTab = item.type === 'tab', tab = isTab ? allTabs().find(t => t.id === item.id) : tabFor(file, item), title = titleOf(item);
    const inTitle = words.every(w => fold(title.normalize('NFC')).includes(w));
    return [{ item, tab, isTab, title, rank: (isTab ? 0 : inTitle ? 1 : 2) + (item.done ? .5 : 0), where: inTitle ? null : all.filter(t => t !== title.normalize('NFC')).find(t => words.some(w => fold(t).includes(w))) }];
  });
  for (const feed of store.feeds.values()) for (const e of feed.events || []) {
    const all = [e.title, e.location].filter(x => typeof x === 'string'), joined = fold(all.join('\n').normalize('NFC'));
    if (words.every(w => joined.includes(w))) hits.push({ event: e, title: e.title || 'Untitled', rank: 3 });
  }
  return { words, hits: hits.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title)) };
}

export function search(query) {
  const { words, hits } = find(query), n = hits.length;
  return [panel('Search', words.length ? `${n} ${n === 1 ? 'result' : 'results'} for "${query.trim()}"` : 'Type in the search box at the top of the page.'),
    words.length > 0 && card(null, h('p', { class: 'sr', role: 'status' }, `${n} ${n === 1 ? 'result' : 'results'}`),
      n ? h('ul', { class: 'tasks' }, hits.slice(0, MOST).map(x => h('li', { class: 'task' }, h('div', { class: 'grow' },
        x.event ? h('p', {}, mark(x.title, words)) : h('a', { class: 'title', href: x.isTab ? linkTo(x.tab) : linkTo(x.tab, x.item) }, mark(x.title, words)),
        x.where && h('p', { class: 'small' }, snippet(x.where, words)),
        h('div', { class: 'tags' }, x.event ? tag(`Google Calendar${eventDay(x.event) ? ', ' + eventDay(x.event) : ''}`) : [tag(x.isTab ? 'Tab' : x.tab?.name || 'Home'), !x.isTab && SCHEMA[x.item.type] && tag(SCHEMA[x.item.type].noun.replace(/^./, c => c.toUpperCase())), x.item.done && tag('Completed', { name: 'check' })]))))) : h('p', { class: 'empty' }, 'Nothing matches. Try fewer words. Items in Trash are not searched.'),
      n > MOST && h('p', { class: 'small' }, `Showing the first ${MOST}. Add another word to narrow it down.`))].filter(Boolean);
}
const eventDay = e => { const d = String(e.start || '').slice(0, 10); return isDate(d) ? formatDate(d) : ''; };
