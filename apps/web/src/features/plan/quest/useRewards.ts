// Owned by plan. The rewards of Today's quests: a row that turns Done pops, a weight or steps log says so in a toast with
// the day's count, and the first time all quests are done the athlete cheers and the scene lights up (once a day).
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useToast } from '../../../ui/Toast';
import { doneCount, type Quest } from './quests';
import { markCelebrated, popState, sparkle, wasCelebrated } from './rewards';
import type { WorldHeroHandle } from './WorldHero';

const LABEL = { weight: 'Weight', steps: 'Steps' } as const;

export function useRewards(hero: RefObject<WorldHeroHandle | null>, quests: Quest[] | null, today: string) {
  const toast = useToast();
  const prev = useRef<Set<string> | null>(null), logged = useRef<'weight' | 'steps' | null>(null);

  useEffect(() => {
    if (!quests) return;
    const now = new Set(quests.filter((q) => q.done).map((q) => q.kind));
    const { done, of } = doneCount(quests);
    const complete = of > 0 && done === of;
    // Rows that just turned Done (not on the first load): pop them.
    if (prev.current) for (const k of now) if (!prev.current.has(k)) popState(document.querySelector(`#daily-rows [data-quest="${k}"]`));
    const kind = logged.current;
    logged.current = null;
    if (complete && !wasCelebrated(today)) {
      markCelebrated(today);
      hero.current?.cheer();
      hero.current?.light(true);
      setTimeout(() => hero.current?.light(false), 2600);
      toast(`Day complete · ${done} / ${of}`);
    } else if (kind && now.has(kind) && !prev.current?.has(kind)) {
      toast(`${LABEL[kind]} logged · ${done} / ${of} quests`);
    }
    prev.current = now;
  }, [quests, today, hero, toast]);

  /** For QuestLog: a new log waits for the refreshed quests (the toast then has the right count); an update says so now. */
  return useCallback((kind: 'weight' | 'steps') => {
    if (prev.current?.has(kind)) toast(`${LABEL[kind]} updated`);
    else logged.current = kind;
  }, [toast]);
}

/** A done moment on another page (cooked, workout logged): sparks from the button and a toast. */
export function useCheer() {
  const toast = useToast();
  return useCallback((el: Element | null, text: string) => { sparkle(el, 12); toast(text); }, [toast]);
}
