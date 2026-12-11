import { request } from './../api-request';

export interface AuthorView { id: string; displayName: string; avatarUrl: string | null }
export interface GroupView { id: string; name: string; role: 'OWNER' | 'MEMBER'; memberCount: number }
export interface MemberView extends AuthorView { role: 'OWNER' | 'MEMBER' }
export interface WorkoutAttachment { name: string; stats: string[]; best?: string }
export interface FeedPost {
  id: string; kind: 'post'; groupId: string; author: AuthorView; at: string;
  text: string | null; photoUrl: string | null;
  recipe: { id: string; name: string } | null; workout: WorkoutAttachment | null;
  likes: number; likedByMe: boolean; commentCount: number;
}
export interface FeedPage { items: FeedPost[]; nextCursor: string | null }
export interface CommentView { id: string; author: AuthorView; at: string; text: string }

export const listGroups = () => request<GroupView[]>('GET', '/api/groups');
export const getGroup = (id: string) => request<GroupView & { members: MemberView[] }>('GET', `/api/groups/${id}`);
export const createGroup = (name: string, memberIds: string[]) => request<GroupView>('POST', '/api/groups', { name, memberIds });
export const renameGroup = (id: string, name: string) => request('PATCH', `/api/groups/${id}`, { name });
export const deleteGroup = (id: string) => request('DELETE', `/api/groups/${id}`);
export const addMembers = (id: string, memberIds: string[]) => request('POST', `/api/groups/${id}/members`, { memberIds });
export const removeMember = (id: string, userId: string) => request('DELETE', `/api/groups/${id}/members/${userId}`);
export const leaveGroup = (id: string) => request('POST', `/api/groups/${id}/leave`);

export function getFeed(groupId: string, p: { cursor?: string; author?: string }) {
  const q = new URLSearchParams();
  if (p.cursor) q.set('cursor', p.cursor);
  if (p.author) q.set('author', p.author);
  const qs = q.toString();
  return request<FeedPage>('GET', `/api/groups/${groupId}/feed${qs ? `?${qs}` : ''}`);
}
export const createPost = (groupId: string, form: FormData) => request<{ id: string }>('POST', `/api/groups/${groupId}/posts`, form);
export const deletePost = (id: string) => request('DELETE', `/api/posts/${id}`);
export const likePost = (id: string) => request('PUT', `/api/posts/${id}/like`);
export const unlikePost = (id: string) => request('DELETE', `/api/posts/${id}/like`);
export const listComments = (id: string) => request<CommentView[]>('GET', `/api/posts/${id}/comments`);
export const addComment = (id: string, text: string) => request<{ id: string }>('POST', `/api/posts/${id}/comments`, { text });
export const deleteComment = (id: string) => request('DELETE', `/api/comments/${id}`);

/** Today's plan, from plan's API (the shape in docs/contracts.md). Only used to offer "What I cooked" / "My workout". */
export interface TodayPlanLike {
  meals?: { recipeId: string; name: string }[];
  workout?: { name: string; exercises: { sets: number }[] } | null;
}
export const getTodayPlan = () => request<TodayPlanLike>('GET', '/api/plan/today');
