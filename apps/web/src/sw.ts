/// <reference lib="webworker" />
// Owned by plan (the PWA). The service worker: the app shell is precached (installable, opens offline); the plan pages in
// cache-rules.ts are served network-first, so online you always see fresh data and offline you see the last copy; fonts
// and pictures are cached once seen. Crew can add its push handlers to this file when web push lands.
// A new version waits until every tab is closed, so a page never loses its files in the middle of logging a set.
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { isOfflineApi, PLAN_CACHE } from './pwa/cache-rules';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<string | { url: string; revision: string | null }> };

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Page loads: the app shell, except for the API.
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//, /^\/mcp\//] }));

// The plan pages: fresh when online (4 s, then the saved copy), the saved copy when offline. Only successful answers are kept.
registerRoute(
  ({ request, url }) => isOfflineApi(request.method, url.pathname),
  new NetworkFirst({
    cacheName: PLAN_CACHE,
    networkTimeoutSeconds: 4,
    plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 14 * 24 * 3600 })],
  }),
);

// Pictures (recipes, exercises) once seen.
registerRoute(
  ({ request, url }) => request.destination === 'image' && url.origin === self.location.origin,
  new CacheFirst({ cacheName: 'stepzero-img', plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 60 * 24 * 3600 })] }),
);

// Fonts: the stylesheet refreshes in the background, the files never change.
registerRoute(({ url }) => url.origin === 'https://fonts.googleapis.com', new StaleWhileRevalidate({ cacheName: 'stepzero-fonts-css' }));
registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({ cacheName: 'stepzero-fonts', plugins: [new CacheableResponsePlugin({ statuses: [0, 200] }), new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 3600 })] }),
);
