// Owned by plan. Pure helpers for Ask the coach (tested in format.test.ts).
import type { CoachEvent, CoachThread, MealsWeek, TrainingWeek } from '@stepzero/contracts';

/**
 * Splits what has arrived of a Server-Sent Events stream into events. A message ends at a blank line; the last piece may be
 * half a message, so it is handed back as `rest` to be completed by the next chunk. Anything that isn't one of ours is skipped.
 */
export function parseSse(buffer: string): { events: CoachEvent[]; rest: string } {
  const parts = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = parts.pop() ?? '';
  const events: CoachEvent[] = [];
  for (const part of parts) {
    const data = part.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    if (!data) continue;
    try {
      const e = JSON.parse(data) as CoachEvent;
      if (e && typeof e === 'object' && typeof e.type === 'string') events.push(e);
    } catch { /* a comment or a broken line: nothing to show */ }
  }
  return { events, rest };
}

export const SUGGESTIONS: Record<CoachThread, string[]> = {
  workout: ['My knee hurts on this one', 'My gym has no machine for this', 'Is this too much volume?', 'I only have 30 minutes'],
  meal: ['I hate one of these ingredients', 'This is too much food', 'Can I make it quicker?', "I'm allergic to something here"],
};

/** The refId of a meal thread, and of a workout thread. */
export const mealRef = (date: string, slot: string) => `${date}:${slot}`;
export const workoutRef = (date: string, type: string) => `${date}:${type}`;

/** What to tell the user when a refused change comes back (the engine's reason, as a sentence). */
export const refusal = (reason: string) => (/[.!?]$/.test(reason) ? reason : `${reason}.`);

/** One thing the coach can talk about: today's workout or one of today's meals. */
export interface Subject { thread: CoachThread; refId: string; title: string; sub: string }

const SLOT: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

/** Today's subjects, the workout first (none on a rest day), then the meals in the day's order. */
export function subjectsOf(training: TrainingWeek['days'][number] | undefined, meals: MealsWeek['days'][number] | undefined): Subject[] {
  const out: Subject[] = [];
  if (training && !training.rest && training.type)
    out.push({ thread: 'workout', refId: workoutRef(training.date, training.type), title: training.name, sub: `Today's workout · ${training.type === 'gym' ? 'gym' : 'no equipment'}` });
  for (const m of meals?.meals ?? [])
    out.push({ thread: 'meal', refId: mealRef(meals!.date, m.slot), title: `${SLOT[m.slot] ?? m.slot}: ${m.name}`, sub: `${m.minutes} min · ${m.eaten ? 'cooked' : 'not cooked'}` });
  return out;
}
