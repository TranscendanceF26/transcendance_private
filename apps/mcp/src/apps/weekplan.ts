// Week plan:week's dinners as a carousel, and the basket against the budget, as API plans them. Reading it never
// changes the plan; the shopping goes through the Supply run card (get_shopping_list), the planning through Claude.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, type MealsWeek } from '@stepzero/contracts';
import { fmt, opens, safe, show } from './kit.js';
import { api } from '../api.js';
import { addDays } from './review.js';
import type { PlannedDinner, WeekPlanCard } from './types.js';

type Meal = MealsWeek['days'][number]['meals'][number];
const state = (eaten: boolean | null) => (eaten ? 'cooked' : eaten === false ? 'skipped' : 'not cooked yet');

/** The dinner of a day, or its last meal when it has none (a one-meal day). Numbers only when the user may see them. */
function dinnerOf(meals: Meal[], showNumbers: boolean): PlannedDinner | null {
  const m = meals.find((x) => x.slot === 'dinner') ?? meals[meals.length - 1];
  if (!m) return null;
  return { slot: m.slot, name: m.name, subtitle: m.subtitle, minutes: m.minutes, kcal: showNumbers ? m.kcal : null, proteinG: showNumbers ? m.proteinG : null, eaten: m.eaten };
}

export function weekPlanCard(today: string, w: MealsWeek): WeekPlanCard {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(w.weekStart, i);
    return { date, dinner: dinnerOf(w.days.find((d) => d.date === date)?.meals ?? [], w.showNumbers) };
  });
  const b = w.basket;
  return {
    card: 'weekplan', today, weekStart: w.weekStart, showNumbers: w.showNumbers,
    current: today >= w.weekStart && today <= addDays(w.weekStart, 6),
    planned: w.planned && days.some((d) => d.dinner),
    days,
    basket: b ? { totalEur: b.totalEur, budgetEur: b.budgetEur, recipes: b.recipes, ingredients: b.ingredients } : null,
  };
}

/** What Claude reads: every meal of every day (not only the dinners the card shows), and the basket. */
export function weekPlanText(c: WeekPlanCard, w: MealsWeek): string {
  const head = `Stepzero meal plan, week of ${c.weekStart}${c.current ? ' (this week)' : ''}`;
  if (!c.planned) return `${head}: no meals are planned yet. To plan it, use get_meal_brief, then set_week_meal_plan.`;
  const meal = (m: Meal) => `${m.slot}: ${m.name} (${m.subtitle}), ${m.minutes} min${w.showNumbers ? `, ${fmt(m.kcal)} kcal, ${m.proteinG} g protein` : ''}, ${state(m.eaten)}`;
  const rows = c.days.map((d) => {
    const meals = w.days.find((x) => x.date === d.date)?.meals ?? [];
    return `- ${d.date}: ${meals.length ? meals.map(meal).join('; ') : 'nothing planned'}`;
  });
  const b = w.basket;
  return [
    `${head}, planned by ${w.by ?? 'the engine'}${w.batchCook ? ', batch cooking' : ''}.`,
    w.showNumbers ? `Daily targets: ${fmt(w.daily.kcal)} kcal, ${w.daily.proteinG} g protein.` : 'Never tell this user a calorie or macro number.',
    ...rows,
    b ? `Basket: ${b.totalEur.toFixed(2)} EUR of a ${b.budgetEur.toFixed(2)} EUR budget (${b.people} people, ${b.meals} meals, ${b.recipes} recipes, ${b.ingredients} ingredients).` : '',
    'Open a recipe with get_meal. The shopping list is get_shopping_list. Changes to the plan go through set_week_meal_plan or propose_changes: the engine checks them.',
  ].filter(Boolean).join('\n');
}

export function registerWeekPlan(server: McpServer) {
  registerAppTool(
    server,
    'get_week_meal_plan',
    {
      title: 'Week plan',
      description:
        "The user's 7 days of meals (planned or not yet) with eaten or skipped, and this week's basket against the budget, shown as the Week plan card: the dinners of the week side by side. Use it for \"what's for dinner this week?\", \"show my week of meals\". It only reads. From the card the user can open a recipe or the shopping list for Carrefour.",
      inputSchema: { weekStart: isoDate.optional().describe('Any day of the week (YYYY-MM-DD). Default: this week.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ weekStart }) => safe(async () => {
      const today = (await api<{ date: string }>('/plan/today')).date;
      const w = await api<MealsWeek>(`/plan/meals?week=${weekStart ?? today}`);
      const c = weekPlanCard(today, w);
      return show(c, weekPlanText(c, w));
    }),
  );
}
