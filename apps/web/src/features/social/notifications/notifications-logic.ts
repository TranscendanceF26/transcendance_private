import type { NotificationItem, NotificationKind, NotificationPrefs } from './notifications-api';

/** The number on the bell: nothing at 0, "9+" above 9. */
export function badgeText(unread: number): string {
  if (unread <= 0) return '';
  return unread > 9 ? '9+' : String(unread);
}
export const bellLabel = (unread: number) => (unread > 0 ? `Notifications, ${unread} unread` : 'Notifications');

/** Where a tap leads: always My friends, on the right group when we know it. */
export function notificationTarget(n: Pick<NotificationItem, 'ref'>): { path: string; groupId: string | null } {
  return { path: '/friends', groupId: n.ref?.groupId ?? null };
}

export function emptyBellMessage(prefs: NotificationPrefs | undefined): string {
  if (prefs && Object.values(prefs).every((v) => !v)) return 'All notifications are off. Turn them on in My friends.';
  return 'Nothing yet. When your friends train, post or comment, it shows up here.';
}

export const PREF_ROWS: { key: NotificationKind; label: string; sub: string }[] = [
  { key: 'done', label: 'A friend finishes a workout', sub: '“Léa finished today’s training”' },
  { key: 'miss', label: 'A friend misses a target', sub: 'Only from friends who choose to share it' },
  { key: 'social', label: 'Likes, comments and new posts', sub: '' },
  { key: 'rank', label: 'Weekly ranking', sub: 'Sunday at 20:00' },
];
