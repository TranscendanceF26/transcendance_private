// Owned by crew. Service-worker code for web push. The service worker belongs to the app shell (platform, vite-plugin-pwa):
// copy this file to apps/web/public/push-sw.js and add `workbox: { importScripts: ['push-sw.js'] }` to the PWA plugin options.
// The payload comes from the API: { title, body, tag, url }. It never contains a weight or a calorie number.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* not JSON: show the default */ }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Stepzero', {
      body: data.body || '',
      tag: data.tag, // a new notification of the same type replaces the previous one
      data: { url: data.url || '/friends' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/friends';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
      for (const tab of tabs) {
        if ('focus' in tab) { if ('navigate' in tab) tab.navigate(url); return tab.focus(); }
      }
      return self.clients.openWindow(url);
    }),
  );
});
