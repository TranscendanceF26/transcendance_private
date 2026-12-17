// Pure rules of the live connection: what a message means, when to reconnect. No browser APIs here.
export type LiveMessage =
  | { t: 'feed'; g: string }
  | { t: 'comments'; g: string; p: string }
  | { t: 'notifications' }
  | { t: 'friends' }
  | { t: 'resync' }; // not from the server: "we were away, check everything"

const ID = /^[0-9a-zA-Z-]{1,64}$/;

/** The server only sends small JSON hints. Anything else is ignored. */
export function parseMessage(raw: unknown): LiveMessage | null {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  let m: any;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  switch (m.t) {
    case 'feed': return typeof m.g === 'string' && ID.test(m.g) ? { t: 'feed', g: m.g } : null;
    case 'comments': return typeof m.g === 'string' && ID.test(m.g) && typeof m.p === 'string' && ID.test(m.p) ? { t: 'comments', g: m.g, p: m.p } : null;
    case 'notifications': return { t: 'notifications' };
    case 'friends': return { t: 'friends' };
    default: return null;
  }
}

/** Which cached queries to refetch for a message (TanStack Query keys, prefix match). */
export function queryKeysFor(m: LiveMessage): unknown[][] {
  switch (m.t) {
    case 'feed': return [['feed', m.g], ['board', m.g]];
    case 'comments': return [['comments', m.p], ['feed', m.g]];
    case 'notifications': return [['notifications']];
    case 'friends': return [['friends']];
    case 'resync': return [['feed'], ['board'], ['comments'], ['friends'], ['notifications']];
  }
}

/** Wait before the next try: 1 s, 2 s, 4 s … up to 30 s, with a little randomness so many tabs do not reconnect together. */
export function backoffDelay(attempt: number, rand: () => number = Math.random): number {
  const base = Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base * (0.8 + 0.4 * rand()));
}

/** After this many failed tries in a row without ever connecting, stop for this page load (polling carries on). */
export const MAX_FAILURES = 6;
export const shouldRetry = (failuresInARow: number) => failuresInARow < MAX_FAILURES;

/**
 * 4401 = signed out: trying again would be pointless. 4429 = the server evicted this socket because the user has too many
 * open: reconnecting would evict another tab, which would reconnect in turn, in a loop. That tab keeps polling and
 * reconnects when the user comes back to it.
 */
export const shouldReconnect = (closeCode: number) => closeCode !== 4401 && closeCode !== 4429;

export function socketUrl(loc: { protocol: string; host: string }): string {
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/api/ws`;
}
