// Owned by crew. DEV ONLY (DEV_ACTIVITY=true): fake events from the prototype's FEED, to build the screens before plan emits real ones.
import { randomUUID } from 'node:crypto';

export function sampleEvents(userId: string, now = Date.now()) {
  const ev = (minAgo: number, kind: string, label: string, isMiss = false) => ({ id: `dev-${randomUUID()}`, userId, at: new Date(now - minAgo * 60_000).toISOString(), kind, label, isMiss });
  return [
    ev(12, 'workout_done', 'finished Upper 2'),
    ev(120, 'steps_target_hit', 'hit the step target 5 days in a row'),
    ev(300, 'meals_off_target', 'followed 0 of 3 meals yesterday', true),
    ev(1440, 'phase_changed', 'moved to Reverse diet'),
  ];
}
