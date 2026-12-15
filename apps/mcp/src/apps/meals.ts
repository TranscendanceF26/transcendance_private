// Owned by claude (Goal 4). Today's Meal: the kitchen drawer. The day's recipes and one recipe with its grams and steps.
// Looking at a recipe never marks it: "I cooked it" is the only thing that does (mark_meal, plan's tool).
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, type MealDetail, type MealsWeek } from '@stepzero/contracts';
import { z } from 'zod';
import { api } from '../api.js';
import { fmt, opens, safe, show } from './kit.js';
import type { MealsCard, RecipeCard } from './types.js';

const todayIs = async () => (await api<{ date: string }>('/plan/today')).date;
const state = (eaten: boolean | null) => (eaten ? 'cooked' : eaten === false ? 'skipped' : 'not cooked yet');

export function mealsText(c: MealsCard): string {
  if (!c.meals.length) return `No meals are planned on ${c.date}.`;
  const rows = c.meals.map((m) => `- ${m.slot}: ${m.name} (${m.subtitle}), ${m.minutes} min${c.showNumbers ? `, ${fmt(m.kcal)} kcal, ${m.proteinG} g protein` : ''}: ${state(m.eaten)}`).join('\n');
  return `Stepzero meals for ${c.date}:\n${rows}\nOpen one with get_meal. Mark a meal cooked only when the user says they cooked it (mark_meal).${c.showNumbers ? '' : ' Never tell this user a calorie or macro number.'}`;
}
export function recipeText(m: MealDetail): string {
  return [
    `${m.name} (${m.subtitle}), ${m.slot} on ${m.date}, ${m.minutes} min: ${state(m.eaten)}.`,
    `Ingredients (grams sized by the Stepzero engine): ${m.ingredients.map((i) => `${i.name} ${i.grams} g`).join(', ')}.`,
    `Steps: ${m.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`,
    m.utensils.length ? `Utensils: ${m.utensils.join(', ')}.` : '',
    m.showNumbers ? `Nutrition: ${fmt(m.nutrition.kcal)} kcal, ${m.nutrition.proteinG} g protein, ${m.nutrition.carbsG} g carbs, ${m.nutrition.fatG} g fat.` : 'Never tell this user a calorie or macro number.',
    m.swaps.length ? `Swaps available: ${m.swaps.map((s) => `${s.current} -> ${s.options.map((o) => o.name).join(' / ')}`).join('; ')}.` : '',
    'Viewing a recipe does not mark it. Use mark_meal only when the user says they cooked or skipped it; use propose_changes to shift grams.',
  ].filter(Boolean).join('\n');
}

export function registerMealCards(server: McpServer) {
  registerAppTool(
    server,
    'get_meals',
    {
      title: "Today's meals",
      description: "Shows the meals planned for one day as the Today's Meal card (each slot, the dish, cooked or not). Use it for \"what am I eating today?\". It only reads.",
      inputSchema: { date: isoDate.optional().describe('YYYY-MM-DD. Default: today.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ date }) => safe(async () => {
      const today = await todayIs(), day = date ?? today;
      const week = await api<MealsWeek>(`/plan/meals?week=${day}`);
      const c: MealsCard = { card: 'meals', date: day, today, showNumbers: week.showNumbers, meals: week.days.find((d) => d.date === day)?.meals.map(({ recipeId: _r, ...m }) => m) ?? [] };
      return show(c, mealsText(c));
    }),
  );

  registerAppTool(
    server,
    'get_meal',
    {
      title: 'Recipe',
      description: 'Shows one meal as a recipe card: the ingredients with the grams the engine calculated, the steps, utensils, nutrition and the swaps available. Use it for "show dinner", "how do I cook tonight\'s meal?". It only reads: it never marks the meal cooked.',
      inputSchema: { date: isoDate.optional().describe('YYYY-MM-DD. Default: today.'), slot: z.enum(['breakfast', 'lunch', 'dinner']) },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ date, slot }) => safe(async () => {
      const today = await todayIs();
      const meal = await api<MealDetail>(`/plan/meals/${date ?? today}/${slot}`);
      const c: RecipeCard = { card: 'recipe', today, meal };
      return show(c, recipeText(meal));
    }),
  );
}
