// Owned by plan. The meals API from the web app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MealDetail, MealSlot, MealsWeek, ShoppingList } from '@stepzero/contracts';
import { api } from '../../../app/api';

const post = <T,>(path: string, body: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const useMealsWeek = (week: string) =>
  useQuery({ queryKey: ['plan', 'meals', 'week', week], queryFn: () => api<MealsWeek>(`/plan/meals?week=${week}`) });
export const useMeal = (date: string, slot: MealSlot, enabled = true) =>
  useQuery({ queryKey: ['plan', 'meals', 'meal', date, slot], queryFn: () => api<MealDetail>(`/plan/meals/${date}/${slot}`), enabled });
export const useShoppingList = (week: string, enabled: boolean) =>
  useQuery({ queryKey: ['plan', 'meals', 'list', week], queryFn: () => api<ShoppingList>(`/plan/shopping-list?week=${week}`), enabled });

/** Any change to meals refreshes every meals view. */
function useMealsMutation<I, O>(fn: (i: I) => Promise<O>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['plan', 'meals'] }) });
}
export const useQuickPlan = () => useMealsMutation((week: string) => post<{ basketEur: number; underBudget: boolean; reason: string }>('/plan/week/generate', { week }));
export const useClearWeek = () => useMealsMutation((week: string) => post<{ ok: true }>('/plan/week/clear', { week }));
export const useSwap = () =>
  useMealsMutation((i: { date: string; slot: MealSlot; swap: string; ingredientId: string }) => post<{ applied: boolean; reason: string }>('/plan/meals/swap', i));
export const useRate = () => useMealsMutation((i: { recipeId: string; stars: number }) => post<{ ok: true }>('/plan/recipes/rate', i));
export const useMarkMeal = () =>
  useMealsMutation((i: { date: string; slot: MealSlot; eaten: boolean; reason?: string; kcal?: number }) => post<{ ok: true }>('/plan/meals/mark', i));
