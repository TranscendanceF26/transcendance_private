import type { SendStatus } from './friends-api';

export type FriendQuery = { kind: 'name'; value: string } | { kind: 'error'; message: string };

/** What the person typed in "Add a friend": a name to search. */
export function parseFriendQuery(raw: string): FriendQuery {
  const q = raw.trim();
  if (q.length < 3) return { kind: 'error', message: '' };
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
