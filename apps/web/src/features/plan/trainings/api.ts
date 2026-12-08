// Owned by plan. The training API from the web app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LogSetInput, TrainingWeek, WorkoutDetail, WorkoutResult } from '@stepzero/contracts';
import { api } from '../../../app/api';

export type WorkoutType = 'gym' | 'no_excuse';

export function useTrainingWeek(week: string) {
  return useQuery({ queryKey: ['plan', 'workouts', 'week', week], queryFn: () => api<TrainingWeek>(`/plan/workouts?week=${week}`) });
}

/** A day's session of one type (created the first time on or before its day; a preview after). null on a rest day. */
export function useWorkoutDay(date: string, type: WorkoutType | null, enabled = true) {
  return useQuery({
    queryKey: ['plan', 'workouts', 'day', date, type],
    queryFn: () => api<WorkoutDetail | null>(`/plan/workouts/day/${date}${type ? `?type=${type}` : ''}`),
    enabled,
  });
}

function useWorkoutMutation<I, O>(fn: (id: string, input: I) => Promise<O>, date: string, type: WorkoutType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: I }) => fn(id, input),
    onSuccess: (out) => {
      if (out && typeof out === 'object' && 'exercises' in out) qc.setQueryData(['plan', 'workouts', 'day', date, type], out);
      else void qc.invalidateQueries({ queryKey: ['plan', 'workouts'] });
    },
  });
}

export const useLogSet = (date: string, type: WorkoutType) =>
  useWorkoutMutation((id, s: LogSetInput) => api<WorkoutDetail>(`/plan/workouts/${id}/sets`, { method: 'POST', body: JSON.stringify(s) }), date, type);
export const useFinish = (date: string, type: WorkoutType) =>
  useWorkoutMutation((id, b: { easy?: boolean; note?: string }) => api<WorkoutResult>(`/plan/workouts/${id}/finish`, { method: 'POST', body: JSON.stringify(b) }), date, type);
export const useSkip = (date: string, type: WorkoutType) =>
  useWorkoutMutation((id, b: { reason?: string }) => api<{ ok: true }>(`/plan/workouts/${id}/skip`, { method: 'POST', body: JSON.stringify(b) }), date, type);
