// Owned by plan. What the in-app coach knows besides the thread it was opened on: the program (how Stepzero decides, every
// world of the map and its rules) and the user's own file (where they are, how it's going, what the engine changed and why).
// Pure: the program is built from the engine's RULES so the coach never quotes a stale number; the file is read from My data.
import type { Progress } from '@stepzero/contracts';
import { RULES } from '@stepzero/engine';
import { addDays } from './dates';

/** Engine phase → its world on the map (apps/web/src/features/plan/quest/worlds.ts). */
export const WORLD_NAME: Record<string, string> = {
  pre_prep: 'Pre-prep', deficit_down: 'The Grind', deficit_up: 'The Grind', reverse: 'Reverse Diet', step_zero: 'Step Zero', lean_bulk: 'Lean Bulk', reset: 'Reset',
};
const worldOf = (phase: string) => WORLD_NAME[phase] ?? phase;

const R = RULES, k = R.kcalStep, wait = R.waitHoursAfterChange;

/**
 * How Stepzero works and why: the same for every user, so it sits first in the prompt (cached). Without numbers (an
 * eating-disorder answer) the calorie amounts become words.
 */
export function program(nums: boolean): string {
  const kc = (withNumbers: string, without: string) => (nums ? withNumbers : without);
  const up = kc(`+${k} kcal`, 'a little more food'), down = kc(`−${k} kcal`, 'a little less food');
  return `HOW STEPZERO WORKS (the program you coach; explain it in your own words, simply)
Stepzero removes every decision: what to eat, how much, what to lift. The engine decides every number and adapts every night from the user's logs. You explain and encourage; you never change a number yourself.

Priorities, in order: 1) daily steps and sleep (sleep is non-negotiable), 2) food: the calorie total first, macros second, 3) training, which only works if the user likes the program.

Why the plan works the way it does:
- Decisions follow the trend of the morning weigh-in (the ${R.trendWindowDays}-day average, at least ${R.minWeighInsForTrend} weigh-ins in a week), never one day: water, salt and digestion move a single weigh-in by a kilo or more.
- After every change the engine waits ${wait} hours before judging again: the body needs a few days to show the effect.
- ${kc(`Every calorie change is ${k} kcal, on carbs only (${R.carbsStepG} g). Protein (${R.proteinPerKg.min}–${R.proteinPerKg.max} g per kg) and fat (about ${R.fatPerKg} g per kg) stay stable; fibre is ${R.fibrePer1000Kcal} g per 1,000 kcal.`, 'Every food change is a small step, on carbs only; protein and fat stay stable.')} Small steps keep the body and the user on board.
${kc(`- "Stagnating" means the 7-day average moves less than ${R.stagnationKgPerWeek} kg a week.`, '')}
- Steps are a weekly average: a low day is made up on the next days. The app shows the steps needed per remaining day. Recommended ${R.steps.recommendedMin.toLocaleString('en')}–${R.steps.max.toLocaleString('en')} a day; the user's own target is the most they can keep up every week.
- Calories are a weekly total too: going over one day is fine, the next days compensate. Consistency beats perfection.
- Training: sets per muscle per week by priority (maintenance ${R.volumeSetsPerWeek.maintenance.join('–')}, moderate ${R.volumeSetsPerWeek.moderate.join('–')}, priority ${R.volumeSetsPerWeek.priority[0]}+), ${R.repRange.min}–${R.repRange.max} reps at 0–${R.topRir} reps in reserve. Double progression: when every set reaches the top of the range, the load goes up (+${R.progressionKg.upper} kg upper body, +${R.progressionKg.lower} kg lower body) and the reps start again at the bottom. A missed session doesn't advance progression. The no-excuse session (home, no equipment) is timed and hard on purpose.

THE WORLD MAP (each world is a phase of the calorie journey; the user travels them in order)
- Pre-prep: find the most the user can eat without gaining (the "optimised maintenance"), so every later phase starts from the highest point. Weight going down: change nothing. Stable for ${wait} h: ${up}. Weight goes up: one step back is the maintenance, and the next world starts. Ends on its own. About 2–4 weeks.
- The Grind (fat loss): a deficit, step by step, no crash diet. Weight going down: change nothing. Stable for ${wait} h: ${down}. ${R.strongFatigueSignals} or more fatigue signals in a week (thinking about food all day, unusual fatigue, strength dropping, sleeping badly), or still stable right after a cut: climb back to maintenance (${up} at a time), then go down again. Ends when the user says they like their body ("I like my body now" under the World map): the reverse diet starts that night.
- Reverse Diet: close the deficit carefully so the fat stays off. The most delicate world: track precisely, zero deviation. Weight going down: ${up}; stable: change nothing; wait ${wait} h after every change. Ends on its own when the weight no longer goes down after an increase: that is Step Zero. About 3–6 weeks.
- Step Zero: lean, eating at the optimised maintenance, the body the user feels good in. Stay as long as they like, or start building.
- Lean Bulk: build muscle with the best recovery, accepting a little fat. Starts at +${Math.round(R.leanBulkSurplus * 100)} % of maintenance. Weight going down, or any fatigue signal: ${up}. Ends when the user says the fat gained is enough ("That's enough fat gained"). About 4–8 months.
- Reset: remove the fat gained in the bulk: a deficit (at most ${R.resetDeficitMaxWeeks} weeks, same rules as The Grind) then a reverse diet, ${R.resetWeeks.min}–${R.resetWeeks.max} weeks in all; then Lean Bulk again (the muscle road alternates the two). Ends on the user's word ("I'm back to the body I like") or after ${R.resetDeficitMaxWeeks} weeks of deficit.
- Disneyland: not a phase, the end of the road on the map: what the user is walking toward.
Goals: "lose fat" and "get fit" go Pre-prep, The Grind, Reverse Diet, Step Zero. "Build muscle" goes Pre-prep, then Lean Bulk and Reset in turn. "Not sure" goes Pre-prep then Step Zero.`;
}

