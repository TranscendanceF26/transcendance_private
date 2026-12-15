// Owned by plan. What the two check-ins say on My data: the fatigue self-check (Today's quests) and "I reached my goal"
// (under the World map). Pure: the rules themselves live in the engine (packages/engine/src/phases.ts).
import type { Progress } from '@stepzero/contracts';
import { GOAL_BUTTON } from '../data/format';
import { WORLDS, worldOf } from './worlds';

/** The line under the fatigue buttons, or null when this phase doesn't use the self-check (limit null). */
export function fatigueLine(p: Progress): { text: string; warn: boolean } | null {
  const { week, limit } = p.fatigue;
  if (limit === null) return null;
  const count = `${week} signal${week === 1 ? '' : 's'} in the last 7 days.`;
  const bulk = p.now?.phase === 'lean_bulk';
  if (week >= limit) return { warn: true, text: `${count} ${bulk ? 'At the next check you eat a little more.' : 'At the next check you climb back to maintenance before going again.'}` };
  return { warn: false, text: `${count} ${bulk ? 'Any signal means you eat a little more.' : `${limit} or more: you climb back to maintenance before going again.`}` };
}

const INTRO: Record<string, string> = {
  deficit_down: "Only you can say when it's enough. When you like your body, tap here: tonight the reverse diet starts, to keep the fat off.",
  deficit_up: "Only you can say when it's enough. When you like your body, tap here: tonight the reverse diet starts, to keep the fat off.",
  lean_bulk: "Only you can say when it's enough. When you've gained as much fat as you accept, tap here: tonight the reset starts.",
  reset: "When you're back to the body you like, tap here: tonight the reverse diet starts.",
  step_zero: "Stay here as long as you like. When you want to build muscle, tap here: tonight the lean bulk starts, then you alternate bulks and resets.",
};

/** The "Clear this world?" strip, or null in worlds that end on their own (Pre-prep, Reverse diet). */
export function goalStrip(p: Progress): { title: string; intro: string; ask: string; done: string; reached: boolean } | null {
  const now = p.now;
  if (!now?.canReachGoal) return null;
  const b = GOAL_BUTTON[now.phase], intro = INTRO[now.phase];
  if (!b || !intro) return null;
  return { title: `Clear ${WORLDS[worldOf(now.phase)].n}?`, intro, ask: b.ask, done: b.done, reached: now.goalReached };
}
