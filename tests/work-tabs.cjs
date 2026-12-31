// Run with: node tests/phase2.cjs [folder for screenshots]. All data is invented.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, connect, saved, reveal } = require('./helpers.cjs');
const shots = process.argv[2]; let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const base = { createdAt: '1', updatedAt: '1', done: false };
const sample = () => new FakeGitHub({
  publications: { schema: 1, items: [
    { ...base, id: 'a1', type: 'article', title: 'Teapots of the sea', venue: 'Journal of Kettles', stage: 'Drafting', due: day(20), wordMin: 4000, wordMax: 5000, wordsNow: 1500, nextStep: 'Draft the spout section' },
    { ...base, id: 'a2', type: 'article', title: 'A very long invented title about lighthouses, lamps, and the people who dust them', stage: 'Revising', due: day(24) }] },
  conferences: { schema: 1, items: [{ ...base, id: 'c1', type: 'conference', title: 'Kettle Congress', start: day(40), end: day(42), status: '', location: 'Springfield', checks: [{ id: 'k1', group: 'hotel', text: 'Book hotel', done: false }] },
    { ...base, id: 'c2', type: 'commitment', kind: 'Deadline', title: 'Kettle Congress room rate ends', due: day(-2) }] },
  opportunities: { schema: 1, items: [{ ...base, id: 'o1', type: 'opportunity', title: 'Call for spoon essays', due: day(26), decision: '', link: 'https://example.com', notes: 'Be brief', requirements: '200 words' },
    { ...base, id: 'o2', type: 'opportunity', title: 'Old call', due: day(-9), decision: '' }] },
});

