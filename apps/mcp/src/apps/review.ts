// Weekly review: one week looked back on. Workouts done and missed, steps, meals skipped and
// why, pain, the weight trend and the groceries, as the API's week review reports them. "What should change next week?"
// goes back to Claude, which proposes changes the engine checks: the card itself changes nothing.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, type PlanStatus, type WeekReview } from '@stepzero/contracts';
import { api } from '../api.js';
import { fmt, opens, safe, show } from './kit.js';
import type { ReviewCard } from './types.js';

/** A day N days after an ISO date (calendar arithmetic, at noon UTC so no time zone moves the day). */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function reviewCard(today: string, r: WeekReview, showNumbers: boolean): ReviewCard {
  return {
    card: 'review', today, weekStart: r.weekStart, showNumbers,
    current: today >= r.weekStart && today <= addDays(r.weekStart, 6),
    review: { ...r, weight: { onPace: r.weight.onPace, trendKgPerWeek: showNumbers ? r.weight.trendKgPerWeek : null } },
  };
}

const why = (reason: string | null) => (reason ? ` (${reason})` : '');
const eur = (n: number) => `${n.toFixed(2)} EUR`;

/** What Claude reads, and what a host without cards shows. */
export function reviewText(c: ReviewCard): string {
  const r = c.review;
  const t = r.weight.trendKgPerWeek;
  return [
    `Stepzero week review, ${c.weekStart} to ${addDays(c.weekStart, 6)}${c.current ? ' (this week, still going)' : ''}.`,
    `Training: ${r.workouts.done} of ${r.workouts.planned} sessions done.${r.workouts.missed.length ? ` Missed: ${r.workouts.missed.map((m) => `${m.date} ${m.name}${why(m.reason)}`).join('; ')}.` : ''}`,
    `Steps: ${fmt(r.steps.done)} of the ${fmt(r.steps.weeklyTarget)} weekly target.`,
    r.meals.skipped.length ? `Meals skipped: ${r.meals.skipped.map((m) => `${m.date} ${m.slot}${why(m.reason)}`).join('; ')}.` : 'No meal skipped.',
    r.meals.notes.length ? `Meal and hunger notes: ${r.meals.notes.join(' / ')}.` : '',
    r.pain.length ? `Pain reported: ${r.pain.map((p) => `${p.date} ${p.area}${p.exercise ? ` (${p.exercise})` : ''}`).join('; ')}.` : 'No pain reported.',
    t === null
      ? `Weight: ${r.weight.onPace ? 'on pace' : 'not on pace'} for this phase. Never tell this user a weight, calorie or macro number.`
      : `Weight: trend ${t > 0 ? '+' : ''}${t.toFixed(1)} kg a week, ${r.weight.onPace ? 'on pace' : 'not on pace'} for this phase.`,
    `Groceries: ${eur(r.groceries.spentEur)} spent of a ${eur(r.groceries.budgetEur)} budget.`,
    'To change next week, talk it through with the user, then use propose_changes or add_context_note: the Stepzero engine checks every change.',
  ].filter(Boolean).join('\n');
}

async function load(weekStart: string | undefined): Promise<ReviewCard> {
  const [status, today] = await Promise.all([api<PlanStatus>('/plan/status'), api<{ date: string }>('/plan/today')]);
  const r = await api<WeekReview>(`/plan/week-review${weekStart ? `?week=${weekStart}` : ''}`);
  return reviewCard(today.date, r, status.showNumbers);
}

export function registerReview(server: McpServer) {
  registerAppTool(
    server,
    'get_week_review',
    {
      title: 'Weekly review',
      description:
        "What happened in a week, to review it with the user, shown as the Weekly review card: workouts done and missed with the reasons, steps against the weekly target, meals skipped and why, hunger notes, pain, the weight trend (on pace or not for the phase) and the money spent on groceries. Use it for \"review my week\", \"how did last week go?\". It only reads. The user can ask from it what should change next week: discuss it, then use propose_changes.",
      inputSchema: { weekStart: isoDate.optional().describe('Any day of the week (YYYY-MM-DD). Default: this week.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ weekStart }) => safe(async () => { const c = await load(weekStart); return show(c, reviewText(c)); }),
  );
}
