import type { CurrentUser } from '@stepzero/contracts';
import { request } from '../../../../../api/src/social/settings/api-request';

export const updateProfile = (patch: { displayName?: string; locale?: CurrentUser['locale'] }) => request<CurrentUser>('PATCH', '/api/me', patch);

export function uploadAvatar(file: File) {
  const form = new FormData();
  form.append('file', file);
  return request<CurrentUser>('POST', '/api/me/avatar', form);
}
export const removeAvatar = () => request<CurrentUser>('DELETE', '/api/me/avatar');
export const changePassword = (currentPassword: string, newPassword: string) => request('POST', '/api/auth/password', { currentPassword, newPassword });
export const logout = () => request('POST', '/api/auth/logout');
