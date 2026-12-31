// Run with: node tests/phase1.cjs [folder for screenshots]. The four groups run at the same time.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, connect, saved, TOKEN } = require('./helpers.cjs');
const shots = process.argv[2];
let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const names = p => p.$$eval('.task .title', els => els.map(e => e.textContent));
const open = async (p, n) => { if (!/#\/home$/.test(p.url())) await p.locator('.nav a').first().click(); await p.locator('.task .title').getByText(n, { exact: true }).click(); await p.waitForSelector('#f-title'); };
const edit = async (p, from, to) => { await open(p, from); await p.fill('#f-title', to); };
const back = p => p.locator('.nav a').first().click();

(async () => {
  const site = await serve(); const b = await chromium.launch(); const errors = [];
  const device = async (gh, opt = {}) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', ...opt });
    c.setDefaultTimeout(8000);
    await gh.attach(c); const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); });
    return p;
  };
  const add = async (p, t, due) => { await p.fill('#qa-title', t); if (due) await p.fill('#qa-due', due); await p.locator('.quick button').first().click(); };
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

  const groups = [async () => { // Connect
    const gh = new FakeGitHub(); const p = await device(gh);
    await p.goto(site.url); assert.equal(await p.locator('nav').count(), 0);
    if (shots) await p.screenshot({ path: shots + '/connect-1440.png' });
    pass('without a token only the Connect screen shows');
    await connect(p, site.url, 'ghp_classic'); await p.getByText('classic token').waitFor();
    await connect(p, site.url, 'github_pat_wrong'); await p.getByText('did not accept the token').waitFor();
    gh.isPrivate = false; await connect(p, site.url); await p.getByText('is public').waitFor();
    assert.equal(await p.evaluate(() => localStorage.length), 0); pass('classic tokens, wrong tokens, and public repos are refused, and nothing is stored');
    gh.isPrivate = true; await connect(p, site.url); await p.waitForSelector('nav');
    assert.equal(await p.locator('meta[name=robots][content*=noindex]').count(), 1); pass('connects, noindex present');

    // Add, edit, complete, delete, restore
    await add(p, '<img src=x onerror=alert(1)> Café 📚', day(3)); await saved(p);
    assert.equal(gh.items('tasks').length, 1); assert.equal(await p.locator('main img').count(), 0); pass('typed HTML is shown as plain text and accents survive');
    assert.equal(await p.locator('.nav [aria-current] .count').innerText().then(t => t.trim()[0]), '1'); pass('menu counts deadlines in the next 14 days');
    const w = gh.writes; await p.locator('.task .title').click(); await p.locator('#f-title').click(); await p.keyboard.press('End');
    await p.keyboard.type(' edited in one go', { delay: 40 });
    assert.equal(await p.locator('.status').innerText(), 'Saving'); await saved(p);
    assert.equal(gh.writes, w + 1); assert.ok(gh.items('tasks')[0].title.endsWith('edited in one go')); pass('typing autosaves once, after the pause');
    await back(p); await p.locator('.task input[type=checkbox]').check(); await saved(p); await p.reload(); await p.waitForSelector('.task.done'); pass('complete survives reload');
    await p.getByRole('button', { name: /^Delete:/ }).click(); await saved(p); assert.ok(gh.items('tasks')[0].deletedAt);
    await p.locator('.nav').getByText('Trash').click(); await p.getByRole('button', { name: /^Restore:/ }).click(); await saved(p);
    await p.goto(site.url + '#/home'); await p.reload(); await p.waitForSelector('.task'); pass('delete goes to Trash and restores after reload');
    await p.getByRole('button', { name: /^Delete:/ }).click(); await p.goto(site.url + '#/trash');
    await p.getByRole('button', { name: /^Delete forever:/ }).click(); await p.locator('dialog').getByRole('button', { name: 'Delete forever' }).click();
    await saved(p); assert.equal(gh.items('tasks').length, 0); pass('delete forever');
    await p.goto(site.url + '#/settings'); await p.locator('main').getByRole('button', { name: 'Disconnect' }).click();
    await p.locator('dialog').getByRole('button', { name: 'Disconnect' }).click(); await p.waitForSelector('#token');
    assert.equal(await p.evaluate(() => localStorage.length), 0); pass('disconnect erases the token and every saved copy');
  }, async () => { // Two devices
    const gh = new FakeGitHub({ tasks: { schema: 1, items: [{ id: 'x', type: 'task', title: 'Shared', updatedAt: '1' }, { id: 'y', type: 'task', title: 'Other', updatedAt: '1' }] } });
    const A = await device(gh), B = await device(gh);
    for (const p of [A, B]) { await connect(p, site.url); await p.waitForSelector('.task'); }
    await edit(A, 'Shared', 'Edited on A'); await edit(B, 'Other', 'Edited on B'); await back(A); await back(B);
    await add(A, 'New on A'); await add(B, 'New on B'); await saved(A); await saved(B);
    assert.deepEqual(gh.items('tasks').map(i => i.title).sort(), ['Edited on A', 'Edited on B', 'New on A', 'New on B']); pass('two devices editing different items at once: nothing lost');
    for (const p of [A, B]) { await back(p); await p.reload(); await p.waitForSelector('.task'); await saved(p); assert.equal((await names(p)).length, 4); }
    await edit(A, 'Edited on A', 'Version A'); await saved(A);
    // B has not heard about it yet
    await edit(B, 'Edited on A', 'Version B');
    await B.getByText('was edited in two places').waitFor(); await B.waitForTimeout(500);
    assert.ok(gh.items('tasks').some(i => i.title === 'Version A')); await B.reload();
    await B.getByRole('button', { name: 'Choose a version' }).click();
    if (shots) await B.screenshot({ path: shots + '/conflict-1440.png' });
    const d = await B.locator('dialog').innerText(); assert.ok(d.includes('Version A') && d.includes('Version B')); pass('same item edited twice: both versions shown, even after a reload');
    await B.locator('dialog').getByRole('button', { name: 'Keep both' }).click(); await saved(B);
    const t = gh.items('tasks').map(i => i.title); assert.ok(t.includes('Version A') && t.includes('Version B')); pass('keep both');
    await A.reload(); await saved(A); await B.waitForTimeout(400);
    await edit(A, 'New on A', 'Second A'); await saved(A); await edit(B, 'New on A', 'Second B');
    await B.getByRole('button', { name: 'Choose a version' }).click(); await B.locator('dialog').getByRole('button', { name: 'Use this device' }).click(); await saved(B);
    assert.ok(gh.items('tasks').some(i => i.title === 'Second B')); assert.equal(await B.locator('.banners .notice').count(), 0); pass('use this device');
  }, async () => { // Offline, with the real offline support switched on
    const gh = new FakeGitHub(); const p = await device(gh, { serviceWorkers: 'allow' });
    await connect(p, site.url); await p.waitForSelector('nav'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800);
    await p.context().setOffline(true); await add(p, 'Written offline'); await p.waitForTimeout(2600);
    assert.equal(await p.locator('.status').innerText(), 'Offline'); assert.equal(gh.items('tasks').length, 0);
    await p.reload(); await p.waitForSelector('.task'); assert.deepEqual(await names(p), ['Written offline']); pass('offline: the site reopens and the edit is still there');
    await p.context().setOffline(false); await saved(p); assert.equal(gh.items('tasks')[0].title, 'Written offline'); pass('reconnect: the edit syncs');
    gh.fail = 500; await add(p, 'During an outage'); await p.waitForFunction(() => document.querySelector('.status').textContent === 'Error');
    gh.fail = null; await p.getByRole('button', { name: 'Try again' }).click(); await saved(p); assert.equal(gh.items('tasks').length, 2); pass('GitHub errors show Error, then recover');
  }, async () => { // Layout, keyboard
    const gh = new FakeGitHub({ tasks: { schema: 1, items: [{ id: 'a', type: 'task', title: 'Water the office fern', due: day(2), updatedAt: '1' }, { id: 'b', type: 'task', title: 'Return library books', due: day(-1), updatedAt: '1' }, { id: 'c', type: 'task', title: 'Pack lunch', done: true, updatedAt: '1' }] } });
    const p = await device(gh); await connect(p, site.url); await p.waitForSelector('.task');
    if (shots) await p.screenshot({ path: shots + '/home-1440.png' });
    await p.getByRole('button', { name: 'Collapse menu to icons' }).click(); await p.reload(); await p.waitForSelector('.narrow');
    if (shots) await p.screenshot({ path: shots + '/home-narrow-1440.png' }); pass('menu collapses and stays collapsed');
    await p.getByRole('button', { name: 'Show tab names' }).click();
    const m = await device(gh, { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }); await m.goto(site.url);
    if (shots) await m.screenshot({ path: shots + '/connect-375.png' });
    await connect(m, site.url); await m.waitForSelector('.task');
    for (const q of [p, m]) assert.equal(await q.locator('.nav a').count(), 14, 'every tab is in the menu');
    for (const q of [p, m]) assert.ok(!(await q.innerText('body')).includes('[object'));
    for (const q of [p, m]) for (const id of await q.$$eval('.nav a', a => a.map(x => x.getAttribute('href')))) {
      await q.goto(site.url + id); await q.waitForTimeout(60);
      const wide = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(wide <= 0, `${id} scrolls sideways by ${wide}`);
    }
    pass('no sideways scrolling on any page at 375 and 1440');
    await m.goto(site.url + '#/home'); await m.waitForTimeout(200); if (shots) await m.screenshot({ path: shots + '/home-375.png' });
    await m.getByRole('button', { name: 'Menu' }).focus(); await m.keyboard.press('Enter'); await m.waitForTimeout(350);
    if (shots) await m.screenshot({ path: shots + '/menu-375.png' });
    assert.ok(await m.evaluate(() => document.getElementById('nav').contains(document.activeElement)));
    await m.keyboard.press('Escape'); assert.equal(await m.evaluate(() => document.activeElement.textContent), 'Menu'); pass('phone menu opens and closes by keyboard and returns focus');
  }];
  const failed = (await Promise.allSettled(groups.map(g => g()))).filter(r => r.status === 'rejected');
  if (failed.length) { failed.forEach(f => console.error(f.reason)); process.exit(1); }
  assert.deepEqual(errors, []); pass('no script errors or blocked files');
  await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
