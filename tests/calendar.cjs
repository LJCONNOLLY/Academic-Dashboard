// Run with: node tests/calendar.cjs [folder for screenshots]. All data is invented. The clock is set to March 10, 2027.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, connect, saved } = require('./helpers.cjs');
const shots = process.argv[2]; let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const NOW = '2027-03-10T15:00:00Z', b1 = { createdAt: '1', updatedAt: '1', done: false };
const ev = (id, title, start, end, x = {}) => ({ id, title, start, end, allDay: start.length === 10, location: '', source: 'google', ...x });
const feed = (x = {}) => ({ checkedAt: '2027-03-10T14:17:00Z', updatedAt: '2027-03-10T14:17:00Z', sources: { google: { ok: true, updatedAt: '2027-03-10T14:17:00Z', error: '' } }, events: [
  ev('e1', 'Pottery class', '2027-03-10T13:00', '2027-03-10T14:30', { location: 'Studio 4' }), ev('e2', 'Kite festival', '2027-03-13', '2027-03-15'),
  ev('e3', 'Late film', '2027-03-14T22:00', '2027-03-15T00:00'), ev('e4', 'Tea <script>alert(1)</script>', '2027-03-20T09:00', '2027-03-20T10:00'), ...[1, 2, 3, 4].map(n => ev('x' + n, 'Errand ' + n, `2027-03-18T0${n}:00`, `2027-03-18T0${n}:30`))], ...x });
const files = cal => ({ calendar: cal, publications: { items: [{ ...b1, id: 'a1', type: 'article', title: 'Teapots', stage: 'Drafting', due: '2027-03-14' }, { ...b1, id: 'a2', type: 'article', title: 'Lamps', stage: 'Drafting', due: '2027-03-15' }] },
  opportunities: { items: [{ ...b1, id: 'o1', type: 'opportunity', title: 'Spoon call', due: '2027-03-19', decision: '' }] } });

