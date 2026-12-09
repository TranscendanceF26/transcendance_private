// Owned by plan (tools) inside platform's MCP server. The reading tools of docs/product.md §7 (today's workout, a meal, the
// week, the review, the recipes) and the two that act: a note for the plan, and changes the engine checks.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { addNoteInput, isoDate, proposeChangesInput, workoutType, type ChangeResult, type WorkoutDetail } from '@stepzero/contracts';
import { z } from 'zod';
import { api } from '../api.js';

const weekStart = { weekStart: isoDate.optional().describe('Any day of the week (YYYY-MM-DD). Default: this week.') };
const q = (w?: string) => (w ? `?week=${w}` : '');
const json = (x: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(x) }] });

export function registerPlan(server: McpServer) {
  server.registerTool(
    'get_workout',
    {
      title: 'Workout',
      description: "One full session: exercises, sets, target reps and load, rest, effort (RIR), what was logged and what the user did last time. type gym is the program's session; no_excuse is the home session with no equipment. Null on a rest day.",
      inputSchema: { date: isoDate.describe('YYYY-MM-DD'), type: workoutType.optional().describe('Default: the one the program planned for that day.') },
    },
    async ({ date, type }) => json(await api<WorkoutDetail | null>(`/plan/workouts/day/${date}${type ? `?type=${type}` : ''}`)),
  );

  server.registerTool(
    'get_meal',
    {
      title: 'Meal',
      description: 'One meal as a recipe card: the ingredients with the grams the engine calculated for the calories, the steps, nutrition, allergens and the swaps available.',
      inputSchema: { date: isoDate.describe('YYYY-MM-DD'), slot: z.enum(['breakfast', 'lunch', 'dinner']) },
    },
    async ({ date, slot }) => json(await api(`/plan/meals/${date}/${slot}`)),
  );

  server.registerTool(
    'get_week_meal_plan',
    {
      title: 'Week of meals',
      description: "The user's 7 days of meals (planned or not yet) with eaten or skipped, and this week's basket against the budget.",
      inputSchema: weekStart,
    },
    async ({ weekStart: w }) => json(await api(`/plan/meals${q(w)}`)),
  );

  server.registerTool(
    'get_week_review',
    {
      title: 'Week review',
      description: 'What happened in a week, to review it with the user: workouts done and missed, pain and notes, meals skipped and why, hunger notes, weight trend, steps, money spent.',
      inputSchema: weekStart,
    },
    async ({ weekStart: w }) => json(await api(`/plan/week-review${q(w)}`)),
  );

  server.registerTool(
    'list_recipes',
    {
      title: 'Recipes',
      description: "The recipe library that fits this user (diet, allergies, dislikes), with the cost of a portion. Filter by the time they have, or leave out ingredients.",
      inputSchema: {
        maxMinutes: z.number().int().min(5).max(180).optional().describe('Longest cooking time, in minutes.'),
        exclude: z.array(z.string().max(40)).max(20).optional().describe('Ingredients to leave out.'),
      },
    },
    async ({ maxMinutes, exclude }) => {
      const p = new URLSearchParams({ ...(maxMinutes ? { maxMinutes: String(maxMinutes) } : {}), ...(exclude?.length ? { exclude: exclude.join(',') } : {}) });
      return json(await api(`/plan/recipes${p.size ? `?${p}` : ''}`));
    },
  );

  server.registerTool(
    'add_context_note',
    {
      title: 'Remember this',
      description: 'Saves one thing the user told you that the plan should remember: an injury or pain, a food they dislike, a schedule limit, how a meal went. One short sentence. The same as the note the in-app coach saves.',
      inputSchema: addNoteInput.shape,
    },
    async (input) => json(await api('/plan/notes', { method: 'POST', body: JSON.stringify(input) })),
  );

  server.registerTool(
    'propose_changes',
    {
      title: 'Propose changes',
      description:
        'Proposes changes to the plan: swap an exercise, set the sets and reps, shift grams between ingredients, set the calorie target. The Stepzero engine checks each one (never under the calorie floor, never an exercise that loads an injured area, reps within 5–15) and answers applied or refused with the reason: explain a refusal to the user in your own words, and never say a change was made unless it came back applied.',
      inputSchema: proposeChangesInput.shape,
    },
    async (input) => json(await api<ChangeResult[]>('/plan/changes', { method: 'POST', body: JSON.stringify(input) })),
  );
}
