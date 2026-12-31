// Keeps every file in this browser first, then syncs to GitHub.
// localStorage is the source of truth on this device, so several browser tabs
// can be open at once and nothing typed is lost if the page closes.
import { GitHub, ApiError } from './github.js';
import { mergeItems, same } from './merge.js';

const P = 'acdash.';
const K = { conn: P + 'connection', conflicts: P + 'conflicts', file: n => `${P}file.${n}` };
const SAVE_DELAY = 2000;
const POLL_EVERY = 60000;
const READ_ONLY = new Set(['calendar']);

const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const uuid = () => crypto.randomUUID();
const wait = ms => new Promise(r => setTimeout(r, ms));

class Store extends EventTarget {
  constructor() {
    super();
    this.gh = null;
    this.status = { state: 'saved', detail: '' };
    this.running = null;
    this.failures = 0;
    this.generation = 0;
    addEventListener('storage', e => this.onOtherTab(e));
    addEventListener('online', () => this.gh && this.sync());
    addEventListener('offline', () => this.gh && this.setStatus('offline'));
    document.addEventListener('visibilitychange', () => { if (this.gh) this.sync(); });
    setInterval(() => { if (this.gh && !document.hidden) this.sync(); }, POLL_EVERY);
  }

  /* ---- connection ---- */
  get connection() { return get(K.conn); }

  resume() {
    const c = this.connection;
    if (!c?.token) return false;
    this.gh = new GitHub(c);
    this.sync();
    return true;
  }

  // Makes sure the token opens a private repository and can save to it.
  async verify({ token, owner, repo }) {
    const gh = new GitHub({ token, owner, repo });
    let info;
    try { info = await gh.repoInfo(); }
    catch (e) {
      if (e.kind === 'missing') throw new ApiError(404, `The token works, but it cannot open ${owner}/${repo}. Check that the token was given access to that repository.`, 'missing');
      throw e;
    }
    if (info.private !== true) throw new ApiError(0, 'That repository is public. For your privacy, the site only connects to a private one.', 'public');
    await gh.checkWrite();
    return gh;
  }

  // Checks everything before saving the token.
  async connect({ token, owner, repo }) {
    const gh = await this.verify({ token, owner, repo });
    this.write(K.conn, { token, owner, repo });
    this.gh = gh;
    this.failures = 0;
    this.setStatus('saving', 'Loading your data');
    await this.sync();
  }

  disconnect() {
    this.generation++;
    this.gh = null;
    clearTimeout(this.timer);
    clearTimeout(this.retry);
    for (const k of Object.keys(localStorage)) if (k.startsWith(P)) localStorage.removeItem(k);
    this.emit('connection');
  }

  onOtherTab(e) {
    if (e.key === null || e.key === K.conn) {
      if (this.gh && !this.connection) { this.generation++; this.gh = null; this.emit('connection'); }
      else if (!this.gh && this.connection) { this.resume(); this.emit('connection'); }
      return;
    }
    if (this.gh && e.key.startsWith(P)) this.emit('change', { source: 'remote' });
  }

  /* ---- reading ---- */
  file(name) { return get(K.file(name)) || { sha: null, base: [], items: [], seen: [] }; }
  files() {
    return Object.keys(localStorage).filter(k => k.startsWith(K.file(''))).map(k => k.slice(K.file('').length)).sort();
  }
  editableFiles() { return this.files().filter(n => !READ_ONLY.has(n)); }
  items(name) { return this.file(name).items.filter(i => !i.deletedAt); }
  find(name, id) { return this.file(name).items.find(i => i.id === id); }
  all() { return this.editableFiles().flatMap(f => this.items(f).map(item => ({ file: f, item }))); }
  trash() {
    return this.editableFiles().flatMap(f => this.file(f).items.filter(i => i.deletedAt).map(item => ({ file: f, item })))
      .sort((a, b) => b.item.deletedAt.localeCompare(a.item.deletedAt));
  }
  calendar() { return get(K.file('calendar'))?.doc || null; }
  get conflicts() { return get(K.conflicts) || []; }
  dirtyFiles() { return this.editableFiles().filter(n => { const f = this.file(n); return !same(f.base, f.items); }); }

