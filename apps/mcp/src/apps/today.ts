// Owned by platform. "Today" MCP App: a tool Claude calls, and the card Claude renders inline.
import { readFile } from 'node:fs/promises';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { logStepsInput, type TodayPlan } from '@stepzero/contracts';
import { api } from '../api.js';

const URI = 'ui://stepzero/today.html';
const html = new URL('../../dist/views/today.html', import.meta.url); // built by `vite build`

function summary(p: TodayPlan) {
  const w = p.workout ? `${p.workout.name}: ${p.workout.exercises.map((e) => `${e.name} ${e.sets}x${e.repsMin}-${e.repsMax}${e.loadKg ? ` @${e.loadKg}kg` : ''}`).join(', ')}` : 'rest day';
  const meals = p.meals.map((m) => `${m.slot}: ${m.name} (${m.ingredients.map((i) => `${i.name} ${i.grams} g`).join(', ')})`).join('; ');
  return `Targets ${p.targets.kcal} kcal, ${p.targets.proteinG} g protein, ${p.targets.steps} steps. Workout: ${w}. Meals: ${meals}. The numbers come from the Stepzero engine: do not change them; use propose_changes for any change.`;
}

export function registerToday(server: McpServer) {
  registerAppTool(
    server,
    'get_today_plan',
    {
      title: "Today's plan",
      description: "Shows the user's Stepzero plan for today as a card: targets (kcal, protein, steps), the workout with sets, reps and loads, and the meals with grams per ingredient. Use it for \"what's my workout today\", \"what do I eat today\", or any question about today.",
      inputSchema: {},
      _meta: { ui: { resourceUri: URI } },
    },
    async () => {
      const plan = await api<TodayPlan>('/plan/today');
      // text for Claude (and for hosts without MCP Apps), structured data for the card
      return { content: [{ type: 'text', text: summary(plan) }], structuredContent: { ...plan } };
    },
  );

  // Only the card calls this (hidden from the model): the "Log steps" field.
  registerAppTool(
    server,
    'log_steps',
    {
      title: 'Log steps',
      description: "Saves the user's step count for a day.",
      inputSchema: logStepsInput.shape,
      _meta: { ui: { resourceUri: URI, visibility: ['app'] } },
    },
    async (input) => {
      await api('/plan/steps', { method: 'POST', body: JSON.stringify(input) });
      return { content: [{ type: 'text', text: `Logged ${input.steps} steps for ${input.date}.` }] };
    },
  );

  registerAppResource(server, 'Stepzero today', URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [{ uri: URI, mimeType: RESOURCE_MIME_TYPE, text: await readFile(html, 'utf8') }],
  }));
}
