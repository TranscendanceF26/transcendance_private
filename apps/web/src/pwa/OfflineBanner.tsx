// Owned by plan. A thin bar that says so when the phone has no connection: what is on screen is the last saved copy, and
// logging something will not work until it is back.
import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

export function OfflineBanner() {
  if (useOnline()) return null;
  return <p role="status" className="border-b border-line bg-surface-2 px-4 py-2 text-center text-sm">You're offline. You can read your last saved workouts and meals; logging needs a connection.</p>;
}
