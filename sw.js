// The site has moved. This removes the offline copy that earlier versions kept.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('acdash-')).map(k => caches.delete(k)))).then(() => self.registration.unregister()));
});
