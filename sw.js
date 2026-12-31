// Lets the site open without internet. It stores only the site's own code,
// never your data, and always prefers the newest version when online.
const CACHE = 'acdash-code-v11';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/tokens.css', 'css/app.css',
  'js/app.js', 'js/articles.js', 'js/calendar.js', 'js/cheer.js', 'js/conferences.js', 'js/connect.js', 'js/course.js', 'js/data.js', 'js/dates.js', 'js/dissertation.js', 'js/everything.js', 'js/exams.js', 'js/fields.js', 'js/github.js', 'js/guide.js', 'js/home.js', 'js/itempage.js', 'js/local.js', 'js/merge.js', 'js/model.js', 'js/more.js', 'js/opportunities.js', 'js/pages.js', 'js/plan.js', 'js/scene.js', 'js/search.js', 'js/settings.js', 'js/starters.js', 'js/steps.js', 'js/store.js', 'js/tabs.js', 'js/teaching.js', 'js/timeline.js', 'js/timer.js', 'js/todo.js', 'js/ui.js', 'js/vault.js', 'js/winpage.js', 'js/wins.js', 'js/words.js', 'js/zotero.js',
  'fonts/young-serif-latin-400-normal.woff2', 'fonts/young-serif-latin-ext-400-normal.woff2',
  'fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2', 'fonts/atkinson-hyperlegible-next-latin-ext-wght-normal.woff2',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('acdash-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? './' : e.request;
    try {
      const res = await fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' }));
      if (res.ok) await cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
