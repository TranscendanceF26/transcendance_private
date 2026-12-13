// Owned by plan. The fatigue self-check (last row of Today's quests) and the "Clear this world?" strip (under the World map).
import { useState } from 'react';
import type { FatigueSignal, Progress } from '@stepzero/contracts';
import { errorText } from '../api';
import { useFatigue, usePhaseGoal } from '../data/api';
import { FATIGUE } from '../data/format';
import { fatigueLine, goalStrip } from './checkin';

export function FatigueCheck({ p, today }: { p: Progress; today: string }) {
  const line = fatigueLine(p);
  const m = useFatigue();
  const [on, setOn] = useState<FatigueSignal[]>(p.fatigue.today);
  if (!line) return null;
  const flip = (s: FatigueSignal) => {
    const next = on.includes(s) ? on.filter((x) => x !== s) : [...on, s];
    setOn(next);
    m.mutate({ date: today, signals: next }, { onError: () => setOn(on) });
  };
  return (
    <div className="q-quest q-check" data-quest="fatigue">
      <div><h3 id="fatigue-h">How do you feel?</h3><p>Tick what fits today. Tap again to remove it.</p></div>
      <div className="q-chips" role="group" aria-labelledby="fatigue-h">
        {FATIGUE.map((f) => (
          <button key={f.id} type="button" className="q-btn" aria-pressed={on.includes(f.id)} onClick={() => flip(f.id)}>{f.label}</button>
        ))}
      </div>
      <p className={line.warn ? 'q-warn' : undefined} aria-live="polite">{line.text}</p>
      {m.isError && <p className="q-error" role="alert">{errorText(m.error)}</p>}
    </div>
  );
}

export function GoalStrip({ p }: { p: Progress }) {
  const g = goalStrip(p);
  const m = usePhaseGoal();
  if (!g) return null;
  return (
    <div className="q-goal">
      <div>
        <h3>{g.title}</h3>
        {g.reached
          ? <p role="status">{g.done} <button type="button" className="q-undo" onClick={() => m.mutate(false)} disabled={m.isPending}>Undo</button></p>
          : <p>{g.intro}</p>}
      </div>
      {!g.reached && <button type="button" className="q-btn q-primary" onClick={() => m.mutate(true)} disabled={m.isPending}>{g.ask}</button>}
      {m.isError && <p className="q-error" role="alert">{errorText(m.error)}</p>}
    </div>
  );
}
