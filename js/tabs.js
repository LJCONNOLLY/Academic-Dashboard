// Tab names live in settings.json in the private repo. The generic names here
// are only used if that file is missing.
import { store } from './store.js';
import { daysBetween, isDate, todayISO } from './dates.js';

const FALLBACK = [
  ['home', 'Home', 'Overview', 'home', null],
  ['calendar', 'Calendar', 'Overview', 'calendar', null],
  ['teaching', 'Teaching', 'Courses', 'video', 'teaching'],
  ['course', 'Course', 'Courses', 'chat', 'course'],
  ['dissertation', 'Dissertation', 'Research', 'book', 'dissertation'],
  ['exams', 'Exams', 'Research', 'list', 'exams'],
  ['articles', 'Articles', 'Research', 'pen', 'publications'],
  ['conferences', 'Conferences', 'Professional', 'people', 'conferences'],
  ['opportunities', 'Opportunities', 'Professional', 'megaphone', 'opportunities'],
  ['center', 'Projects', 'Professional', 'mic', 'projects'],
  ['jobs', 'Jobs', 'Professional', 'briefcase', 'jobs'],
  ['ideas', 'Ideas', 'Capture', 'bulb', 'ideas'],
].map(([kind, name, group, icon, file], order) => ({ id: kind, type: 'tab', kind, name, group, icon, file, order }));

export function allTabs() {
  const saved = store.items('settings').filter(i => i.type === 'tab');
  return (saved.length ? saved : FALLBACK).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}
export const visibleTabs = () => allTabs().filter(t => !t.hidden);

// A deadline counts as committed unless it is an optional call not marked Yes.
export const isCommitted = item => !item.optional || item.decision === 'yes';
export const isOpen = item => !item.done && !item.deletedAt;

export function tabFor(file, item) {
  const tabs = allTabs();
  return tabs.find(t => t.id === item.tab) || tabs.find(t => t.file && t.file === file);
}

// { tabId: number of open deadlines from today through the next 14 days }
export function upcomingCounts(today = todayISO()) {
  const counts = {};
  for (const { file, item } of store.all()) {
    if (!isDate(item.due) || !isOpen(item)) continue;
    const n = daysBetween(today, item.due);
    const tab = n >= 0 && n <= 14 && tabFor(file, item);
    if (tab) counts[tab.id] = (counts[tab.id] || 0) + 1;
  }
  return counts;
}