(async () => {
  const site = await serve(), b = await chromium.launch(), errors = [];
  const device = async (gh, opt = {}) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', ...opt }); c.setDefaultTimeout(8000);
    await gh.attach(c); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); });
    await connect(p, site.url); await p.waitForSelector('nav', { state: 'attached' }); await saved(p); return p;
  };
  const go = async (p, h) => { await p.goto(site.url + '#' + h); await p.waitForTimeout(150); await reveal(p); };

  // Add, edit, complete, delete, restore on one tab
  const cycle = async (tab, label, file) => {
    const gh = sample(), p = await device(gh); await go(p, tab);
    await p.getByLabel(label, { exact: true }).fill('Invented item'); await p.getByLabel(label, { exact: true }).press('Enter');
    await p.waitForSelector('.back'); await p.waitForTimeout(100); await reveal(p); await p.fill('#f-title', 'Invented item, edited'); await p.fill('#f-notes', 'Line one\nLine <b>two</b>');
    await p.fill('#f-link', 'javascript:alert(1)');
    assert.equal(await p.locator('.link-row a:visible').count(), 0); await p.fill('#f-link', 'https://example.org/x');
    assert.equal(await p.locator('.link-row a:visible').getAttribute('href'), 'https://example.org/x');
    const due = await p.locator('#f-due').count() ? '#f-due' : '#f-start'; await p.fill(due, '2027-03-14'); await saved(p); await p.reload(); await reveal(p);
    assert.equal(await p.inputValue('#f-notes'), 'Line one\nLine <b>two</b>'); assert.equal(await p.inputValue(due), '2027-03-14');
    const it = () => gh.items(file).find(i => i.title === 'Invented item, edited'); assert.equal(it().due || it().start, '2027-03-14');
    await p.getByRole('button', { name: 'Mark complete' }).click(); await saved(p); assert.equal(it().done, true); await p.reload(); await reveal(p); await p.getByRole('button', { name: 'Completed' }).waitFor();
    await p.getByRole('button', { name: 'Delete' }).click(); await saved(p); assert.ok(it().deletedAt); assert.equal(await p.getByRole('link', { name: 'Invented item, edited' }).count(), 0);
    await go(p, 'trash'); await p.getByRole('button', { name: /^Restore:/ }).click(); await saved(p); await p.reload(); await reveal(p); assert.ok(!it().deletedAt);
    pass(`${tab}: add, edit, complete, delete, restore, reload`);
  };

  const groups = [
    () => cycle('articles', 'New article', 'publications'), () => cycle('conferences', 'New conference', 'conferences'),
    () => cycle('conferences', 'New date or commitment', 'conferences'), () => cycle('opportunities', 'New call or fellowship', 'opportunities'),
    async () => { const gh = sample(), p = await device(gh); // every other tab: tasks
      for (const t of ['everything', 'teaching', 'course', 'dissertation', 'exams', 'center', 'jobs', 'ideas']) {
        await go(p, t); const box = p.getByLabel('New task', { exact: true }).last(); await box.fill('Task ' + t); await box.press('Enter'); await p.getByRole('link', { name: 'Task ' + t }).waitFor();
      }
      await saved(p); assert.equal(gh.items('tasks').length, 8); pass('tasks can be added on every other tab');
    },
    async () => { const gh = sample(), p = await device(gh); await go(p, 'articles');
      await p.locator('.board-card').filter({ hasText: 'Teapots' }).dragTo(p.locator('.column[aria-label=Submitted]')); await saved(p);
      assert.equal(gh.items('publications').find(i => i.id === 'a1').stage, 'Submitted'); pass('drag moves a card');
      const m = p.getByLabel('Move Teapots of the sea to'); await m.focus(); await m.selectOption('Accepted'); await saved(p); assert.equal(gh.items('publications').find(i => i.id === 'a1').stage, 'Accepted'); pass('menu moves a card');
      await p.getByRole('button', { name: 'List by deadline' }).click(); assert.ok((await p.locator('.tasks').last().locator('.title').first().innerText()).startsWith('Teapots')); pass('list view sorts by deadline');
      await p.locator('.tasks').last().getByRole('link', { name: /Teapots/ }).click(); await p.waitForSelector('.back'); await reveal(p); await p.getByRole('button', { name: 'Add source' }).click(); await p.keyboard.type('Spouts, a history'); await p.getByRole('button', { name: 'Add link' }).click(); await p.keyboard.type('Draft one');
      await p.fill('#f-feedback', 'Reviewer 2 wants more tea'); await saved(p); const a = gh.items('publications').find(i => i.id === 'a1');
      assert.equal(a.sources[0].text, 'Spouts, a history'); assert.equal(a.drafts[0].text, 'Draft one'); pass('article page keeps sources, draft links, and feedback');
    },
    async () => { const gh = sample(), p = await device(gh); await go(p, 'opportunities');
      assert.ok(await p.getByText('Archive (1)').count()); pass('past calls are archived');
      assert.equal(await p.locator('.task').filter({ hasText: 'spoon' }).getByText('Optional').count(), 1);
      await p.getByLabel('Decision for Call for spoon essays').selectOption('yes'); await p.getByRole('button', { name: 'Add to Articles' }).click(); await saved(p);
      const made = gh.items('publications').find(i => i.fromCall === 'o1'); assert.equal(made.due, day(26)); assert.ok(made.notes.includes('200 words')); assert.equal(gh.items('opportunities').find(i => i.id === 'o1').movedTo, made.id); pass('Yes creates an article card');
      await go(p, 'everything'); const t = await p.locator('main').innerText(); assert.ok(t.includes('3 committed deadlines close together')); assert.ok(t.includes('Dates that passed (1)')); assert.ok(!t.includes('Old call'));
      pass('Everything else: crunch check counts the new card once, overdue shown, old optional calls are not overdue');
      await go(p, 'articles--a1'); await p.getByRole('button', { name: 'Make top priority' }).click(); await go(p, 'everything'); assert.ok((await p.locator('.card').filter({ hasText: 'Top 3' }).innerText()).includes('Teapots')); pass('top priorities');
      await go(p, 'home'); assert.deepEqual(await p.locator('.bar-name').allInnerTexts(), ['Dissertation', 'Exams', 'Articles', 'Teaching', 'Course', 'Conferences']); await p.locator('.bar-row', { hasText: 'Articles' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); assert.ok(p.url().endsWith('#articles')); await go(p, 'todo'); const all = await p.locator('main').innerText(); for (const x of ['Teapots of the sea', 'Kettle Congress']) assert.ok(all.includes(x), x); pass('Home has six bars that open their pages by keyboard, and the to-do list has every project');
    },
    async () => { const gh = sample(), p = await device(gh), m = await device(gh, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
      for (const [q, w] of [[p, 1440], [m, 375]]) for (const h of ['home', 'everything', 'articles', 'articles--a1', 'conferences', 'conferences--c1', 'conferences--c2', 'opportunities', 'opportunities--o1', 'jobs']) {
        await go(q, h); const r = await q.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, junk: /\[object|undefined|NaN|\bnull\b/.test(document.body.innerText),
          tiny: [...document.querySelectorAll('main button, main input, main select, main textarea')].filter(e => e.offsetParent && !e.labels?.length && !e.getAttribute('aria-label') && !e.textContent.trim()).length }));
        assert.ok(r.wide <= 0, `${h} at ${w} scrolls sideways`); assert.ok(!r.junk, `${h} shows junk text`); assert.equal(r.tiny, 0, `${h} has a control without a name`);
        if (shots) await q.screenshot({ path: `${shots}/p2-${h}-${w}.png`, fullPage: true });
      }
      pass('no sideways scrolling, junk text, or unnamed controls at 375 and 1440');
    },
  ];
  const failed = (await Promise.allSettled(groups.map(g => g()))).filter(r => r.status === 'rejected');
  if (failed.length) { failed.forEach(f => console.error(String(f.reason.stack).slice(0, 700))); process.exit(1); }
  assert.deepEqual(errors, []); pass('no script errors or blocked files');
  await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
