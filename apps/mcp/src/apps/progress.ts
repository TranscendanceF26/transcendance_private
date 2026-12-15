// Owned by claude (Goal 4). Progress: the look back over the last 30 days. The 7-day weight average and its trend, the
// worlds of the journey, steps and workouts, and the engine's last decision with its reason, all as the API computed
// them. The only write is this morning's weigh-in, on a tap (log_weight, plan's tool).
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { PlanStatus, Progress } from '@stepzero/contracts';
import { api } from '../api.js';
import { fmt, opens, safe, show, site } from './kit.js';
import type { ProgressCard } from './types.js';
import { WORLD_NAME, currentWorld, phaseStrip } from './worlds.js';

/** The card's data, from one /plan/progress answer. Counts what the API reports; computes no weight or calorie. */
export function progressCard(today: string, p: Progress): ProgressCard {
  const world = p.now ? currentWorld(p.now.phase, p.journey) : null;
  const k = p.kpis;
  const last = p.decisions[0];
  // an engine reason can carry a number ("-200 kcal"): with the numbers hidden, the card only says the plan changed
  const decision = last ? { at: last.at.slice(0, 10), applied: last.applied, reason: p.showNumbers ? last.reason : null } : null;
  // the range starts when the plan did, if that is later: "0 missed since 16 Nov" is wrong on the first day
  const began = p.journey[0]?.from;
  const from = began && began > p.from ? began : p.from;
  return {
    card: 'progress', onboarded: true, site: site(), today, from, to: p.to, showNumbers: p.showNumbers,
    world: world && p.now ? { id: world, name: WORLD_NAME[world], week: p.now.week, since: p.now.since } : null,
    strip: phaseStrip(p),
    loggedToday: p.days.some((d) => d.date === today && d.weightKg !== null),
    weight: p.showNumbers ? {
      latestKg: k.weightKg, avg7Kg: k.weightAvg7Kg, trendKgPerWeek: k.weightTrendKgPerWeek, sinceStartKg: p.now?.weightChangeKg ?? null,
      line: p.days.filter((d) => d.date >= from && d.weightAvg7Kg !== null).map((d) => ({ date: d.date, kg: d.weightAvg7Kg! })),
    } : null,
    steps: { thisWeek: k.stepsThisWeek, weeklyTarget: k.weeklyStepTarget, perRemainingDay: k.stepsPerRemainingDay },
    workouts: { done: p.days.filter((d) => d.workout === 'done').length, missed: p.days.filter((d) => d.workout === 'missed').length },
    decision,
  };
}

const kg = (n: number) => `${n.toFixed(1)} kg`;
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n).toFixed(1)} kg`;

/** What Claude reads, and what a host without cards shows. */
export function progressText(c: ProgressCard): string {
  if (!c.onboarded) return `This account has no Stepzero plan yet: onboarding happens on the website (${c.site}/onboarding).`;
  const w = c.weight;
  const weight = !w
    ? `Weight: ${c.loggedToday ? 'logged' : 'not logged'} this morning. Never tell this user a weight, calorie or macro number: talk about habits, steps and workouts.`
    : w.avg7Kg === null
      ? `Weight: not enough weigh-ins for a 7-day average yet.${c.loggedToday ? '' : ' Not logged this morning.'}`
      : `Weight: 7-day average ${kg(w.avg7Kg)}${w.trendKgPerWeek !== null ? `, trend ${signed(w.trendKgPerWeek)} a week` : ''}${w.sinceStartKg !== null ? `, ${signed(w.sinceStartKg)} since this phase started` : ''}.${c.loggedToday ? '' : ' Not logged this morning.'}`;
  return [
    `Stepzero progress from ${c.from} to ${c.to}${c.world ? `: ${c.world.name}, week ${c.world.week} (since ${c.world.since})` : ''}.`,
    c.strip.length ? `Route: ${c.strip.map((s) => `${s.name}${s.state === 'current' ? ' (here)' : ''}`).join(' > ')}.` : '',
    weight,
    `Steps this week: ${fmt(c.steps.thisWeek)} of ${fmt(c.steps.weeklyTarget)} (${fmt(c.steps.perRemainingDay)} a day for the rest of the week).`,
    `Workouts in this range: ${c.workouts.done} done, ${c.workouts.missed} missed.`,
    !c.decision ? 'The engine has not decided anything yet.'
      : c.decision.applied ? `The engine's last decision (${c.decision.at}) changed the plan: ${c.decision.reason ?? 'the plan was adjusted.'}`
        : `The engine's last check (${c.decision.at}) changed nothing: ${c.decision.reason ?? 'it is waiting before judging.'}`,
    'Log a weight only with the number the user states (log_weight). The numbers come from the Stepzero engine: use propose_changes for any change.',
  ].filter(Boolean).join('\n');
}

export async function loadProgress(): Promise<ProgressCard> {
  const status = await api<PlanStatus>('/plan/status');
  const today = (await api<{ date: string }>('/plan/today')).date;
  if (!status.onboarded) {
    return { card: 'progress', onboarded: false, site: site(), today, from: today, to: today, showNumbers: status.showNumbers, world: null, strip: [], loggedToday: false, weight: null, steps: { thisWeek: 0, weeklyTarget: 0, perRemainingDay: 0 }, workouts: { done: 0, missed: 0 }, decision: null };
  }
  return progressCard(today, await api<Progress>('/plan/progress'));
}

export function registerProgress(server: McpServer) {
  registerAppTool(
    server,
    'show_progress',
    {
      title: 'Progress',
      description:
        "Shows the user's last 30 days as the Progress card: the 7-day weight average and its trend, the worlds of their journey, steps this week, workouts done and missed, and the engine's last decision with its reason. The user can log this morning's weight in it. Use it for \"show my progress\", \"how am I doing?\", \"am I on track?\". It only reads. For the day-by-day data, use get_progress.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    () => safe(async () => { const c = await loadProgress(); return show(c, progressText(c)); }),
  );
}