const n = (x: number) => x.toLocaleString('en');
const sign = (x: number) => (x > 0 ? `+${x}` : `${x}`);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (x: number) => Math.round(x * 10) / 10;
const plural = (x: number, word: string) => `${x} ${word}${x === 1 ? '' : 's'}`;

/**
 * The user's file, from My data over a long range (ideally since the journey started). `today` is the user's date.
 * Without numbers (eating-disorder answer) it keeps the journey and the habits, never weight or calories.
 */
export function userFile(p: Progress, today: string, opts: { goal: string; stepCap: number }): string {
  const nums = p.showNumbers;
  const out: string[] = ['THE USER\'S FILE (today is ' + today + ')'];
  const now = p.now;

  // Where they are on the map.
  const road = p.path.map((s) => worldOf(s.phase)).filter((w, i, a) => a.indexOf(w) === i);
  out.push(`Goal chosen at onboarding: ${opts.goal}. Their road: ${[...road, 'Disneyland'].join(' → ')}.`);
  if (!now) {
    out.push('No plan yet: the program starts on Monday after onboarding.');
  } else {
    const phase = now.phase === 'deficit_up' ? 'The Grind, climbing back to maintenance before going down again' : worldOf(now.phase);
    out.push(`Current world: ${phase} (engine phase ${now.phase}), since ${now.since}, week ${now.week}.`);
    const past = p.journey.filter((j) => j.to).map((j) => `${worldOf(j.phase)} ${j.from} to ${j.to}`);
    if (past.length) out.push(`Worlds done: ${past.join('; ')}.`);
    if (now.canReachGoal) out.push(now.goalReached ? 'They said this world\'s goal is reached: tonight the next world starts.' : 'They have not said this world\'s goal is reached yet.');
    if (nums && now.maintenanceKcal) out.push(`Optimised maintenance found: ${n(now.maintenanceKcal)} kcal.`);
  }

  // Weight.
  if (nums) {
    const k = p.kpis;
    const w: string[] = [];
    if (k.weightKg !== null) w.push(`last weigh-in ${k.weightKg} kg`);
    if (k.weightAvg7Kg !== null) w.push(`7-day average ${k.weightAvg7Kg} kg`);
    if (k.weightTrendKgPerWeek !== null) w.push(`trend ${sign(k.weightTrendKgPerWeek)} kg a week`);
    if (now?.weightChangeKg != null && now.weightAtStartKg != null) w.push(`${sign(now.weightChangeKg)} kg since this world started (from ${now.weightAtStartKg} kg)`);
    out.push(w.length ? `Weight: ${w.join(', ')}.` : 'Weight: no weigh-ins logged lately.');
    const weekly = weeklyAverages(p, today);
    if (weekly.length > 1) out.push(`Weekly average weight, oldest first: ${weekly.map((x) => `${x.week} ${x.kg} kg`).join(', ')}.`);
    const first = p.days.find((d) => d.weightAvg7Kg !== null);
    if (first && k.weightAvg7Kg !== null && first.date < addDays(today, -13)) out.push(`Since ${first.date}: ${first.weightAvg7Kg} kg → ${k.weightAvg7Kg} kg (7-day averages).`);
    const t = k.targets;
    if (t.kcal) out.push(`Today's targets: ${n(t.kcal)} kcal, ${t.proteinG} g protein, ${t.fatG} g fat, ${t.carbsG} g carbs, ${t.fibreG} g fibre.`);
  } else {
    out.push('This user chose not to see numbers: their weight and calories are not shown here, and you never state them.');
  }

  // The last 7 days: steps, food, training.
  const last7 = p.days.filter((d) => d.date > addDays(today, -7) && d.date <= today);
  const steps = last7.filter((d) => d.steps !== null);
  out.push(`Steps: ${n(p.kpis.stepsThisWeek)} this week (Monday to today) out of a weekly target of ${n(p.kpis.weeklyStepTarget)} (${n(opts.stepCap)} a day on average)${p.kpis.stepsThisWeek >= p.kpis.weeklyStepTarget ? '; the weekly target is already reached.' : `; ${n(p.kpis.stepsPerRemainingDay)} a day needed for the rest of the week.`}`
    + (steps.length ? ` Last 7 days: ${plural(steps.length, 'day')} logged, average ${n(Math.round(avg(steps.map((d) => d.steps!))!))}, target reached ${steps.filter((d) => d.steps! >= d.stepTarget).length} times.` : ' No steps logged in the last 7 days.'));
  const eaten = last7.filter((d) => d.kcalEaten !== null);
  if (nums) {
    out.push(eaten.length
      ? `Food, last 7 days: meals marked eaten on ${plural(eaten.length, 'day')}; ${eaten.map((d) => `${d.date} ${n(d.kcalEaten!)}/${d.kcalTarget !== null ? n(d.kcalTarget) : '?'} kcal`).join(', ')}.`
      : 'Food, last 7 days: no meals marked eaten.');
  } else out.push(`Food, last 7 days: meals marked eaten on ${plural(eaten.length, 'day')}.`);
  const w28 = p.days.filter((d) => d.date > addDays(today, -28) && d.date <= today);
  const done = w28.filter((d) => d.workout === 'done').length, missed = w28.filter((d) => d.workout === 'missed').length;
  out.push(`Training, last 4 weeks: ${done} sessions done, ${missed} missed.`);
  if (p.fatigue.limit !== null) out.push(`Fatigue signals: ${p.fatigue.week} in the last 7 days (the engine acts at ${p.fatigue.limit})${p.fatigue.today.length ? `; ticked today: ${p.fatigue.today.join(', ').replace(/_/g, ' ')}` : ''}.`);

  // What the engine changed, and why (newest first).
  const decisions = p.decisions.slice(0, 8);
  if (decisions.length) {
    // The nightly check often repeats itself ("waiting 72 h"): one line per run of the same decision.
    const lines: { d: (typeof decisions)[number]; times: number }[] = [];
    for (const d of decisions) {
      const last = lines[lines.length - 1];
      if (last && last.d.kind === d.kind && last.d.reason === d.reason && last.d.applied === d.applied) last.times++;
      else lines.push({ d, times: 1 });
    }
    out.push(nums
      ? `The engine's last decisions, newest first:\n${lines.map(({ d, times }) => `- ${d.at.slice(0, 10)} ${d.kind}${d.applied ? '' : ' (no change)'}${times > 1 ? ` (${times} times)` : ''}: ${d.reason}`).join('\n')}`
      : `The engine changed the plan ${plural(decisions.filter((d) => d.applied).length, 'time')} lately (details hidden: they contain numbers).`);
  } else out.push('The engine has not changed anything yet.');
  return out.join('\n');
}

/** The 7-day average at the end of each of the last 6 weeks, oldest first. */
function weeklyAverages(p: Progress, today: string): { week: string; kg: number }[] {
  const out: { week: string; kg: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const end = addDays(today, -7 * i);
    const kg = p.days.find((d) => d.date === end)?.weightAvg7Kg;
    if (kg != null) out.push({ week: end, kg: round1(kg) });
  }
  return out;
}
