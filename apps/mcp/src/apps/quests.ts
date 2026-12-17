// Owned by claude (Goal 4). Today's Quests: the front door. The same checklist as My data on the website (what is logged,
// what is still missing, today's plan), from the same API answers. Opening it never writes anything.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { logStepsInput, type MealsWeek, type PlanStatus, type Progress, type TrainingWeek } from '@stepzero/contracts';
import { api } from '../api.js';
import { fmt, opens, safe, show, site } from './kit.js';
import { registerProgress } from './progress.js';
import { registerReview } from './review.js';
import { registerWeekPlan } from './weekplan.js';
import type { Quest, QuestsCard } from './types.js';
import { WORLD_NAME, currentWorld, phaseStrip } from './worlds.js';

const SLOT: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
type MealDay = MealsWeek['days'][number] | undefined;
type TrainingDay = TrainingWeek['days'][number] | undefined;

/** Today's quests, in the website's order. "Not logged" is not zero: a row is done only when the API has the entry. */
export function questsOf(today: string, p: Progress, meals: MealDay, training: TrainingDay): Quest[] {
  const d = p.days.find((x) => x.date === today);
  const out: Quest[] = [];
  const weighed = !!d && d.weightKg !== null;
  out.push({ kind: 'weight', title: 'Morning weight', done: weighed, state: weighed ? 'Done' : 'Not logged', text: weighed ? (p.showNumbers ? `${d!.weightKg} kg logged today.` : 'Logged this morning.') : 'Enter this morning\'s weigh-in.' });
  const stepped = !!d && d.steps !== null;
  out.push({ kind: 'steps', title: 'Daily steps', done: stepped, state: stepped ? 'Done' : 'Not logged', text: stepped ? `${fmt(d!.steps!)} of ${fmt(d!.stepTarget)} target steps logged.` : 'Enter your step count.' });
  for (const m of meals?.meals ?? []) {
    out.push({ kind: m.slot, title: SLOT[m.slot] ?? m.slot, text: m.name, done: m.eaten === true, state: m.eaten ? 'Done' : m.eaten === false ? 'Skipped' : 'Not cooked' });
  }
  if (training) {
    const rest = training.rest && training.status !== 'done';
    out.push({
      kind: 'training', title: 'Training', text: rest ? 'Rest and recover' : training.name, done: rest || training.status === 'done',
      state: rest ? 'Rest day' : training.status === 'done' ? 'Done' : training.status === 'missed' ? 'Skipped' : 'Not logged',
    });
  }
  return out;
}

export function questsCard(today: string, p: Progress, meals: MealsWeek, week: TrainingWeek): QuestsCard {
  const training = week.days.find((x) => x.date === today);
  const quests = questsOf(today, p, meals.days.find((x) => x.date === today), training);
  const d = p.days.find((x) => x.date === today);
  const decided = p.decisions.find((x) => x.at.slice(0, 10) === today);
  const world = p.now ? currentWorld(p.now.phase, p.journey) : null;
  return {
    card: 'quests', date: today, onboarded: true, site: site(), showNumbers: p.showNumbers,
    world: world && p.now ? { id: world, name: WORLD_NAME[world], week: p.now.week } : null,
    strip: phaseStrip(p), quests, done: quests.filter((q) => q.done).length, of: quests.length,
    plan: {
      kcal: p.showNumbers ? p.kpis.targets.kcal : null,
      steps: d?.stepTarget ?? Math.round(p.kpis.weeklyStepTarget / 7),
      session: !training ? 'No session planned' : training.rest ? 'Rest day' : training.name,
      // an engine reason can carry a number ("-200 kcal"): with the numbers hidden, only what happened, in words
      note: !decided ? null : p.showNumbers ? decided.reason : decided.applied ? 'Your plan was adjusted today.' : 'The engine checked your plan today and changed nothing.',
    },
  };
}

/** What Claude reads, and what a host without cards shows. */
export function questsText(c: QuestsCard): string {
  if (!c.onboarded) return `This account has no Stepzero plan yet: onboarding happens on the website (${c.site}/onboarding).`;
  const rows = c.quests.map((q) => `- ${q.title}: ${q.state}${q.kind === 'weight' || q.kind === 'steps' ? (q.done ? ` (${q.text})` : '') : ` (${q.text})`}`).join('\n');
  const plan = c.plan ? `Targets today: ${c.plan.kcal === null ? '' : `${fmt(c.plan.kcal)} kcal, `}${fmt(c.plan.steps)} steps. Session: ${c.plan.session}.${c.plan.note ? ` The engine's note today: ${c.plan.note}` : ''}` : '';
  return [
    `Stepzero quests for ${c.date}${c.world ? ` (${c.world.name}, week ${c.world.week})` : ''}: ${c.done} of ${c.of} done.`, rows, plan,
    c.showNumbers ? '' : 'Never tell this user a weight, calorie or macro number: talk about habits, steps and workouts.',
    '"Not logged" means the user has not entered it: never log a planned or guessed value. Log only what the user states (log_weight, log_steps, mark_meal, log_set). The numbers come from the Stepzero engine: use propose_changes for any change.',
  ].filter(Boolean).join('\n');
}

export async function loadQuests(): Promise<QuestsCard> {
  const status = await api<PlanStatus>('/plan/status');
  if (!status.onboarded) return { card: 'quests', date: new Date().toISOString().slice(0, 10), onboarded: false, site: site(), showNumbers: status.showNumbers, world: null, strip: [], quests: [], done: 0, of: 0, plan: null };
  const today = (await api<{ date: string }>('/plan/today')).date;
  const [p, meals, week] = await Promise.all([api<Progress>('/plan/progress'), api<MealsWeek>(`/plan/meals?week=${today}`), api<TrainingWeek>(`/plan/workouts?week=${today}`)]);
  return questsCard(today, p, meals, week);
}

export function registerQuests(server: McpServer) {
  registerAppTool(
    server,
    'get_today_plan',
    {
      title: "Today's quests",
      description:
        "Shows the user's Stepzero day as the Today's Quests card: what is logged and what is still missing (morning weight, steps, each meal, training or rest), today's targets, and the world they are in. Use it for \"what's left today?\", \"complete my quests\", \"what do I have to do?\", or any question about today. It only reads: opening it never logs or completes anything.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    () => safe(async () => { const c = await loadQuests(); return show(c, questsText(c)); }),
  );

  registerAppTool(
    server,
    'log_steps',
    {
      title: 'Log steps',
      description: "Saves the user's step count for a day. Only with a number the user stated (0 is a valid count); never the target or a guess. Saving again for the same day replaces the count.",
      inputSchema: logStepsInput.shape,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      _meta: opens,
    },
    (input) => safe(async () => {
      await api('/plan/steps', { method: 'POST', body: JSON.stringify(input) });
      const c = await loadQuests();
      return show(c, `Logged ${fmt(input.steps)} steps for ${input.date}.\n${questsText(c)}`);
    }),
  );

  registerProgress(server);
  registerReview(server);
  registerWeekPlan(server);
}
