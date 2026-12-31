// Signing in. The first time: one GitHub key and a password. After that, on any
// device: only the password. The key is scrambled with the password in this
// browser and saved as login.json. The password itself is never saved or sent.
import { store } from './store.js';
import { GitHub } from './github.js';
import { h, icon, button, toast } from './ui.js';
import { lock, unlock, savedLogin, suggest, weakness, MIN_LENGTH } from './vault.js';

const online = location.hostname.endsWith('.github.io');
const SITE = online ? { owner: location.hostname.split('.')[0], repo: location.pathname.split('/')[1] } : { owner: 'tester', repo: 'site' };
const DATA = { owner: SITE.owner, repo: 'dashboard-2027-data' };
const KEY_PAGE = `https://github.com/settings/personal-access-tokens/new?name=Dashboard&target_name=${encodeURIComponent(SITE.owner)}&expires_in=365&contents=write`;
const plain = { autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' };

function errorBox() {
  const box = h('p', { class: 'notice', role: 'alert', hidden: true });
  return { box, clear: () => { box.hidden = true; }, say: m => { box.replaceChildren(icon('alert'), h('span', { class: 'grow' }, m)); box.hidden = false; } };
}
function secretField(id, label, attrs = {}) {
  const input = h('input', { type: 'password', required: true, ...plain, ...attrs, id });
  const eye = h('button', { type: 'button', class: 'btn btn-plain', 'aria-pressed': 'false', 'aria-label': `Show ${label.toLowerCase()}`, onclick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password'; eye.textContent = show ? 'Hide' : 'Show'; eye.setAttribute('aria-pressed', String(show));
  } }, 'Show');
  return { input, eye, view: h('div', {}, h('label', { for: id }, label), h('div', { class: 'link-row' }, input, eye)) };
}
// Runs slow work with the button disabled, and shows any problem in words.
async function working(btn, label, error, fn) {
  const old = btn.textContent;
  error.clear(); btn.disabled = true; btn.textContent = label;
  try { await fn(); } catch (e) { error.say(e.message || 'Something went wrong. Please try again.'); }
  btn.disabled = false; btn.textContent = old;
}

function keyProblem(t) {
  if (/^(ghp|gho|ghu|ghs)_/.test(t)) return 'That is a classic key, which can open all of your repositories. Use the link in step 1 to make a safer one. It starts with github_pat_.';
  return /^github_pat_\w+$/.test(t) ? '' : 'That does not look like the whole key. It should start with github_pat_.';
}
async function checkSite(token) {
  const site = new GitHub({ token, ...SITE });
  try { await site.checkWrite(); }
  catch (e) { throw ['missing', 'permission'].includes(e.kind) ? new Error(`Your key works, but it cannot save to ${SITE.repo}. Make a new key, choose both repositories, and set Contents to Read and write.`) : e; }
  return site;
}

/* ---- Choosing a password ---- */
function newPassword() {
  const one = secretField('new-password', 'New password', { autocomplete: 'new-password' }), two = secretField('new-password-2', 'Type it again', { autocomplete: 'new-password' });
  const hint = h('p', { class: 'small', role: 'status' });
  one.input.addEventListener('input', () => { hint.textContent = one.input.value ? weakness(one.input.value) || 'Good length.' : ''; });
  return {
    view: [one.view, hint, two.view, button('Suggest a strong password', () => {
      const p = suggest();
      for (const f of [one, two]) { f.input.value = p; if (f.input.type === 'password') f.eye.click(); }
      hint.textContent = 'Save this in your password manager, or write it down, before you continue.';
    })],
    problem: () => (one.input.value.trim().length < MIN_LENGTH ? `Use at least ${MIN_LENGTH} characters.` : one.input.value !== two.input.value ? 'The two passwords do not match.' : ''),
    get value() { return one.input.value; },
    clear() { one.input.value = two.input.value = hint.textContent = ''; },
  };
}
// Helps password managers save the entry.
const account = () => h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'dashboard', hidden: true, readonly: true, tabindex: '-1' });