(async () => {
  const site = await serve(), b = await chromium.launch(), errors = [];
  const device = async (gh, width = 1440, tz = 'America/New_York') => {
    const c = await b.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', timezoneId: tz }); c.setDefaultTimeout(8000); await gh.attach(c);
    const p = await c.newPage(); await p.clock.install({ time: new Date(NOW) }); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); });
    await connect(p, site.url); await saved(p); return p;
  };
  const cal = async p => { await p.goto(site.url + '#calendar'); await p.waitForSelector('.cal-bar'); };
  const inDay = (p, d) => p.locator('td', { has: p.locator(`[data-keep="day-${d}"]`) });
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  const groups = [
    async () => { // the right day, from any time zone on the device
      for (const tz of ['America/New_York', 'Asia/Tokyo', 'Pacific/Honolulu']) {
        const p = await device(new FakeGitHub(files(feed())), 1440, tz); await cal(p);
        assert.ok((await inDay(p, '2027-03-14').innerText()).includes('Teapots')); assert.ok((await inDay(p, '2027-03-15').innerText()).includes('Lamps'));
        assert.ok(!(await inDay(p, '2027-03-15').innerText()).includes('Late film')); assert.ok((await inDay(p, '2027-03-14').innerText()).includes('10:00 PM Late film'));
        for (const d of ['13', '14', '15']) assert.ok((await inDay(p, '2027-03-' + d).innerText()).includes('Kite festival')); assert.ok(!(await inDay(p, '2027-03-16').innerText()).includes('Kite'));
        assert.ok((await inDay(p, '2027-03-10').innerText()).includes('Today'));
      }
      pass('deadlines and events are on the right day around March 14, in three device time zones');
    },
    async () => { const p = await device(new FakeGitHub(files(feed()))); await cal(p);
      assert.equal(await inDay(p, '2027-03-19').locator('.chip-optional').count(), 1); assert.equal(await inDay(p, '2027-03-14').locator('.chip-deadline').count(), 1); pass('committed looks solid, optional looks outlined');
      assert.ok((await inDay(p, '2027-03-18').innerText()).includes('2 more')); await inDay(p, '2027-03-18').getByText('2 more').click(); assert.equal(await p.locator('.picked-day .chip').count(), 4); pass('busy days open a full list');
      if (shots) await p.screenshot({ path: shots + '/cal-month-1440.png', fullPage: true });
      await p.getByText('Filters').click(); await p.getByLabel('Google Calendar').uncheck(); assert.equal(await p.locator('td .chip-event').count(), 0); await p.getByLabel('Optional calls').uncheck(); assert.equal(await p.locator('td .chip-optional').count(), 0);
      await p.reload(); await p.waitForSelector('.cal-bar'); assert.equal(await p.locator('td .chip-event').count(), 0); await p.getByText('Filters').click(); await p.getByLabel('Google Calendar').check(); await p.getByLabel('Optional calls').check(); pass('filters work and are remembered');
      await p.getByRole('button', { name: 'Week' }).click(); assert.ok((await p.locator('.cal-bar h2').innerText()).startsWith('Mar 7')); if (shots) await p.screenshot({ path: shots + '/cal-week-1440.png', fullPage: true });
      await p.getByRole('button', { name: 'Next week' }).click(); assert.equal(await p.locator('.cal-bar h2').innerText(), 'Mar 14 to Mar 20, 2027'); pass('week view and moving between weeks');
      await p.getByRole('button', { name: 'Month', exact: true }).click(); for (let i = 0; i < 10; i++) await p.getByRole('button', { name: 'Next month' }).press('Enter'); assert.equal(await p.locator('.cal-bar h2').innerText(), 'January 2028'); pass('month buttons work by keyboard');
      await p.locator('.nav a').first().click(); assert.ok((await p.locator('.one-line').innerText()).includes('Teapots')); assert.ok(!(await p.locator('main').innerText()).includes('Pottery')); pass('Home names the next deadline and leaves events to the Calendar');
    },
    async () => {
      const old = '2027-03-09T14:17:00Z';
      let p = await device(new FakeGitHub(files(feed({ sources: { google: { ok: false, updatedAt: old, error: 'The calendar could not be reached.' }, outlook: { ok: true, updatedAt: old, error: '' } }, updatedAt: old })))); await cal(p);
      let t = await p.locator('main').innerText(); assert.ok(t.includes('The last Google calendar update failed') && t.includes('Mar 9, 9:17 AM')); assert.ok((await inDay(p, '2027-03-14').innerText()).includes('Late film')); pass('a failed update keeps the old events and shows a notice');
      p = await device(new FakeGitHub(files(feed({ checkedAt: old })))); await cal(p); assert.ok((await p.locator('main').innerText()).includes('has not been checked since')); pass('a stopped job is noticed');
      p = await device(new FakeGitHub(files({ updatedAt: null, events: [] }))); await cal(p); t = await p.locator('main').innerText(); assert.ok(t.includes('not connected yet')); assert.ok(t.includes('Teapots')); pass('works with no calendar connected');
      p = await device(new FakeGitHub({ publications: files().publications })); await cal(p); assert.ok((await p.locator('main').innerText()).includes('Teapots')); pass('works with no calendar file at all');
    },
    async () => { const p = await device(new FakeGitHub(files(feed())), 375); await cal(p); assert.ok(await wide(p) <= 0); await p.locator('[data-keep="day-2027-03-14"]').click(); assert.ok((await p.locator('.picked-day').innerText()).includes('Teapots'));
      if (shots) await p.screenshot({ path: shots + '/cal-month-375.png', fullPage: true }); await p.getByRole('button', { name: 'Week' }).click(); assert.ok(await wide(p) <= 0); if (shots) await p.screenshot({ path: shots + '/cal-week-375.png', fullPage: true }); pass('phone: no sideways scrolling, tapping a day lists it'); },
  ];
  const failed = (await Promise.allSettled(groups.map(g => g()))).filter(r => r.status === 'rejected');
  if (failed.length) { failed.forEach(f => console.error(String(f.reason.stack).slice(0, 700))); process.exit(1); }
  assert.deepEqual(errors, []); pass('no script errors or blocked files'); await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