  /* ---- writing on this device ---- */
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { this.setStatus('error', 'This browser has run out of storage space, so the last change was not kept.'); throw new Error('storage full'); }
  }

  change(name, fn, quiet) {
    const f = this.file(name);
    fn(f.items, f);
    this.write(K.file(name), f);
    this.setStatus(navigator.onLine ? 'saving' : 'offline');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.sync(), SAVE_DELAY);
    this.emit('change', { source: quiet ? 'typing' : 'action' });
  }

  add(name, item) {
    const now = new Date().toISOString();
    const full = { id: uuid(), createdAt: now, ...item, updatedAt: now };
    this.change(name, items => items.push(full));
    return full;
  }
  // quiet: the person is typing, so the page should not redraw under them.
  update(name, id, patch, { quiet = false } = {}) {
    this.change(name, items => {
      const i = items.find(x => x.id === id);
      if (i) Object.assign(i, patch, { updatedAt: new Date().toISOString() });
    }, quiet);
  }
  remove(name, id) { this.update(name, id, { deletedAt: new Date().toISOString() }); }
  restore(name, id) {
    this.change(name, items => {
      const i = items.find(x => x.id === id);
      if (i) { delete i.deletedAt; i.updatedAt = new Date().toISOString(); }
    });
  }
  purge(name, id) {
    this.change(name, (items, f) => { f.items = items.filter(x => x.id !== id); });
  }

  // choice: "mine" (this device), "saved" (the version on GitHub), or "both"
  resolve(conflictId, choice) {
    const c = this.conflicts.find(x => x.id === conflictId);
    if (!c) return;
    const now = new Date().toISOString();
    if (choice !== 'saved') {
      this.change(c.file, items => {
        const at = items.findIndex(x => x.id === c.itemId);
        if (choice === 'both') items.push({ ...c.mine, id: uuid(), updatedAt: now });
        else if (at >= 0) items[at] = { ...c.mine, updatedAt: now };
        else items.push({ ...c.mine, updatedAt: now });
      });
    }
    this.write(K.conflicts, this.conflicts.filter(x => x.id !== conflictId));
    this.emit('change', { source: 'action' });
  }

  /* ---- syncing ---- */
  setStatus(state, detail = '') {
    this.status = { state, detail };
    this.emit('status');
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  // One sync at a time. A call during a sync asks for one more afterwards.
  sync() {
    if (!this.gh) return Promise.resolve();
    if (this.running) { this.again = true; return this.running; }
    clearTimeout(this.timer);
    const once = () => (navigator.locks ? navigator.locks.request(P + 'sync', () => this.syncOnce()) : this.syncOnce());
    this.running = (async () => {
      do { this.again = false; this.ok = false; await once(); } while (this.again && this.gh && this.ok);
    })().finally(() => {
      this.running = null;
      if (this.gh && this.ok && this.dirtyFiles().length) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.sync(), SAVE_DELAY);
      }
    });
    return this.running;
  }

  async syncOnce() {
    const gen = this.generation;
    const live = () => gen === this.generation && this.gh && this.connection;
    if (!live()) return;
    if (!navigator.onLine) { this.setStatus('offline'); return; }
    clearTimeout(this.retry);
    try {
      if (this.dirtyFiles().length) this.setStatus('saving');
      const listed = await this.gh.list();
      if (!live()) return;
      for (const { name, sha } of listed) {
        const f = get(K.file(name));
        // "seen" lists versions we already moved past. GitHub can briefly
        // answer with one of those right after a save, so it is ignored.
        if (f && (f.sha === sha || f.seen?.includes(sha))) continue;
        await this.pull(name, live);
        if (!live()) return;
      }
      for (const name of this.dirtyFiles()) {
        await this.push(name, live);
        if (!live()) return;
      }
      this.failures = 0;
      this.ok = true;
      this.setStatus(this.dirtyFiles().length ? 'saving' : 'saved');
    } catch (e) {
      if (!live()) return;
      if (!(e instanceof ApiError)) { console.error(e); }
      if (e.kind === 'offline') this.setStatus('offline');
      else this.setStatus('error', e instanceof ApiError ? e.message : 'Something went wrong while saving. Your changes are still on this device.');
      if (e.kind !== 'auth' && e.kind !== 'permission') {
        const delay = Math.min(300000, 5000 * 2 ** this.failures++);
        this.retry = setTimeout(() => this.sync(), delay);
      }
    }
  }

  async pull(name, live, { insist = false } = {}) {
    let got = await this.gh.read(name);
    if (!live()) return;
    if (READ_ONLY.has(name)) {
      if (got) { this.write(K.file(name), { sha: got.sha, doc: got.doc }); this.emit('change', { source: 'remote' }); }
      return;
    }
    for (let i = 0; insist && got && i < 3 && this.file(name).seen.includes(got.sha); i++) {
      await wait(1000 * (i + 1));
      got = await this.gh.read(name);
      if (!live()) return;
    }
    const remote = got ? got.doc.items : [];
    if (!Array.isArray(remote)) throw new ApiError(0, `The file ${name}.json is not in the expected shape, so it was left alone.`, 'damaged');

    const f = this.file(name); // read again: the person may have typed meanwhile
    const { items, conflicts } = mergeItems(f.base, f.items, remote);
    if (conflicts.length) {
      const at = new Date().toISOString();
      const add = conflicts.map(c => ({ id: uuid(), file: name, at, ...c }));
      this.write(K.conflicts, [...this.conflicts, ...add]);
    }
    this.write(K.file(name), { sha: got?.sha || null, base: remote, items, seen: this.past(f) });
    this.emit('change', { source: 'remote' });
  }

  past(f) { return [...(f.seen || []), f.sha].filter(Boolean).slice(-40); }

  async push(name, live) {
    for (let attempt = 0; ; attempt++) {
      const f = this.file(name);
      if (same(f.base, f.items)) return;
      const sent = f.items;
      try {
        const sha = await this.gh.write(name, { schema: 1, items: sent }, f.sha);
        if (!live()) return;
        const now = this.file(name); // keeps anything typed while saving
        this.write(K.file(name), { ...now, sha, base: sent, seen: this.past(f).filter(s => s !== sha) });
        return;
      } catch (e) {
        if (e.kind !== 'stale' || attempt >= 4 || !live()) throw e;
        await wait(300 * attempt);
        await this.pull(name, live, { insist: true });
        if (!live()) return;
      }
    }
  }
}

export const store = new Store();
