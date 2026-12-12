// Owned by plan. The journey of My data (docs/prototype/index.html, rData): the phases as tiles, the open one with its progress,
// the fatigue self-check and "goal reached". Moved out of DataPage.tsx; behaviour unchanged.
import { useState } from 'react';
import type { FatigueSignal, Progress } from '@stepzero/contracts';
import { Button } from '../../../ui/controls';
import { errorText } from '../api';
import { useFatigue, usePhaseGoal } from './api';
import { daysBetween, FATIGUE, GOAL_BUTTON, journeyTiles, phaseInfo, shortDate, signed, span, type Tile } from './format';

export function Journey({ p, today }: { p: Progress; today: string }) {
  const tiles = journeyTiles(p.path, p.journey);
  const current = tiles.find((t) => t.state === 'now');
  const [sel, setSel] = useState<string | null>(null);
  const tile = tiles.find((t) => t.key === sel) ?? current ?? tiles[0];
  if (!tile) return null;
  return (
    <section className="q-board mt-4" aria-labelledby="journey-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="journey-h" className="display text-xl">Your journey</h3>
        <span className="text-sm text-muted">Tap a phase to see how it works</span>
      </div>
      <ol className="mt-5 grid gap-1 sm:auto-cols-fr sm:grid-flow-col">
        {tiles.map((t, i) => (
          <li key={t.key} className="relative">
            {i > 0 && <span aria-hidden className={`absolute left-0 right-1/2 top-[15px] hidden h-1 sm:block ${t.state === 'next' ? 'bg-surface-3' : 'bg-ink'}`} />}
            {i < tiles.length - 1 && <span aria-hidden className={`absolute left-1/2 right-0 top-[15px] hidden h-1 sm:block ${t.state === 'past' ? 'bg-ink' : 'bg-surface-3'}`} />}
            <button type="button" onClick={() => setSel(t.key)} aria-pressed={t.key === tile.key} aria-current={t.state === 'now' ? 'step' : undefined}
              className={`relative flex w-full items-center gap-3 px-2 py-2.5 text-left sm:flex-col sm:gap-1 sm:pt-10 sm:text-center ${t.key === tile.key ? 'bg-surface-2' : ''}`}>
              <i aria-hidden className={`size-6 shrink-0 rounded-full border-4 sm:absolute sm:left-[calc(50%-12px)] sm:top-[5px] ${t.state === 'past' ? 'border-ink bg-ink' : t.state === 'now' ? 'border-ink bg-ground shadow-[0_0_0_6px_rgb(243_243_241/0.2)]' : 'border-surface-3 bg-ground'}`} />
              <span>
                <b className="display block text-sm">{t.title}</b>
                <span className={`block text-[13px] ${t.state === 'now' ? 'font-semibold text-ink' : 'text-muted'}`}>{tileSub(t, today)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <PhasePanel p={p} tile={tile} index={tiles.indexOf(tile)} count={tiles.length} today={today} />
    </section>
  );
}

const tileSub = (t: Tile, today: string) => (t.state === 'now' ? 'You are here' : t.state === 'past' ? `Done · ${span(daysBetween(t.from!, t.to ?? today))}` : t.sub);

function PhasePanel({ p, tile, index, count, today }: { p: Progress; tile: Tile; index: number; count: number; today: string }) {
  const now = tile.state === 'now' ? p.now : null;
  const info = phaseInfo(now ? now.phase : tile.phase);
  return (
    <div className="mt-2 grid gap-6 bg-surface-2 p-5 md:grid-cols-2">
      <div>
        {now ? (
          <>
            <span className="label">You are here · started {daysBetween(now.since, today) ? `${span(daysBetween(now.since, today))} ago` : 'today'}</span>
            <h4 className="display mt-2 text-2xl">{info.name}, week {now.week}</h4>
            {now.weightChangeKg !== null && <p className="mt-2 text-sm text-muted">{signed(now.weightChangeKg, ' kg')} on your 7-day average since it started ({now.weightAtStartKg} kg).</p>}
            <p className="mt-3">{info.goal}</p>
            <p className="mt-3 text-sm"><b>The engine checks your 7-day trend every night</b>, then waits 72 h after each change. Its decisions are below.</p>
            {p.fatigue.limit !== null && <SelfCheck p={p} today={today} />}
            {now.canReachGoal && <GoalReached phase={now.phase} reached={now.goalReached} />}
          </>
        ) : (
          <>
            <span className="label">Phase {index + 1} of {count}{info.duration && ` · ${info.duration}`}{tile.state === 'past' && ' · done'}</span>
            <h4 className="display mt-2 text-2xl">{tile.title}</h4>
            <p className="mt-3">{info.goal}</p>
            {tile.state === 'past' && <p className="mt-2 text-sm text-muted">{shortDate(tile.from!)} to {shortDate(tile.to!)} ({span(daysBetween(tile.from!, tile.to!))}).</p>}
          </>
        )}
      </div>
      <div>
        <span className="label">The rules</span>
        <table className="mt-1.5 w-full text-sm">
          <tbody>
            {info.rules.map(([when, then]) => (
              <tr key={when} className="border-b border-line last:border-0">
                <td className="w-1/2 py-2.5 pr-2 text-muted">{when}</td>
                <td className="py-2.5 font-semibold">{then}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3.5 grid gap-1 bg-surface-3 px-4 py-3 text-sm sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-3"><b className="uppercase">Ends when</b><span>{info.exit}</span></div>
      </div>
    </div>
  );
}

function SelfCheck({ p, today }: { p: Progress; today: string }) {
  const m = useFatigue();
  const [on, setOn] = useState<FatigueSignal[]>(p.fatigue.today);
  const flip = (s: FatigueSignal) => {
    const next = on.includes(s) ? on.filter((x) => x !== s) : [...on, s];
    setOn(next);
    m.mutate({ date: today, signals: next }, { onError: () => setOn(on) });
  };
  return (
    <div className="mt-4">
      <span className="label">How do you feel today?</span>
      <div role="group" aria-label="Fatigue signals today" className="mt-2 flex flex-wrap gap-2">
        {FATIGUE.map((f) => (
          <button key={f.id} type="button" aria-pressed={on.includes(f.id)} onClick={() => flip(f.id)}
            className={`min-h-10 border px-3 text-sm ${on.includes(f.id) ? 'border-ink bg-ink text-ground' : 'border-ink/30'}`}>{f.label}</button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">
        {p.fatigue.week} signal{p.fatigue.week === 1 ? '' : 's'} in the last 7 days.{' '}
        {p.now?.phase === 'lean_bulk' ? 'Any signal means you eat a little more.' : `${p.fatigue.limit} or more: you climb back to maintenance before going again.`}
      </p>
      {m.isError && <p role="alert" className="mt-1 text-sm text-warn">{errorText(m.error)}</p>}
    </div>
  );
}

function GoalReached({ phase, reached }: { phase: string; reached: boolean }) {
  const m = usePhaseGoal(), b = GOAL_BUTTON[phase];
  if (!b) return null;
  return (
    <div className="mt-4 border-l-[3px] border-ink pl-3.5">
      {reached ? (
        <p className="text-sm">{b.done} <button type="button" className="underline" onClick={() => m.mutate(false)} disabled={m.isPending}>Undo</button></p>
      ) : (
        <Button onClick={() => m.mutate(true)} disabled={m.isPending}>{b.ask}</Button>
      )}
      {m.isError && <p role="alert" className="mt-1 text-sm text-warn">{errorText(m.error)}</p>}
    </div>
  );
}
