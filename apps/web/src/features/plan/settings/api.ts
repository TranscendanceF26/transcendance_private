// Owned by plan. Settings > "Your plan" from the web app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlanSettings } from '@stepzero/contracts';
import { api } from '../../../app/api';

export const usePlanSettings = () => useQuery({ queryKey: ['plan', 'settings'], queryFn: () => api<PlanSettings>('/plan/settings') });

/** Any change here can resize the plan or the meals, so every plan query is refreshed. */
function useChange<I>(fn: (i: I) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }) });
}
export const useSaveSettings = () => useChange((i: { mealsPerDay?: number; weeklyBudgetEur?: number }) => api('/plan/settings', { method: 'POST', body: JSON.stringify(i) }));
export const useForgetNote = () => useChange((id: string) => api(`/plan/notes/${id}`, { method: 'DELETE' }));
