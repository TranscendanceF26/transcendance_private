// Pure rules of the live connection: what a message means, when to reconnect. No browser APIs here.
import { z } from 'zod';

const id = z.string().regex(/^[0-9a-zA-Z-]{1,64}$/);

/**
 * Everything the server sends (the same list as LiveMessage in apps/api/src/social/realtime/realtime.hub.ts): ids only.
 * Unknown fields are dropped. It stays on the crew side: packages/contracts needs every owner's review.
 */
export const serverMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('feed'), g: id }),
  z.object({ t: z.literal('comments'), g: id, p: id }),
  z.object({ t: z.literal('notifications') }),
  z.object({ t: z.literal('friends') }),
]);

export type LiveMessage =
  | z.infer<typeof serverMessageSchema>
  | { t: 'resync' }; // not from the server: "we were away, check everything"

const MAX_MESSAGE_LENGTH = 512;

/** The server only sends small JSON hints. Anything else is ignored. */
export function parseMessage(raw: unknown): LiveMessage | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_LENGTH) return null;
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return null; }
  const m = serverMessageSchema.safeParse(json);
  return m.success ? m.data : null;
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
