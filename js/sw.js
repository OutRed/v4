// Retired. Removes itself and any pages it had saved.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('outred')) await caches.delete(k);
  await self.registration.unregister();
})()));
