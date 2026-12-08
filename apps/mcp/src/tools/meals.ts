// Owned by plan (tools) inside platform's MCP server. The meal-planning flow with the user's own Claude:
// get_meal_brief → Claude writes recipes and finds each product with the Carrefour MCP → set_week_meal_plan (the engine
// checks the products, sizes the grams to the calories, checks the budget) → Claude adds the returned cart in Carrefour.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, weekMealPlanInput, type MealBrief, type ShoppingList, type WeekMealPlanResult } from '@stepzero/contracts';
import { api } from '../api.js';

const week = { weekStart: isoDate.optional().describe('Any day of the week to plan (YYYY-MM-DD). Default: this week.') };
const q = (weekStart?: string) => (weekStart ? `?week=${weekStart}` : '');
const json = (x: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(x) }] });

export function registerMeals(server: McpServer) {
  server.registerTool(
    'get_meal_brief',
    {
      title: 'Meal brief',
      description:
        "Everything needed to plan the user's meals for a week: calories and protein for each meal (set by the Stepzero engine), diet, allergies, dislikes, cooking time, grocery budget, store, recent dishes, ratings and feedback, and how to fill set_week_meal_plan. Call it first when the user asks to plan their meals or groceries. If showNumbers is false (eating-disorder answer at onboarding), plan with the numbers but never tell the user a calorie or macro number.",
      inputSchema: week,
    },
    async ({ weekStart }) => json(await api<MealBrief>(`/plan/meal-brief${q(weekStart)}`)),
  );

  server.registerTool(
    'set_week_meal_plan',
    {
      title: 'Save the week of meals',
      description:
        "Saves the week of meals you planned from get_meal_brief, with products found in the Carrefour connector (search_products: send gtin as ean, the label, packaging text and price). The engine gets each product's nutrition from Open Food Facts, checks diet and allergies, re-sizes the protein and carb grams so every meal hits its calories, and checks the budget. If it answers with problems, fix them and call it again. If saved, it returns the grams of every meal and the cart (EAN × packs): show the plan, and add the cart with Carrefour's add_to_cart only once the user agrees.",
      inputSchema: weekMealPlanInput.shape,
    },
    async (input) => json(await api<WeekMealPlanResult>('/plan/week', { method: 'POST', body: JSON.stringify(input) })),
  );

  server.registerTool(
    'get_shopping_list',
    {
      title: 'Shopping list',
      description: "The groceries for the user's planned week: products with EAN, packaging, packs to buy and estimated price, against their budget.",
      inputSchema: week,
    },
    async ({ weekStart }) => json(await api<ShoppingList>(`/plan/shopping-list${q(weekStart)}`)),
  );
}
