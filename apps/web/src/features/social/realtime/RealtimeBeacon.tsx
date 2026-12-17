// Owned by crew. Renders nothing; while it is mounted and the user is signed in, it keeps the live connection open and
// refreshes the right queries when the server says something changed. Only the Friends page renders it (the shell does
// not): on the other pages, the header bell included, updates come from polling alone.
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
