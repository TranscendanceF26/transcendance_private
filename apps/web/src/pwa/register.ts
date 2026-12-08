// Owned by plan. Registers the service worker (production builds only: in `vite dev` there is none, so nothing is cached
// while developing) and gives the sign-out a way to forget what was saved for offline use.
import { Workbox } from 'workbox-window';
import { PLAN_CACHE } from './cache-rules';

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void new Workbox('/sw.js').register();
}

/**
 * Deletes the plan pages saved for offline use. Call it when the user signs out, so the next person on a shared phone or
 * computer does not see them. (Crew / platform: call it from the sign-out button.)
 */
export async function clearOfflineData() {
  if (!('caches' in window)) return;
  await caches.delete(PLAN_CACHE);
}
