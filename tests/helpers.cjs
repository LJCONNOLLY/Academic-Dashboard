// A small web server for the site and a pretend GitHub. All data is invented.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
exports.TOKEN = 'github_pat_invented_for_tests';

// login.json is never read from disk, so tests do not depend on the real one.
exports.serve = () => new Promise(done => {
  const site = { login: null };
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    if (!p.startsWith('/site/')) { r.writeHead(404); return r.end(); }
    p = p.slice(6) || 'index.html';
    if (p === 'login.json') { r.writeHead(site.login ? 200 : 404, { 'Content-Type': 'application/json' }); return r.end(site.login || ''); }
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  }).listen(0, () => done(Object.assign(site, { url: `http://localhost:${s.address().port}/site/`, close: () => s.close() })));
});

class FakeGitHub {
  constructor(files = {}) { this.files = {}; this.isPrivate = true; this.writes = 0; this.fail = null; for (const [n, d] of Object.entries(files)) this.put(n, d); }
  put(n, d) { const t = JSON.stringify(d); this.files[n] = { t, sha: crypto.createHash('sha1').update(t).digest('hex') }; return this.files[n].sha; }
  items(n) { return JSON.parse(this.files[n]?.t || '{"items":[]}').items; }
  async attach(ctx) {
    await ctx.route('https://api.github.com/**', route => {
      const q = route.request(), p = new URL(q.url()).pathname.replace('/repos/tester/sample-data', '');
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      const send = (status, body) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (q.method() === 'OPTIONS') return send(204, {});
      if (this.fail) return send(this.fail, { message: 'forced' });
      if (q.headers().authorization !== 'Bearer ' + exports.TOKEN) return send(401, { message: 'Bad credentials' });
      if (p === '') return send(200, { private: this.isPrivate });
      if (p === '/git/blobs' && q.method() === 'POST') return this.readOnly ? send(403, { message: 'Resource not accessible by personal access token' }) : send(201, { sha: 'x' });
      if (p === '/contents/data') return Object.keys(this.files).length ? send(200, Object.entries(this.files).map(([n, f]) => ({ type: 'file', name: n + '.json', sha: f.sha }))) : send(404, {});
      const n = p.match(/^\/contents\/data\/(.+)\.json$/)?.[1];
      if (!n) return send(404, {});
      const f = this.files[n];
      if (q.method() === 'GET') return f ? send(200, { sha: f.sha, size: f.t.length, content: Buffer.from(f.t).toString('base64') }) : send(404, {});
      const b = q.postDataJSON();
      if ((f?.sha || undefined) !== b.sha) return send(409, { message: 'does not match' });
      this.writes++;
      return send(200, { content: { sha: this.put(n, JSON.parse(Buffer.from(b.content, 'base64').toString())) } });
    });
  }
}
exports.FakeGitHub = FakeGitHub;

exports.connect = async (page, url, token = exports.TOKEN) => {
  await page.goto(url);
  await page.fill('#token', token); await page.fill('#owner', 'tester'); await page.fill('#repo', 'sample-data');
  await page.click('button[type=submit]');
};
exports.saved = page => page.waitForFunction(() => document.querySelector('.status')?.textContent === 'Saved' &&
  Object.keys(localStorage).filter(k => k.startsWith('acdash.file.')).every(k => { const f = JSON.parse(localStorage[k]); return !f.items || JSON.stringify(f.items) === JSON.stringify(f.base); }), null, { timeout: 20000 });
