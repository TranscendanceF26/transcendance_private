// Owned by platform. Stand-in for plan's EnginePort with the prototype's sample data.
// Plan replaces it by binding the real engine to ENGINE_PORT in PlanModule; then delete this file.
import { Injectable } from '@nestjs/common';
import type { ChangeResult, EnginePort, ProposedChange, RecipeSummary, ShoppingList, TodayPlan, WeekMealPlanInput, WeekMealPlanResult, WeekReview } from '@stepzero/contracts';

@Injectable()
export class FakeEngine implements EnginePort {
  async getTodayPlan(_userId: string, date: string): Promise<TodayPlan> {
    return {
      date,
      targets: { kcal: 2250, proteinG: 157, fatG: 78, carbsG: 230, fibreG: 34, steps: 12000 },
      workout: {
        id: 'w-lower-2', type: 'gym', name: 'Lower 2',
        exercises: [{ exerciseId: 'split-squat', name: 'Bulgarian split squat', sets: 3, repsMin: 8, repsMax: 10, loadKg: 30, restS: 120, rir: 2 }],
      },
      meals: [{ slot: 'dinner', recipeId: 'bolo', name: 'Penne bolognese', kcal: 820, proteinG: 62, ingredients: [{ ingredientId: 'beef5', name: 'Lean beef mince 5%', grams: 180 }, { ingredientId: 'penne', name: 'Penne', grams: 110 }] }],
    };
  }
  async getWeekReview(_userId: string, weekStart: string): Promise<WeekReview> {
    return {
      weekStart,
      workouts: { planned: 4, done: 3, missed: [{ date: weekStart, name: 'Upper 2', reason: 'knee hurt' }] },
      meals: { skipped: [], notes: ['too much rice at lunch'] },
      pain: [{ date: weekStart, area: 'knee', exercise: 'Bulgarian split squat' }],
      weight: { trendKgPerWeek: -0.4, onPace: true },
      steps: { weeklyTarget: 84000, done: 79000 },
      groceries: { spentEur: 97.5, budgetEur: 100 },
    };
  }
  async listRecipes(): Promise<RecipeSummary[]> {
    return [{ id: 'bolo', name: 'Penne bolognese', minutes: 25, costPerPortionEur: 2.4, hasPhoto: true }];
  }
  async setWeekMealPlan(_userId: string, _input: WeekMealPlanInput): Promise<WeekMealPlanResult> {
    return { saved: true, dailyKcal: 2250, dailyProteinG: 157, basketEur: 97.5 };
  }
  async proposeChanges(_userId: string, changes: ProposedChange[]): Promise<ChangeResult[]> {
    return changes.map((change) => ({ change, applied: false, reason: 'FakeEngine: the real engine is not merged yet' }));
  }
  async getShoppingList(_userId: string, weekStart: string): Promise<ShoppingList> {
    return { weekStart, budgetEur: 100, store: 'Carrefour drive', items: [{ name: 'Lean beef mince 5%', grams: 1260, packs: 3, packG: 500, estEur: 18.9 }], totalEur: 18.9 };
  }
  async logSteps(): Promise<void> {}
  async logWeight(): Promise<void> {}
  async addContextNote(): Promise<void> {}
}
