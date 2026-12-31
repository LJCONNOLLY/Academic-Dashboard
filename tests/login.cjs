// Run with: node tests/login.cjs [folder for screenshots]. The passwords and keys here are invented.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, saved, TOKEN } = require('./helpers.cjs');
const shots = process.argv[2]; let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const GOOD = 'seven teapots sailing past a lighthouse', NEXT = 'nine quiet kettles under the old bridge';
const stored = p => p.evaluate(() => Object.keys(localStorage).length);
(async () => {
  const site = await serve(), b = await chromium.launch(), errors = [], gh = new FakeGitHub({ publications: { items: [{ id: 'a', type: 'article', stage: 'Idea', title: 'Dust the lamps', updatedAt: '1' }] } });
  const device = async (width = 1440) => { const c = await b.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' }); c.setDefaultTimeout(20000); await gh.attach(c); const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); }); return p; };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const a = await device(); await a.goto(site.url); await a.waitForSelector('#token'); assert.equal(await a.locator('nav').count(), 0); assert.ok(!(await a.innerText('body')).includes('lamps')); pass('a visitor sees only the setup screen');
  const go = a.getByRole('button', { name: 'Finish setup' }), key = a.locator('#token'), p1 = a.locator('#new-password'), p2 = a.locator('#new-password-2'), says = t => a.locator('.notice').getByText(t).waitFor();
  if (shots) { await a.screenshot({ path: shots + '/setup-1440.png', fullPage: true }); const m = await device(375); await m.goto(site.url); await m.waitForSelector('#token'); assert.ok(await fits(m)); await m.screenshot({ path: shots + '/setup-375.png', fullPage: true }); }
  await key.fill('ghp_classic'); await p1.fill(GOOD); await p2.fill(GOOD); await go.click(); await says('classic key');
  await key.fill('github_pat_wrong'); await go.click(); await says('did not accept the key'); await key.fill(TOKEN);
  gh.isPrivate = false; await go.click(); await says('is public'); gh.isPrivate = true;
  gh.readOnly = true; await go.click(); await says('must be set to Read and write'); gh.readOnly = false;
  gh.noSite = 403; await go.click(); await says('choose both repositories'); gh.noSite = null; pass('wrong, classic, read-only and too-narrow keys are explained');
  await p2.fill(GOOD + 'x'); await go.click(); await says('do not match'); await p1.fill('short'); await go.click(); await says('at least 12');
  await p1.fill('Teapotted9876#$'); await a.getByText('common pattern').waitFor(); assert.equal(await stored(a), 0); assert.ok(!gh.login); pass('weak or mismatched passwords are caught, and nothing was stored so far');
  await a.getByRole('button', { name: 'Suggest a strong password' }).click(); assert.equal((await p1.inputValue()).split(' ').length, 6); assert.equal(await p1.inputValue(), await p2.inputValue()); pass('suggests six random words');
  await p1.fill(GOOD); await p2.fill(GOOD); await go.click(); await a.locator('.work-list .title', { hasText: 'Dust the lamps' }).waitFor(); await saved(a);
  const text = gh.login.text, box = JSON.parse(text); assert.ok(!/github_pat|teapots|tester|sample/.test(text + Buffer.from(box.data, 'base64').toString('latin1')));
  assert.ok(!(await a.evaluate(() => JSON.stringify(localStorage))).includes('teapots')); pass('one screen sets everything up, and the saved login reveals no key, password, or repository name');
  site.login = text;
  for (const w of [1440, 375]) {
    const p = await device(w); await p.goto(site.url); await p.waitForSelector('#password'); assert.equal(await p.locator('nav').count(), 0); assert.equal(await p.locator('#token').count(), 0);
    if (shots) await p.screenshot({ path: `${shots}/login-${w}.png` }); assert.ok(await fits(p));
    await p.fill('#password', 'wrong password here'); await p.keyboard.press('Enter'); await p.getByText('did not work').waitFor(); assert.equal(await stored(p), 0);
    await p.fill('#password', '  ' + GOOD + ' '); await p.keyboard.press('Enter'); await p.locator('.work-list .title', { hasText: 'Dust the lamps' }).waitFor(); await saved(p); await p.reload(); await p.locator('.work-list .title', { hasText: 'Dust the lamps' }).waitFor();
    if (w === 1440) { await p.goto(site.url + '#site-settings'); await p.locator('main').getByRole('button', { name: /^Sign out/ }).click(); await p.locator('dialog').getByRole('button', { name: 'Sign out' }).click(); await p.waitForSelector('#password'); assert.equal(await stored(p), 0);
      await p.getByRole('button', { name: 'Set up again' }).click(); await p.waitForSelector('#token'); await p.getByRole('button', { name: 'Use my password instead' }).click(); gh.fail = 401; await p.fill('#password', GOOD); await p.keyboard.press('Enter'); await p.getByText('has expired or was deleted').waitFor(); gh.fail = null; }
  }
  pass('other devices need only the password, stay signed in, refuse wrong ones, and sign out cleanly'); pass('an expired key is explained');
  await a.goto(site.url + '#site-settings'); await a.getByText('Change your password').click(); await p1.fill(NEXT); await p2.fill(NEXT); if (shots) await a.screenshot({ path: shots + '/settings-password.png', fullPage: true });
  await a.getByRole('button', { name: 'Change password' }).click(); await a.getByText('Password changed').waitFor(); assert.notEqual(gh.login.text, text); site.login = gh.login.text;
  const n = await device(); await n.goto(site.url); await n.fill('#password', GOOD); await n.keyboard.press('Enter'); await n.getByText('did not work').waitFor(); await n.fill('#password', NEXT); await n.keyboard.press('Enter'); await n.locator('.work-list .title', { hasText: 'Dust the lamps' }).waitFor(); pass('the password can be changed in Settings, and the old one stops working');
  site.login = '{"login":1,"rounds":1}'; const q = await device(); await q.goto(site.url); await q.waitForSelector('#token'); pass('a damaged login file falls back to setup');
  assert.deepEqual(errors, []); await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
