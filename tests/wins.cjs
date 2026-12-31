// Run with: node tests/wins.cjs [folder for screenshots]. All data is invented. The clock is set to May 20, 2027.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, connect, saved, reveal } = require('./helpers.cjs');
const shots = process.argv[2]; let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const b1 = { createdAt: '1', updatedAt: '1', done: false };
const NAMES = [['home', 'Home', 'Overview'], ['calendar', 'Calendar', 'Overview'], ['articles', 'Papers', 'Research', 'publications'], ['exams', 'Exams', 'Research', 'exams'], ['dissertation', 'Dissertation', 'Research', 'dissertation'], ['conferences', 'Conferences', 'Work', 'conferences']];
const step = (id, text, done = false) => ({ id, text, due: '', done });
const sample = (extra = {}) => new FakeGitHub({
  settings: { items: NAMES.map(([id, name, group, file], order) => ({ ...b1, id, type: 'tab', kind: id, name, group, icon: 'folder', file: file || null, order, hidden: false })) },
  publications: { items: [{ ...b1, id: 'a1', type: 'article', title: 'Teapots', stage: 'Drafting', due: '2027-08-01', steps: [step('s1', 'Boil', true), step('s2', 'Pour')] }] },
  conferences: { items: [{ ...b1, id: 'c1', type: 'conference', title: 'Lantern Days', status: 'Accepted', start: '2027-10-02', end: '2027-10-03', checks: [] }] },
  ...extra,
});
(async () => {
  const site = await serve(), b = await chromium.launch(), errors = [];
  const device = async (gh, opt = {}) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', ...opt }); c.setDefaultTimeout(8000); await gh.attach(c);
    const p = await c.newPage(); await p.clock.install({ time: new Date('2027-05-20T15:00:00Z') }); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); });
    await connect(p, site.url); await saved(p); return p;
  };
  const go = async (p, h) => { await p.goto(site.url + '#' + h); await p.waitForTimeout(150); await reveal(p); };
  const wins = gh => gh.items('wins').filter(i => i.type === 'win' && !i.deletedAt);
  const undo = p => p.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  const groups = [
    async () => {
      const gh = sample(), p = await device(gh), q = await device(gh);
      assert.deepEqual((await p.locator('nav a .nav-name').allInnerTexts()).slice(0, 4), ['Home', 'To-do list', 'Dissertation', 'Exams']); assert.ok((await p.locator('#nav-rest').textContent()).includes('Wins')); pass('the Wins tab joins a menu that was saved without it');
      await go(p, 'wins'); await p.getByRole('button', { name: 'Log a win: Read' }).click(); await p.locator('#toast', { hasText: 'Logged: Read' }).waitFor(); await saved(p); assert.equal(wins(gh)[0].size, '1'); assert.equal(wins(gh)[0].date, '2027-05-20');
      await go(q, 'wins'); await q.clock.runFor(21000); await q.getByRole('link', { name: 'Read', exact: true }).waitFor(); pass('one tap logs a win, and another device shows it within 20 seconds');
      await p.getByRole('button', { name: 'Log a win: Read' }).click(); await undo(p); await saved(p); assert.equal(wins(gh).length, 1); pass('Undo removes a tap');
    },
    async () => {
      const gh = sample(), p = await device(gh); await go(p, 'wins');
      await p.getByLabel('What did you get done?').fill('Defended <img src=x onerror=alert(1)>'); await p.locator('#qa-win-area').selectOption('exams'); await p.fill('#qa-win-date', '2027-03-09'); await p.getByRole('button', { name: 'Milestone', exact: true }).click(); await p.getByRole('button', { name: 'Log it' }).click();
      await p.locator('.yay.on').waitFor(); assert.ok((await p.locator('.yay').innerText()).includes('You did it!')); assert.ok(await p.locator('canvas.confetti').isVisible()); assert.equal(await p.locator('main img, .yay img').count(), 0);
      await saved(p); assert.equal(wins(gh)[0].size, '3'); assert.equal(await p.locator('#qa-win').inputValue(), ''); assert.equal(await p.getByRole('button', { name: 'Small win' }).getAttribute('aria-pressed'), 'true');
      const pot = p.getByRole('button', { name: /^Done: Defended .*Mar 9$/ }); await pot.focus(); await p.keyboard.press('Enter'); await p.locator('.pot-info', { hasText: 'Done: Defended <img' }).waitFor(); pass('a milestone gets a pot, a celebration, and shows typed text exactly');
      await p.locator('.pot-info a').click(); await p.fill('#f-title', 'Defended'); await p.locator('#f-size').selectOption('2'); await p.fill('#f-date', '2027-03-10'); await saved(p); await p.reload(); await reveal(p); assert.equal(await p.inputValue('#f-title'), 'Defended'); assert.equal(wins(gh)[0].date, '2027-03-10'); assert.equal(await p.getByRole('button', { name: 'Mark complete' }).count(), 0);
      await go(p, 'wins'); assert.equal(await p.getByRole('button', { name: /^Done:/ }).count(), 0); await p.getByRole('button', { name: 'Delete: Defended' }).click(); await saved(p); assert.equal(wins(gh).length, 0); await go(p, 'trash'); await p.getByRole('button', { name: 'Restore: Defended' }).click(); await saved(p); assert.equal(wins(gh).length, 1); pass('edit, reload, delete, and restore a win');
      await go(p, 'wins'); for (const n of ['Coming up: Teapots, Aug 1', 'Coming up: Lantern Days, Conference Oct 2']) assert.equal(await p.getByRole('button', { name: n }).count(), 1); pass('dates ahead stand as dashed pots');
    },
    async () => {
      const gh = sample(), p = await device(gh); await go(p, 'articles--a1'); const box = p.getByLabel('Complete: Pour'); await box.click(); await saved(p); await p.getByRole('button', { name: /^Show finished steps/ }).click();
      assert.deepEqual(wins(gh).map(w => [w.title, w.size, w.area]).sort(), [['Finished every step: Teapots', '2', 'writing'], ['Pour (Teapots)', '1', 'writing']]); await box.uncheck(); await saved(p); assert.equal(wins(gh).length, 0); await box.click(); await saved(p); assert.equal(wins(gh).length, 2);
      await p.getByRole('button', { name: 'Mark complete' }).first().click(); await saved(p); assert.equal(wins(gh).length, 2); await box.uncheck(); await saved(p); assert.equal(wins(gh).length, 0); pass('finishing steps logs wins once, and unchecking takes them back');
      await go(p, 'articles'); const move = p.getByLabel('Move Teapots to'), to = async x => { await move.selectOption(x); await saved(p); };
      await to('Submitted'); assert.deepEqual(wins(gh).map(w => [w.title, w.size]), [['Submitted: Teapots', '3']]); await to('Drafting'); assert.equal(wins(gh).length, 0);
      await to('Submitted'); await to('Revising'); assert.equal(wins(gh).length, 1); await to('Submitted'); await to('Accepted'); await to('Published'); assert.deepEqual(wins(gh).map(w => w.title.split(':')[0]).sort(), ['Accepted', 'Published', 'Resubmitted', 'Submitted']); pass('article stages log milestones, including a resubmission');
      await undo(p); await saved(p); assert.equal(wins(gh).length, 3); assert.equal(gh.items('publications')[0].stage, 'Published'); pass('Undo keeps the article but drops its win');
      await go(p, 'everything'); await p.locator('#qa-title').fill('Buy tea'); await p.keyboard.press('Enter'); await p.getByLabel('Complete: Buy tea').check(); await saved(p); assert.ok(wins(gh).some(w => w.title === 'Finished: Buy tea' && w.size === '1')); pass('a finished task counts as a small win');
    },
    async () => {
      const gh = sample(), p = await device(gh); await go(p, 'wins'); await p.getByRole('button', { name: 'Change these buttons' }).click(); const n = p.locator('#tap-everyday-graded-name'); await n.fill('Glazed'); await n.press('Tab'); await p.fill('#qa-tap', 'Swept <b>up</b>'); await p.keyboard.press('Enter'); await p.getByRole('button', { name: 'Delete the button: Sent it' }).click(); await p.getByRole('button', { name: 'Move Read up' }).click(); await saved(p); await p.reload(); await reveal(p); await p.waitForSelector('.taps');
      assert.deepEqual(await p.locator('.taps .btn').allInnerTexts(), ['Read', 'Wrote', 'Revised', 'Glazed', 'Met with someone', 'Showed up on a hard day', 'Swept <b>up</b>']); await p.getByRole('button', { name: 'Log a win: Glazed' }).click(); await saved(p); assert.equal(wins(gh)[0].title, 'Glazed'); pass('everyday buttons can be renamed, added, deleted, and reordered');
      await go(p, 'site-settings'); await p.getByRole('button', { name: 'Hide Wins' }).click(); await saved(p); assert.ok(!(await p.locator('nav').innerText()).includes('Wins')); assert.equal(gh.items('settings').filter(t => t.kind === 'wins').length, 1); pass('hiding the Wins tab takes it out of the menu and keeps it');
    },
    async () => {
      const gh = sample(), p = await device(gh); await go(p, 'dissertation'); await p.getByRole('button', { name: 'Writing log' }).click(); await p.getByRole('button', { name: 'Add a session by hand' }).click(); await p.fill('#qa-hand-minutes', '40'); await p.getByRole('button', { name: 'Add to the log' }).click(); await saved(p); assert.equal(wins(gh)[0].title, 'Wrote for 40 minutes');
      await p.getByRole('button', { name: /^Delete the session/ }).click(); await saved(p); assert.equal(wins(gh).length, 0); await undo(p); await saved(p); assert.equal(wins(gh).length, 1); pass('writing sessions count, and leave with their win');
    },
    async () => {
      const gh = sample(), p = await device(gh, { reducedMotion: 'reduce' }); await go(p, 'wins'); await p.getByRole('button', { name: 'Milestone', exact: true }).click(); await p.getByLabel('What did you get done?').fill('Calm one'); await p.keyboard.press('Enter'); await p.getByRole('button', { name: /^Done: Calm one/ }).waitFor(); assert.equal(await p.locator('canvas.confetti').count(), 0); pass('no confetti for reduced motion');
    },
    async () => {
      const A = ['writing', 'talks', 'exams', 'teaching', 'other'], T = ['Glazed a chapter', 'Sifted notes', 'Lit the kiln', 'Swept the studio'];
      const many = Array.from({ length: 300 }, (_, i) => ({ ...b1, id: `m${i}`, type: 'win', title: T[i % 4], area: A[(i * 7) % 5], size: i % 60 === 5 ? '3' : i % 7 ? '1' : '2', date: new Date(Date.UTC(2027, 0, 2 + Math.floor(i * .45))).toISOString().slice(0, 10) }));
      const few = many.filter((_, i) => i % 13 === 5);
      for (const [name, items] of [['many', many], ['few', few]]) {
        const p = await device(sample({ wins: { items } }));
        for (const w of [1440, 375]) { await p.setViewportSize({ width: w, height: 1300 }); for (const h of ['wins', 'home']) { await go(p, h); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (shots) await p.screenshot({ path: `${shots}/${name}-${h}-${w}.png` }); } }
      }
      pass('a full year of 300 wins draws, with no sideways scroll at 1440 or 375');
    },
  ];
  const failed = [], queue = [...groups]; await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await queue.shift()().catch(e => failed.push(e)); }));
  if (errors.length) console.error('PAGE ERRORS', errors.slice(0, 5));
  if (failed.length) { failed.forEach(f => console.error(String(f.stack).slice(0, 900))); process.exit(1); }
  assert.deepEqual(errors, []); pass('no script errors or blocked files'); await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
