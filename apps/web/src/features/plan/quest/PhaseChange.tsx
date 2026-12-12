// Owned by plan. "World cleared": shown once, the first time My data opens after the engine moved the user to a new phase.
// The last phase seen is kept on this device only (localStorage, in try/catch for private mode). The first visit only records it.
import { useEffect, useState } from 'react';
import { useModal } from '../../../ui/useModal';
import { WORLDS, worldOf, type WorldId } from './worlds';

const KEY = 'sz-phase-seen';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: the card just won't show */ } };

/** The change to celebrate, if any: the phase seen last time on this device differs from today's. */
export function phaseChange(seen: string | null, phase: string | null | undefined): { from: WorldId; to: WorldId } | null {
  if (!seen || !phase || seen === phase) return null;
  const from = worldOf(seen), to = worldOf(phase);
  return from === to ? null : { from, to };
}

export function PhaseChange({ phase, onShow }: { phase: string | null | undefined; onShow?: () => void }) {
  const [change, setChange] = useState<{ from: WorldId; to: WorldId } | null>(null);
  useEffect(() => {
    if (!phase) return;
    const c = phaseChange(read(), phase);
    write(phase);
    if (c) { setChange(c); onShow?.(); }
  }, [phase, onShow]);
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
