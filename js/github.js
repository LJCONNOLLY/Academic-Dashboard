// The only file that talks to the network. Everything goes to api.github.com.
const API = 'https://api.github.com';

export class ApiError extends Error {
  constructor(status, message, kind) { super(message); this.status = status; this.kind = kind; }
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

export class GitHub {
  constructor({ token, owner, repo }) {
    this.token = token;
    this.root = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }

  async call(path, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await fetch(API + this.root + path, {
        method, cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit',
        signal: AbortSignal.timeout(25000),
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, 'GitHub cannot be reached right now.', 'offline');
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    const limited = res.status === 429 || (res.status === 403 &&
      (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after') || /rate limit/i.test(data.message || '')));
    if (limited) throw new ApiError(res.status, 'GitHub asked the site to slow down. It will try again by itself.', 'limit');
    if (res.status === 401) throw new ApiError(401, 'GitHub did not accept the key. It may have expired, or part of it may be missing.', 'auth');
    if (res.status === 403) throw new ApiError(403, 'This key is not allowed to do that. Its Contents permission must be set to Read and write.', 'permission');
    if (res.status === 404) throw new ApiError(404, 'GitHub cannot find that with this key.', 'missing');
    if (res.status === 409 || res.status === 422) throw new ApiError(res.status, 'The file changed on another device.', 'stale');
    throw new ApiError(res.status, `GitHub had a problem (code ${res.status}).`, 'server');
  }

  repoInfo() { return this.call(''); }

  // Confirms the token can write. This stores a tiny loose object that belongs
  // to no file and that GitHub clears away by itself.
  checkWrite() { return this.call('/git/blobs', { method: 'POST', body: { content: 'check', encoding: 'utf-8' } }); }

  // Saves the scrambled login where the sign-in page can find it.
  async saveLogin(box) {
    const old = await this.call('/contents/login.json').catch(e => { if (e.kind === 'missing') return null; throw e; });
    await this.call('/contents/login.json', { method: 'PUT', body: { message: 'Update login', content: toBase64(JSON.stringify(box) + '\n'), ...(old ? { sha: old.sha } : {}) } });
  }

  // Returns [{ name, sha }] for every JSON file in the data folder.
  async list() {
    try {
      const rows = await this.call('/contents/data');
      return rows.filter(r => r.type === 'file' && r.name.endsWith('.json')).map(r => ({ name: r.name.slice(0, -5), sha: r.sha }));
    } catch (e) {
      if (e.kind === 'missing') return [];
      throw e;
    }
  }

  async read(name) {
    let r;
    try { r = await this.call(`/contents/data/${encodeURIComponent(name)}.json`); }
    catch (e) { if (e.kind === 'missing') return null; throw e; }
    let content = r.content;
    if (!content && r.size > 0) content = (await this.call(`/git/blobs/${r.sha}`)).content;
    let doc;
    try { doc = JSON.parse(fromBase64(content || '')); }
    catch { throw new ApiError(0, `The file ${name}.json is damaged, so it was left alone.`, 'damaged'); }
    return { sha: r.sha, doc };
  }

  async write(name, doc, sha) {
    const r = await this.call(`/contents/data/${encodeURIComponent(name)}.json`, {
      method: 'PUT',
      body: { message: `Update ${name}`, content: toBase64(JSON.stringify(doc, null, 2) + '\n'), ...(sha ? { sha } : {}) },
    });
    return r.content.sha;
  }
}
