import { emailSchema } from './../auth-schemas';
import type { SendStatus } from './friends-api';

export type FriendQuery = { kind: 'name'; value: string } | { kind: 'email'; value: string } | { kind: 'error'; message: string };

/** What the person typed in "Add a friend": a name to search, or an email address to ask directly. */
export function parseFriendQuery(raw: string): FriendQuery {
  const q = raw.trim();
  if (q.length < 3) return { kind: 'error', message: 'Enter at least 3 characters.' };
  if (q.includes('@')) {
    const e = emailSchema.safeParse(q);
    return e.success ? { kind: 'email', value: e.data } : { kind: 'error', message: 'Enter a valid email address.' };
  }
  if (q.length > 60) return { kind: 'error', message: 'That is too long.' };
  return { kind: 'name', value: q };
}

export function requestMessage(status: SendStatus): string {
  if (status === 'accepted') return 'You are now friends.';
  if (status === 'already_sent') return 'You already sent a request to this person.';
  return 'Request sent.';
}

export function onlineSummary(friends: { online: boolean }[]): string {
  const on = friends.filter((f) => f.online).length;
  return `${on} online · ${friends.length} friend${friends.length === 1 ? '' : 's'}`;
}
