import { request } from '../api-request';

export interface AuthorView { id: string; displayName: string; avatarUrl: string | null }
export type NotificationKind = 'done' | 'miss' | 'social' | 'rank';
export interface NotificationItem {
  id: string; kind: NotificationKind; text: string; at: string; read: boolean;
  actor: AuthorView | null; // null = Stepzero itself (weekly ranking)
  ref: { type: 'post' | 'activity' | 'group' | string; id: string; groupId: string | null } | null;
}
export type NotificationPrefs = Record<NotificationKind, boolean>;

export const listNotifications = (limit = 30) => request<{ items: NotificationItem[]; unread: number }>('GET', `/api/notifications?limit=${limit}`);
export const markNotificationRead = (id: string) => request('POST', `/api/notifications/${id}/read`);
export const markAllNotificationsRead = () => request('POST', '/api/notifications/read-all');
export const getNotificationPrefs = () => request<NotificationPrefs>('GET', '/api/notifications/prefs');
export const setNotificationPrefs = (patch: Partial<NotificationPrefs>) => request<NotificationPrefs>('PUT', '/api/notifications/prefs', patch);

export const getPushKey = () => request<{ publicKey: string }>('GET', '/api/push/key'); // 404 = push is not set up on this server
export const subscribePush = (s: { endpoint: string; keys: { p256dh: string; auth: string } }) => request('POST', '/api/push/subscribe', s);
export const unsubscribePush = (endpoint: string) => request('DELETE', '/api/push/subscribe', { endpoint });
