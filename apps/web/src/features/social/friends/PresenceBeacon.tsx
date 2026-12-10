// Owned by crew. Renders nothing; while a user is signed in and the tab is visible it pings POST /api/presence every minute.
import { useEffect } from 'react';
import { useCurrentUser } from '../../../app/session';
import { sendHeartbeat } from './friends-api';
import { HEARTBEAT_MS, pingIfVisible } from './presence';

export function PresenceBeacon() {
  const signedIn = !!useCurrentUser().data;
  useEffect(() => {
    if (!signedIn) return;
    const ping = () => void pingIfVisible(document.visibilityState, sendHeartbeat);
    ping();
    const id = setInterval(ping, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', ping); // back on the tab: show up at once
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', ping); };
  }, [signedIn]);
  return null;
}
