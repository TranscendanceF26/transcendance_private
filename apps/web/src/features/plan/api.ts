// Owned by plan. The plan API from the web app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OnboardingAnswers, OnboardingResult, PlanStatus } from '@stepzero/contracts';
import { api } from '../../app/api';

/** Whether the user has a plan yet, and whether the app may show calorie numbers. */
export function usePlanStatus() {
  return useQuery({ queryKey: ['plan', 'status'], queryFn: () => api<PlanStatus>('/plan/status'), retry: false });
}

export function useOnboard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answers: OnboardingAnswers) => api<OnboardingResult>('/plan/onboarding', { method: 'POST', body: JSON.stringify(answers) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

/** The API's error as a sentence (Nest sends { message }). */
export function errorText(e: unknown): string {
  if (!(e instanceof Error)) return 'Something went wrong.';
  try {
    const m = (JSON.parse(e.message) as { message?: unknown }).message;
    return Array.isArray(m) ? m.join(' ') : typeof m === 'string' ? m : e.message;
  } catch {
    return e.message;
  }
}
