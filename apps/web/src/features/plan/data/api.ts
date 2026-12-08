// Owned by plan. The My data API from the web app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FatigueSignal, Progress } from '@stepzero/contracts';
import { api, ApiError } from '../../../app/api';

const post = <T,>(path: string, body: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export interface Range { from: string; to: string }

export const useProgress = (r: Range) =>
  useQuery({ queryKey: ['plan', 'progress', r.from, r.to], queryFn: () => api<Progress>(`/plan/progress?from=${r.from}&to=${r.to}`), placeholderData: (prev) => prev });

/** A log changes My data, today's plan and maybe the meals (a new target resizes them). */
function useLog<I>(fn: (i: I) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }) });
}
export const useLogSteps = () => useLog((i: { date: string; steps: number }) => post('/plan/steps', i));
export const useLogWeight = () => useLog((i: { date: string; kg: number }) => post('/plan/weight', i));
export const useFatigue = () => useLog((i: { date: string; signals: FatigueSignal[] }) => post('/plan/fatigue', i));
export const usePhaseGoal = () => useLog((reached: boolean) => post('/plan/phase/goal', { reached }));

/** Downloads the range as CSV (the cookie goes with the request, so a plain link would also work; this keeps errors visible). */
export async function downloadCsv(r: Range) {
  const res = await fetch(`/api/plan/progress/export?from=${r.from}&to=${r.to}`, { credentials: 'include' });
  if (!res.ok) throw new ApiError(res.status, (await res.text()) || res.statusText);
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: `stepzero-${r.from}-to-${r.to}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