// In Settings: change the password without making a new key.
export function passwordCard() {
  const error = errorBox(), pass = newPassword(), go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Change password');
  return h('details', {}, h('summary', {}, 'Change your password'), h('form', { class: 'stack', onsubmit: e => {
    e.preventDefault();
    const bad = pass.problem(); if (bad) { error.say(bad); return; }
    working(go, 'Saving, please wait', error, async () => {
      const c = store.connection, site = await checkSite(c.token);
      await site.saveLogin(await lock(pass.value, c));
      pass.clear(); toast('Password changed. It works on other devices in a minute or two.');
    });
  } }, h('p', { class: 'small' }, 'If you think someone knows your old password, also delete the key in your GitHub settings and set up again.'), account(), pass.view, error.box, go));
}

/* ---- Screens ---- */
const frame = (title, ...kids) => h('main', { class: 'connect' }, h('div', { class: 'card' }, h('h1', { tabindex: '-1' }, title), ...kids));

function passwordScreen(box, swap) {
  const error = errorBox(), pass = secretField('password', 'Password', { autocomplete: 'current-password' });
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Open');
  return frame('Open your dashboard',
    h('form', { onsubmit: e => {
      e.preventDefault();
      working(go, 'Opening', error, async () => {
        const c = await unlock(pass.input.value, box);
        if (!c) { pass.input.select(); throw new Error('That password did not work. Check capital letters and try again. If you just changed it, wait two minutes and reload.'); }
        try { await store.connect(c); }
        catch (err) { throw err.kind === 'auth' ? new Error('Your password is right, but the GitHub key behind it has expired or was deleted. Choose Set up again. Your data is safe.') : err; }
        pass.input.value = '';
        store.emit('connection');
      });
    } }, account(), pass.view, h('p', { class: 'small' }, 'This browser stays signed in until you sign out in Settings. Use a device that you trust.'), error.box, go),
    button('Set up again', () => swap('setup')));
}

function setupScreen(box, swap) {
  const error = errorBox(), key = secretField('token', 'GitHub key', { autocomplete: 'off', placeholder: 'github_pat_' }), pass = newPassword();
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Finish setup');
  return frame('Set up your dashboard',
    h('p', {}, 'You do this once. After that, you only need your password.'),
    h('form', { onsubmit: e => {
      e.preventDefault();
      const token = key.input.value.trim(), bad = keyProblem(token) || pass.problem();
      if (bad) { error.say(bad); return; }
      working(go, 'Setting up, please wait', error, async () => {
        const c = { token, ...DATA };
        await store.verify(c);
        const site = await checkSite(token);
        await site.saveLogin(await lock(pass.value, c));
        await store.connect(c);
        key.input.value = ''; pass.clear();
        store.emit('connection');
        toast('All set. Your password works on other devices in a minute or two.');
      });
    } },
    h('h2', {}, '1. Make a GitHub key'),
    h('p', {}, h('a', { href: KEY_PAGE, target: '_blank', rel: 'noopener noreferrer' }, 'Open the key page on GitHub'), ', signed in to your account. Then:'),
    h('ul', { class: 'dots' },
      h('li', {}, 'Under Repository access, choose ', h('strong', {}, 'Only select repositories'), '.'),
      h('li', {}, 'Pick both ', h('strong', {}, DATA.repo), ' and ', h('strong', {}, SITE.repo), '.'),
      h('li', {}, 'Under Permissions, check that ', h('strong', {}, 'Contents'), ' says Read and write.'),
      h('li', {}, 'Choose ', h('strong', {}, 'Generate token'), ', then copy the long text it shows.')),
    h('h2', {}, '2. Paste it here'), key.view,
    h('h2', {}, '3. Choose your password'), account(), pass.view,
    h('p', { class: 'small' }, 'Your scrambled key is stored where others could find it, so use a password that is hard to guess and that you use nowhere else.'),
    error.box, go),
    box && button('Use my password instead', () => swap('password')));
}

export function connectScreen() {
  const holder = h('div', {}, h('main', { class: 'connect', 'aria-busy': 'true' }));
  savedLogin().then(box => {
    const swap = kind => { holder.replaceChildren(kind === 'password' ? passwordScreen(box, swap) : setupScreen(box, swap)); holder.querySelector('h1').focus(); };
    if (holder.isConnected) swap(box ? 'password' : 'setup');
  });
  return holder;
}
