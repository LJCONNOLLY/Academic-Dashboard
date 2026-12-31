// Signing in: with a password if login.json is published, or with a token.
import { store } from './store.js';
import { h, icon, button } from './ui.js';
import { lock, unlock, savedLogin, suggest, weakness, MIN_LENGTH } from './vault.js';

const plain = { autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' };
let fresh = 0;
const uid = () => `in-${++fresh}`;

function errorBox() {
  const box = h('p', { class: 'notice', role: 'alert', hidden: true });
  return { box, clear: () => { box.hidden = true; }, say: m => { box.replaceChildren(icon('alert'), h('span', { class: 'grow' }, m)); box.hidden = false; } };
}
function passwordField(label, attrs = {}) {
  const id = attrs.id || uid();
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

function tokenProblem(t) {
  if (/^(ghp|gho|ghu|ghs)_/.test(t)) return 'That is a classic token, which can open all of your repositories. Please create a fine-grained token instead. It starts with github_pat_.';
  return /^github_pat_\w+$/.test(t) ? '' : 'That does not look like a fine-grained token. It should start with github_pat_.';
}

/* ---- Choose a password and get the login code ---- */
export function passwordSetup(getConnection) {
  const error = errorBox();
  const one = passwordField('New password', { autocomplete: 'new-password' }), two = passwordField('Type it again', { autocomplete: 'new-password' });
  const hint = h('p', { class: 'small', role: 'status' });
  const result = h('div', { class: 'stack', hidden: true });
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Create login code');
  one.input.addEventListener('input', () => { const w = one.input.value && weakness(one.input.value); hint.textContent = w || (one.input.value ? 'Good length.' : ''); });
  return h('div', { class: 'stack' },
    h('p', {}, 'Choose a password to use on all your devices. Your token is scrambled with it, right here in this browser. The password itself is never saved or sent.'),
    h('form', { class: 'stack', onsubmit: e => {
      e.preventDefault();
      const password = one.input.value;
      if (password.trim().length < MIN_LENGTH) return error.say(`Use at least ${MIN_LENGTH} characters.`);
      if (password !== two.input.value) return error.say('The two passwords do not match.');
      working(go, 'Scrambling, please wait', error, async () => {
        const c = await getConnection();
        await store.verify(c);
        const code = JSON.stringify(await lock(password, c));
        const box = h('textarea', { rows: 5, readonly: true, id: uid(), onfocus: ev => ev.target.select() });
        box.value = code;
        const copy = button('Copy login code', async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Copied'; } catch { box.focus(); box.select(); } }, { kind: 'main' });
        result.replaceChildren(h('h3', {}, 'Your login code'), h('p', {}, 'This is the scrambled token. It is not your password and not your token. Copy it and send it to the person or assistant who maintains your site, to be saved as login.json.'),
          h('label', { for: box.id }, 'Login code'), box, copy);
        result.hidden = false; one.input.value = ''; two.input.value = ''; hint.textContent = '';
        copy.focus();
      });
      return undefined;
    } },
    one.view, hint, two.view,
    button('Suggest a strong password', () => {
      const p = suggest();
      for (const f of [one, two]) { f.input.value = p; if (f.input.type === 'password') f.eye.click(); }
      hint.textContent = 'Write this down or save it in a password manager before you continue.';
    }), error.box, go), result);
}

/* ---- Screens ---- */
const frame = (title, ...kids) => h('main', { class: 'connect' }, h('div', { class: 'card' }, h('h1', { tabindex: '-1' }, title), ...kids));

function passwordScreen(box, swap) {
  const error = errorBox(), pass = passwordField('Password', { id: 'password', autocomplete: 'current-password' });
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Open');
  return frame('Open your dashboard',
    h('form', { onsubmit: e => {
      e.preventDefault();
      working(go, 'Opening', error, async () => {
        const c = await unlock(pass.input.value, box);
        if (!c) { pass.input.select(); throw new Error('That password did not work. Check capital letters and try again.'); }
        try { await store.connect(c); }
        catch (err) { throw err.kind === 'auth' ? new Error('Your password is right, but the token behind it has expired or was deleted. Make a new token and set up the password again.') : err; }
        pass.input.value = '';
        store.emit('connection');
      });
    } },
    // Helps password managers save the entry.
    h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'dashboard', hidden: true, readonly: true, tabindex: '-1' }),
    pass.view, h('p', { class: 'small' }, 'This browser stays signed in until you disconnect. Use a device that you trust.'), error.box, go),
    button('Use a token instead', () => swap('token')));
}

function tokenScreen(box, swap) {
  const guess = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const error = errorBox();
  const token = h('input', { id: 'token', type: 'password', autocomplete: 'off', ...plain, required: true, 'aria-describedby': 'token-help' });
  const owner = h('input', { id: 'owner', value: guess, autocomplete: 'off', ...plain, required: true });
  const repo = h('input', { id: 'repo', value: 'dashboard-2027-data', autocomplete: 'off', ...plain, required: true });
  const go = h('button', { class: 'btn btn-main', type: 'submit' }, 'Connect');
  return frame('Connect your dashboard',
    h('p', {}, box ? 'Enter your access token to connect this browser.' : 'Your information is kept in a private GitHub repository. Enter your access token once. After that, you can set up a password in Settings and use it on your other devices.'),
    h('form', { onsubmit: e => {
      e.preventDefault();
      const t = token.value.trim(), bad = tokenProblem(t);
      if (bad) { error.say(bad); return; }
      working(go, 'Connecting', error, async () => {
        await store.connect({ token: t, owner: owner.value.trim(), repo: repo.value.trim() });
        token.value = '';
        store.emit('connection');
      });
    } },
    h('label', { for: 'token' }, 'Access token'), token,
    h('p', { id: 'token-help', class: 'small' }, 'The token is saved only in this browser. Use a device that you trust.'),
    h('label', { for: 'owner' }, 'GitHub username'), owner,
    h('label', { for: 'repo' }, 'Private data repository'), repo,
    error.box, go),
    box && button('Use a password instead', () => swap('password')));
}

export function connectScreen() {
  const holder = h('div', {}, h('main', { class: 'connect', 'aria-busy': 'true' }));
  savedLogin().then(box => {
    const swap = kind => { holder.replaceChildren(kind === 'password' ? passwordScreen(box, swap) : tokenScreen(box, swap)); holder.querySelector('h1').focus(); };
    if (holder.isConnected) swap(box ? 'password' : 'token');
  });
  return holder;
}
