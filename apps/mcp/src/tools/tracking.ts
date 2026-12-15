// Owned by plan (tools) inside platform's MCP server. What happened, logged from Claude, and the user's progress.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { logWeightInput, markMealInput, progressQuery, skipWorkoutInput, type Progress } from '@stepzero/contracts';
import { z } from 'zod';
import { api } from '../api.js';

const json = (x: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(x) }] });

export function registerTracking(server: McpServer) {
  server.registerTool(
    'get_progress',
    {
      title: 'Progress',
      description:
        "The user's progress for a date range (default: last 30 days): KPIs (steps this week, weight and its 7-day trend, today's targets), the calorie journey (phases), one row per day (weight, 7-day average, steps vs target, calories target vs eaten, workout done or missed) and the engine's decisions with their reasons. Use it for \"am I on track?\" or \"why did my calories change?\". If showNumbers is false (eating-disorder answer at onboarding), never tell the user a calorie, macro or weight number: talk about habits, steps and workouts.",
      inputSchema: progressQuery.shape,
    },
    async ({ from, to }) => json(await api<Progress>(`/plan/progress?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}`)),
  );

  server.registerTool(
    'log_weight',
    { title: 'Log weight', description: "Saves the user's morning weight for a day (kg). The engine judges the 7-day trend, never one weigh-in.", inputSchema: logWeightInput.shape },
    async (input) => {
      await api('/plan/weight', { method: 'POST', body: JSON.stringify(input) });
      return json({ ok: true });
    },
  );

  server.registerTool(
    'mark_meal',
    {
      title: 'Meal eaten or skipped',
      description:
        'Marks a planned meal as eaten (cooked as planned) or skipped. When skipped, send kcal: the calories the user ate instead. If they don\'t know, ask what they ate and roughly how much, estimate the calories yourself, tell them your estimate, and send it (0 if they ate nothing). The engine needs the day\'s real intake, not a zero. reason is optional ("ate out").',
      inputSchema: markMealInput.shape,
    },
    async (input) => json(await api('/plan/meals/mark', { method: 'POST', body: JSON.stringify(input) })),
  );

  server.registerTool(
    'skip_workout',
    {
      title: 'Skip a workout',
      description: "Marks a workout as missed, with the reason (\"sick\", \"no time\"). A missed session doesn't progress; the weekly review reads the reason. Get the workout id from get_today_plan.",
      inputSchema: { workoutId: z.string().uuid(), ...skipWorkoutInput.shape },
    },
    async ({ workoutId, reason }) => json(await api(`/plan/workouts/${workoutId}/skip`, { method: 'POST', body: JSON.stringify({ reason }) })),
  );
}
