import { request } from '../api-request';

export interface PublicUser { id: string; displayName: string; avatarUrl: string | null }
export interface FriendView extends PublicUser { online: boolean }
export type Relation = 'none' | 'friend' | 'request_sent' | 'request_received';
export interface FriendsData { friends: FriendView[]; incoming: { id: string; from: PublicUser }[]; outgoing: { id: string; to: PublicUser }[] }
export type SendStatus = 'sent' | 'accepted' | 'already_sent';

export const listFriends = () => request<FriendsData>('GET', '/api/friends');
export const searchUsers = (q: string) => request<(PublicUser & { relation: Relation })[]>('GET', `/api/friends/search?q=${encodeURIComponent(q)}`);
export const sendRequest = (target: { userId: string } | { email: string }) => request<{ status: SendStatus }>('POST', '/api/friends/requests', target);
export const acceptRequest = (id: string) => request('POST', `/api/friends/requests/${id}/accept`);
export const declineRequest = (id: string) => request('POST', `/api/friends/requests/${id}/decline`);
export const cancelRequest = (id: string) => request('DELETE', `/api/friends/requests/${id}`);
export const removeFriend = (userId: string) => request('DELETE', `/api/friends/${userId}`);
export const sendHeartbeat = () => request('POST', '/api/presence');
