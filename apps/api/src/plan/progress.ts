// Owned by plan. My data: the KPIs, the calorie journey, the daily series behind the charts (weight with its 7-day
// average, calories target vs eaten, steps vs target, workouts) and the engine's decision log, for a date range.
import { BadRequestException } from '@nestjs/common';
import type { FatigueSignal, Progress } from '@stepzero/contracts';
import { plannedJourney, RULES, stepsPerRemainingDay, weightTrend, type Goal } from '@stepzero/engine';
import type { PrismaService } from '../platform/prisma.service';
import { addDays, iso, mondayOf, toDate, today, weekday } from './dates';
import { dayKcal } from './meal-kcal';

const MAX_DAYS = 366;
const round1 = (x: number) => Math.round(x * 10) / 10;

/** Default range: the last 30 days. */
export function progressRange(from?: string, to?: string): { from: string; to: string } {
  const t = to ?? today(), f = from ?? addDays(t, -29);
  const days = (toDate(t).getTime() - toDate(f).getTime()) / 86_400_000;
  if (days < 0) throw new BadRequestException('"from" must be before "to".');
  if (days >= MAX_DAYS) throw new BadRequestException(`At most ${MAX_DAYS} days at a time.`);
  return { from: f, to: t };
}

export async function buildProgress(db: PrismaService, userId: string, from: string, to: string): Promise<Progress> {
  const now = today(), monday = mondayOf(now);
  const [p, logs, targets, phases, workouts, meals, decisions, recent] = await Promise.all([
    db.profile.findUniqueOrThrow({ where: { userId } }),
    db.dailyLog.findMany({ where: { userId, date: { gte: toDate(addDays(from, -6)), lte: toDate(to) } }, orderBy: { date: 'asc' } }),
    db.nutritionTarget.findMany({ where: { userId }, orderBy: { validFrom: 'asc' } }),
    db.phase.findMany({ where: { userId }, orderBy: { startedAt: 'asc' } }),
    db.workout.findMany({ where: { userId, date: { gte: toDate(from), lte: toDate(to) } } }),
    db.meal.findMany({ where: { userId, date: { gte: toDate(from), lte: toDate(to) }, eaten: { not: null } }, select: { date: true, eaten: true, kcal: true, kcalInstead: true } }),
    db.engineDecision.findMany({ where: { userId, at: { gte: toDate(from), lt: toDate(addDays(to, 1)) } }, orderBy: { at: 'desc' }, take: 200 }),
    // KPIs are about now, whatever the range: this week's steps and the last 7 days of weigh-ins.
    db.dailyLog.findMany({ where: { userId, date: { gte: toDate(addDays(now, -6) < monday ? addDays(now, -6) : monday), lte: toDate(now) } } }),
  ]);
  const byDate = new Map(logs.map((l) => [iso(l.date), l]));
  const weights = logs.filter((l) => l.weightKg !== null).map((l) => ({ date: iso(l.date), kg: Number(l.weightKg) }));
  const avg7 = (d: string) => {
    const w = weights.filter((x) => x.date <= d && x.date >= addDays(d, -6));
    return w.length ? round1(w.reduce((s, x) => s + x.kg, 0) / w.length) : null;
  };
  // The target that applied at the end of a day: the latest validFrom before the next day.
  const targetOn = (d: string) => [...targets].reverse().find((t) => t.validFrom < toDate(addDays(d, 1))) ?? null;

  const days: Progress['days'] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const l = byDate.get(d), eaten = meals.filter((m) => iso(m.date) === d);
    const w = workouts.find((x) => iso(x.date) === d);
    days.push({
      date: d, weightKg: l?.weightKg ? Number(l.weightKg) : null, weightAvg7Kg: avg7(d), steps: l?.steps ?? null, stepTarget: p.stepCap,
      kcalTarget: targetOn(d)?.kcal ?? null, kcalEaten: eaten.length ? dayKcal(eaten) : null, // cooked meals, plus what was eaten instead of the skipped ones
      workout: w ? w.status : null,
    });
  }

  const current = targets[targets.length - 1];
  const stepsToday = recent.find((l) => iso(l.date) === now)?.steps ?? 0;
  const stepsBefore = recent.filter((l) => iso(l.date) >= monday && iso(l.date) < now).reduce((s, l) => s + (l.steps ?? 0), 0);
  const lastWeek = recent.filter((l) => l.weightKg !== null).map((l) => ({ date: iso(l.date), kg: Number(l.weightKg) })).sort((a, b) => a.date.localeCompare(b.date));
  const latest = lastWeek[lastWeek.length - 1];
  const trend = weightTrend(lastWeek, now);
  const weightAvg7Kg = lastWeek.length ? round1(lastWeek.reduce((a, x) => a + x.kg, 0) / lastWeek.length) : null;

  // The open phase: its week, and the 7-day average when it started (the weigh-ins of the week before it).
  const open = [...phases].reverse().find((x) => !x.endedAt) ?? null;
  let nowPhase: Progress['now'] = null;
  if (open) {
    const since = iso(open.startedAt);
    const before = await db.dailyLog.findMany({ where: { userId, date: { gte: toDate(addDays(since, -6)), lte: toDate(since) }, weightKg: { not: null } }, select: { weightKg: true } });
    const atStart = before.length ? round1(before.reduce((a, x) => a + Number(x.weightKg), 0) / before.length) : null;
    // Step Zero ends on the user's word too: they start the cycle of lean bulks and resets (not after an eating-disorder answer).
    const canReachGoal = ['deficit_down', 'deficit_up', 'reset', 'lean_bulk'].includes(open.phase) || (open.phase === 'step_zero' && !p.noNumbers);
    nowPhase = {
      phase: open.phase, since, week: Math.floor((toDate(now).getTime() - toDate(since).getTime()) / (7 * 86_400_000)) + 1,
      maintenanceKcal: open.maintenanceKcal, weightAtStartKg: atStart,
      weightChangeKg: atStart !== null && weightAvg7Kg !== null ? round1(weightAvg7Kg - atStart) : null,
      goalReached: open.phase === 'lean_bulk' ? open.fatToleranceReached : open.compositionReached, canReachGoal,
    };
  }
  // The self-check counts distinct signals over the last 7 days, as the nightly decision does.
  const week7 = recent.filter((l) => iso(l.date) >= addDays(now, -6));
  const limit = open?.phase === 'deficit_down' ? RULES.strongFatigueSignals : open?.phase === 'lean_bulk' ? RULES.bulkFatigueSignals : null;
  return {
    from, to, showNumbers: !p.noNumbers,
    kpis: {
      stepsToday, stepsPerRemainingDay: stepsPerRemainingDay(p.stepCap, stepsBefore, 7 - weekday(now)), weeklyStepTarget: p.stepCap * 7, stepsThisWeek: stepsBefore + stepsToday,
      weightKg: latest?.kg ?? null, weightAvg7Kg, weightTrendKgPerWeek: trend ? round1(trend.slopeKgPerWeek) : null,
      targets: current ? { kcal: current.kcal, proteinG: current.proteinG, fatG: current.fatG, carbsG: current.carbsG, fibreG: current.fibreG } : { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fibreG: 0 },
    },
    journey: phases.map((x) => ({ phase: x.phase, from: iso(x.startedAt), to: x.endedAt ? iso(x.endedAt) : null })),
    days,
    decisions: decisions.map((x) => ({ at: x.at.toISOString(), kind: x.kind, applied: x.applied, reason: x.reason })),
    now: nowPhase,
    path: plannedJourney(p.goal as Goal, p.noNumbers),
    fatigue: {
      today: (week7.find((l) => iso(l.date) === now)?.fatigue ?? []) as FatigueSignal[],
      week: new Set(week7.flatMap((l) => l.fatigue)).size, limit,
    },
  };
}

/** The daily series as CSV, for the export button. */
export function progressCsv(p: Progress): string {
  const head = 'date,weight_kg,weight_avg7_kg,steps,step_target,kcal_target,kcal_eaten,workout';
  const cell = (x: unknown) => (x === null || x === undefined ? '' : String(x));
  return [head, ...p.days.map((d) => [d.date, d.weightKg, d.weightAvg7Kg, d.steps, d.stepTarget, d.kcalTarget, d.kcalEaten, d.workout].map(cell).join(','))].join('\n') + '\n';
}
