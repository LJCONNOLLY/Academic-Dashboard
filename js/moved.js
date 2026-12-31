// Removes this site's old offline copy. Other sites on the same address are left alone.
navigator.serviceWorker?.getRegistration().then(r => r?.scope === new URL('./', location.href).href && r.unregister()).catch(() => {});
globalThis.caches?.keys().then(ks => ks.filter(k => k.startsWith('acdash-')).forEach(k => caches.delete(k))).catch(() => {});
