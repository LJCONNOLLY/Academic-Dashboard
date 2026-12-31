// Run with: node tests/login.cjs [folder for screenshots]. The password and token here are invented.
const { chromium } = require('playwright'); const assert = require('assert');
const { serve, FakeGitHub, connect, saved, TOKEN } = require('./helpers.cjs');
const shots = process.argv[2]; let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };
const GOOD = 'seven teapots sailing past a lighthouse';
(async () => {
  const site = await serve(), b = await chromium.launch(), errors = [], gh = new FakeGitHub({ tasks: { items: [{ id: 'a', type: 'task', title: 'Dust the lamps', updatedAt: '1' }] } });
  const device = async (width = 1440) => { const c = await b.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' }); c.setDefaultTimeout(15000); await gh.attach(c); const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) errors.push(m.text()); }); return p; };
  const a = await device();
  gh.readOnly = true; await connect(a, site.url); await a.getByText('must be set to Read and write').waitFor(); gh.readOnly = false; pass('a read-only token is caught before it is saved');
  await connect(a, site.url); await a.waitForSelector('nav'); await a.goto(site.url + '#/settings');
  const p1 = a.getByLabel('New password', { exact: true }), p2 = a.getByLabel('Type it again', { exact: true }), make = a.getByRole('button', { name: 'Create login code' });
  await p1.fill('short'); await p2.fill('short'); await make.click(); await a.locator('.notice').getByText('at least 12').waitFor();
  await p1.fill('Teapotted9876#$'); await a.getByText('common pattern').waitFor(); pass('short passwords are refused, guessable ones get a warning');
  await p1.fill(GOOD); await p2.fill(GOOD + 'x'); await make.click(); await a.getByText('do not match').waitFor();
  await a.getByRole('button', { name: 'Suggest a strong password' }).click(); assert.equal((await p1.inputValue()).split(' ').length, 6); assert.equal(await p1.inputValue(), await p2.inputValue()); pass('suggests six random words');
  await p1.fill(GOOD); await p2.fill(GOOD); await make.click(); const code = await a.getByLabel('Login code', { exact: true }).inputValue();
  if (shots) await a.screenshot({ path: shots + '/login-setup.png', fullPage: true });
  assert.ok(!code.includes(TOKEN) && !code.includes('github_pat') && !code.includes('teapots') && !code.includes('tester'));
  const box = JSON.parse(code); assert.ok(!Buffer.from(box.data, 'base64').toString('latin1').includes('github_pat'));
  assert.ok(!(await a.evaluate(() => JSON.stringify(localStorage))).includes('teapots')); pass('the login code reveals no token, password, or repository name, and the password is not stored');
  site.login = code;
  for (const w of [1440, 375]) {
    const p = await device(w); await p.goto(site.url); await p.waitForSelector('#password'); assert.equal(await p.locator('nav').count(), 0); assert.equal(await p.locator('#token').count(), 0);
    if (shots) await p.screenshot({ path: `${shots}/login-${w}.png` }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.fill('#password', 'wrong password here'); await p.keyboard.press('Enter'); await p.getByText('did not work').waitFor(); assert.equal(await p.evaluate(() => localStorage.length), 0);
    await p.fill('#password', '  ' + GOOD + ' '); await p.keyboard.press('Enter'); await p.getByText('Dust the lamps').first().waitFor(); await saved(p); await p.reload(); await p.getByText('Dust the lamps').first().waitFor();
    if (w === 1440) { await p.goto(site.url + '#/settings'); await p.locator('main').getByRole('button', { name: 'Disconnect' }).click(); await p.locator('dialog').getByRole('button', { name: 'Disconnect' }).click(); await p.waitForSelector('#password'); assert.equal(await p.evaluate(() => localStorage.length), 0);
      await p.getByRole('button', { name: 'Use a token instead' }).click(); await p.waitForSelector('#token'); await p.getByRole('button', { name: 'Use a password instead' }).click(); gh.fail = 401; await p.fill('#password', GOOD); await p.keyboard.press('Enter'); await p.getByText('has expired or was deleted').waitFor(); gh.fail = null; }
  }
  pass('new devices open with only the password, stay signed in, refuse wrong ones, and disconnect cleanly'); pass('an expired token is explained');
  site.login = '{"login":1,"rounds":1}'; const q = await device(); await q.goto(site.url); await q.waitForSelector('#token'); pass('a damaged login file falls back to the token screen');
  assert.deepEqual(errors, []); await b.close(); site.close(); console.log(ok + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
