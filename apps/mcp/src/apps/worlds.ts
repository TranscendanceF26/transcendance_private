// Owned by claude (Goal 4). Which world a phase is, for the cards' glyph and phase strip. The same table as the website's
// (apps/web/src/features/plan/quest/worlds.ts, plan): a card names the world, it never decides or changes the phase.
import type { Progress } from '@stepzero/contracts';
import type { PhaseMark, WorldId } from './types.js';

export const WORLD_NAME: Record<WorldId, string> = {
  preprep: 'Pre-prep', grind: 'The Grind', reverse: 'Reverse Diet', stepzero: 'Step Zero', leanbulk: 'Lean Bulk', reset: 'Reset', disney: 'Disneyland',
};
const PHASE_WORLD: Record<string, WorldId> = {
  pre_prep: 'preprep', deficit_down: 'grind', deficit_up: 'grind', reverse: 'reverse', step_zero: 'stepzero', lean_bulk: 'leanbulk', reset: 'reset',
};
export const worldOf = (phase: string | null | undefined): WorldId => (phase && PHASE_WORLD[phase]) || 'preprep';

/** Like worldOf, except the reverse diet that closes a reset: that one is Disneyland (the website's rule). */
export function currentWorld(phase: string | null | undefined, journey: readonly { phase: string; to: string | null }[] = []): WorldId {
  if (phase === 'reverse') {
    const lived = journey.filter((h) => h.to !== null);
    if (lived[lived.length - 1]?.phase === 'reset') return 'disney';
  }
  return worldOf(phase);
}

/** The worlds planned for this user, in the product's order, with where they are. Informative: nothing here unlocks a world. */
export function phaseStrip(p: Pick<Progress, 'path' | 'journey' | 'now'>): PhaseMark[] {
  if (!p.now) return [];
  const here = currentWorld(p.now.phase, p.journey);
  const order: WorldId[] = [];
  for (const w of [...p.path.map((x) => worldOf(x.phase)), 'disney' as const]) if (!order.includes(w)) order.push(w);
  if (!order.includes(here)) order.unshift(here);
  const at = order.indexOf(here);
  return order.map((world, i) => ({ world, name: WORLD_NAME[world], state: i < at ? 'past' : i === at ? 'current' : 'upcoming' }));
}
