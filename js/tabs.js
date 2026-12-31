// Tab names live in settings.json in the private repo. The generic names here
// are only used if that file is missing.
import { store } from './store.js';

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

export function tabFor(file, item) {
  const tabs = allTabs();
  return tabs.find(t => t.id === item.tab) || tabs.find(t => t.file && t.file === file);
}
