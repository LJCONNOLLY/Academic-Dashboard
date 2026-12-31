// Run with: node --test tests/unit.test.mjs     (all data here is invented)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mergeItems } from '../js/merge.js';
import { todayISO, daysBetween, addDays, formatDate, isDate, daysLabel } from '../js/dates.js';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, hidden: true };
globalThis.setInterval = () => 0; // the saving engine's timer is not needed here
const { crunches, possibleCrunches, datesOf, needs } = await import('../js/model.js');

const root = path.join(import.meta.dirname, '..');
const it = (id, title, t = '1') => ({ id, title, updatedAt: t });

test('different items edited on two devices are both kept', () => {
  const r = mergeItems([it('a', 'A'), it('b', 'B')], [it('a', 'A2', '2'), it('b', 'B')], [it('a', 'A'), it('b', 'B2', '3')]);
  assert.deepEqual(r.items.map(i => i.title), ['A2', 'B2']); assert.equal(r.conflicts.length, 0);
});
test('the same item edited twice becomes a choice, never an overwrite', () => {
  const r = mergeItems([it('a', 'A')], [it('a', 'mine', '9')], [it('a', 'theirs', '2')]);
  assert.equal(r.items[0].title, 'theirs'); assert.equal(r.conflicts[0].mine.title, 'mine');
});
test('new items on both sides are both kept', () => {
  assert.equal(mergeItems([], [it('a', 'A')], [it('b', 'B')]).items.length, 2);
});
test('a permanent delete goes through, unless the other side edited the item', () => {
  assert.equal(mergeItems([it('a', 'A')], [it('a', 'A')], []).items.length, 0);
  assert.equal(mergeItems([it('a', 'A')], [], [it('a', 'A')]).items.length, 0);
  assert.equal(mergeItems([it('a', 'A')], [it('a', 'A2', '2')], []).items.length, 1);
  assert.equal(mergeItems([it('a', 'A')], [], [it('a', 'A2', '2')]).items.length, 1);
});
test('today follows New York through both clock changes', () => {
  assert.equal(todayISO(new Date('2027-03-14T04:59:00Z')), '2027-03-13');
  assert.equal(todayISO(new Date('2027-03-14T05:00:00Z')), '2027-03-14');
  assert.equal(todayISO(new Date('2027-03-15T03:59:00Z')), '2027-03-14');
  assert.equal(todayISO(new Date('2027-03-15T04:00:00Z')), '2027-03-15');
  assert.equal(todayISO(new Date('2027-11-08T04:59:00Z')), '2027-11-07');
});
test('dates never shift, including across March 14', () => {
  assert.equal(daysBetween('2027-03-13', '2027-03-15'), 2);
  assert.equal(addDays('2027-03-13', 1), '2027-03-14'); assert.equal(addDays('2027-03-14', 1), '2027-03-15');
  assert.equal(formatDate('2027-03-14'), 'Sun, Mar 14, 2027'); assert.equal(formatDate('2027-03-15'), 'Mon, Mar 15, 2027');
  assert.equal(isDate('2027-02-29'), false); assert.equal(daysLabel('2027-03-13', '2027-03-15'), '2 days overdue');
});
test('offline list names every code file', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const d of ['js', 'css', 'fonts', 'icons']) for (const f of fs.readdirSync(path.join(root, d)))
    if (!f.startsWith('LICENSE')) assert.ok(sw.includes(`'${d}/${f}'`), `${d}/${f} missing from sw.js`);
});
test('no em or en dashes in the site text', () => {
  for (const f of ['index.html', 'README.md', ...fs.readdirSync(path.join(root, 'js')).map(x => 'js/' + x)])
    if (fs.existsSync(path.join(root, f))) assert.ok(!/[\u2013\u2014]/.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
});
const day = (date, x = {}) => ({ date, kind: 'deadline', committed: true, item: { title: date }, ...x });
test('crunch check: 3 inside 14 days warns, 15 days does not', () => {
  assert.equal(crunches([day('2027-03-08'), day('2027-03-14'), day('2027-03-21')], '2027-01-01')[0].length, 3);
  assert.equal(crunches([day('2027-03-08'), day('2027-03-14'), day('2027-03-22')], '2027-01-01').length, 0);
  assert.equal(crunches([day('2027-03-08'), day('2027-03-09', { committed: false }), day('2027-03-10', { kind: 'event' })], '2027-01-01').length, 0);
});
test('undated work is flagged by month', () => {
  const m = possibleCrunches([day('2027-02-14')], [{ item: { approx: '2027-02' } }, { item: { approx: '2027-02' } }], '2027-01-01');
  assert.equal(m[0][0], '2027-02'); assert.equal(m[0][1].undated.length, 2);
});
test('which dates count', () => {
  const one = i => datesOf('x', { id: '1', ...i });
  assert.equal(one({ type: 'opportunity', due: '2027-02-01' })[0].committed, false);
  assert.equal(one({ type: 'opportunity', due: '2027-02-01', decision: 'yes' })[0].committed, true);
  assert.equal(one({ type: 'opportunity', due: '2027-02-01', decision: 'no' }).length, 0);
  assert.equal(one({ type: 'conference', status: 'Accepted', due: '2027-01-01', start: '2027-02-03', end: '2027-02-05' }).length, 1);
  assert.equal(one({ type: 'conference', status: 'Not accepted', start: '2027-02-03' }).length, 0);
  assert.equal(one({ type: 'article', stage: 'Published', due: '2027-02-03' }).length, 0);
  assert.equal(needs({ type: 'article', stage: 'Drafting' })[0].tag, 'Needs date'); assert.equal(needs({ type: 'article', stage: 'Idea' }).length, 0);
});
