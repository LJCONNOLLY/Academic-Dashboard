// Dates. Deadlines are plain "YYYY-MM-DD" strings and are never turned into a
// moment in time, so they cannot shift by a day. "Today" is always New York.
export const ZONE = 'America/New_York';

export function todayISO(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export function hourNow(now = new Date()) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' }).format(now));
}

export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const dayNumber = s => Date.parse(s + 'T00:00:00Z') / 864e5;

export const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
export const addDays = (s, n) => new Date((dayNumber(s) + n) * 864e5).toISOString().slice(0, 10);

export function formatDate(s, opts = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!isDate(s)) return '';
  return new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z'));
}
export const formatLong = s => formatDate(s, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export function daysLabel(due, today = todayISO()) {
  const n = daysBetween(today, due);
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  if (n > 1) return `${n} days left`;
  return n === -1 ? 'Was due yesterday' : `Was due ${-n} days ago`;
}

export function formatStamp(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'time unknown';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(d);
}
