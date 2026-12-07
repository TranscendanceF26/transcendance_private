// Owned by platform. The hook every pillar uses; crew implements the endpoint (GET /api/me).
import { useQuery } from '@tanstack/react-query';
import type { CurrentUser } from '@stepzero/contracts';
import { api } from './api';

export function useCurrentUser() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<CurrentUser>('/me'), retry: false, staleTime: 60_000 });
}
