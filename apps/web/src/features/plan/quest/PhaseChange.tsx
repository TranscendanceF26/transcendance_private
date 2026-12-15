// Owned by plan. "World cleared": shown once, the first time My data opens after the engine moved the user to a new phase.
// The last phase seen is kept on this device only (localStorage, in try/catch for private mode). The first visit only records it.
import { useEffect, useState } from 'react';
import { useModal } from '../../../ui/useModal';
import { WORLDS, currentWorld, worldOf, type WorldId } from './worlds';

type Journey = readonly { phase: string; to: string | null }[];

const KEY = 'sz-phase-seen';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: the card just won't show */ } };

/** The change to celebrate, if any: the phase seen last time on this device differs from today's. */
export function phaseChange(seen: string | null, phase: string | null | undefined, journey: Journey = []): { from: WorldId; to: WorldId } | null {
  if (!seen || !phase || seen === phase) return null;
  // the world of the phase seen last: read with the journey up to it (the reverse diet after a reset is Disneyland)
  const closed = journey.filter((h) => h.to !== null), last = closed.length - 1;
  const from = closed[last]?.phase === seen ? currentWorld(seen, closed.slice(0, last)) : worldOf(seen), to = currentWorld(phase, journey);
  return from === to ? null : { from, to };
}

export function PhaseChange({ phase, journey, onShow }: { phase: string | null | undefined; journey?: Journey; onShow?: () => void }) {
  const [change, setChange] = useState<{ from: WorldId; to: WorldId } | null>(null);
  useEffect(() => {
    if (!phase) return;
    const c = phaseChange(read(), phase, journey);
    write(phase);
    if (c) { setChange(c); onShow?.(); }
  }, [phase, journey, onShow]); // a refetch with the same phase finds nothing new: seen === phase
  const m = useModal(!!change, () => setChange(null));
  return (
    <dialog ref={m.ref} {...m.props} className="g-demo on" aria-labelledby="phase-change-h">
      {change && (
        <div className="card">
          <span className="q-kicker">WORLD CLEARED</span>
          <h2 id="phase-change-h">{WORLDS[change.from].n}: world cleared</h2>
          <p>{WORLDS[change.to].n} is next. {WORLDS[change.to].tag}</p>
          <button type="button" className="q-btn q-primary" onClick={m.close}>Continue</button>
        </div>
      )}
    </dialog>
  );
}
