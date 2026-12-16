// Owned by crew. Renders nothing; while a user is signed in it keeps the live connection open and refreshes
// the right queries when the server says something changed. Platform renders <RealtimeBeacon /> once in the signed-in shell.
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '../../../app/session';
import { queryKeysFor } from './realtime-logic';
import { acquireRealtime } from './realtime';

export function RealtimeBeacon() {
  const qc = useQueryClient();
  const signedIn = !!useCurrentUser().data;
  useEffect(() => {
    if (!signedIn) return;
    return acquireRealtime((m) => { for (const queryKey of queryKeysFor(m)) void qc.invalidateQueries({ queryKey }); });
  }, [signedIn, qc]);
  return null;
}
