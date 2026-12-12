// Owned by crew. "Today": who in the group did what today. Tap a person to see only their posts.
import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { Avatar } from '../Avatar';
import { useBoard } from './board-hooks';
import { dayLine, formatSteps, mealsText, stepsPercent } from '../groups/groups-logic';

const SHOWN = 6;

export function TodayBoard({ groupId, selected, onSelect }: { groupId: string; selected: string | null; onSelect: (id: string | null) => void }) {
  const board = useBoard(groupId);
  const [all, setAll] = useState(false);
  const rows = board.data?.members ?? [];
  const shown = all ? rows : rows.slice(0, SHOWN);

  return (
    <section className="border border-line bg-surface p-5" aria-labelledby="tb-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="tb-title" className="display text-xl">Today</h2>
        {board.data && <span className="text-sm text-ink/60">{rows.length} members</span>}
      </div>
      <p className="mt-1 text-sm text-ink/60">Tap someone to see only their posts. Nobody sees your weight or calories.</p>

      {board.isPending && <p className="mt-3 text-ink/60">Loading…</p>}
      {board.isError && <div className="mt-3"><p role="alert" className="text-red-400">Could not load the board.</p><Button className="mt-2" onClick={() => void board.refetch()}>Try again</Button></div>}

      <ul className="mt-3 divide-y divide-line">
        {shown.map((m) => (
          <li key={m.id}>
            <button type="button" aria-pressed={selected === m.id} onClick={() => onSelect(selected === m.id ? null : m.id)}
              className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 py-3 text-left ${selected === m.id ? 'bg-ink/10' : ''}`}>
              <Avatar name={m.displayName} url={m.avatarUrl} size={36} />
              <span className="min-w-0">
                <b className="block truncate">{m.displayName}{m.you && <span className="ml-1 font-normal text-ink/60">(you)</span>}</b>
                <span className="block truncate text-xs text-ink/60">{dayLine(m)}</span>
              </span>
              <span className="w-16 text-right text-xs text-ink/60">
                {m.day?.steps != null ? <><b className="block text-sm text-ink">{formatSteps(m.day.steps)}</b>steps</> : <span aria-label="No steps shown">–</span>}
                <span aria-hidden className="mt-1 block h-1 w-full bg-ink/15"><i className="block h-1 bg-ink" style={{ width: `${stepsPercent(m.day?.steps ?? null, m.day?.stepsTarget ?? null)}%` }} /></span>
              </span>
              <span className="w-12 text-right text-xs text-ink/60"><b className="block text-sm text-ink">{mealsText(m.day)}</b>meals</span>
            </button>
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && <Button className="mt-3 min-h-10 px-3 text-xs" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `Show all ${rows.length}`}</Button>}
    </section>
  );
}
