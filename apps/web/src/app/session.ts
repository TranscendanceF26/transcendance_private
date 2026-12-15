// Owned by platform. The hook every pillar uses; crew implements the endpoint (GET /api/me).
import { useQuery } from '@tanstack/react-query';
import type { CurrentUser } from '@stepzero/contracts';
import { api, ApiError } from './api';

export function useCurrentUser() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<CurrentUser>('/me'), retry: false, staleTime: 60_000 });
}

/** The session is gone or never was: `GET /api/me` answered 401. Any other failure (offline, 500) is not a sign-out. */
export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
