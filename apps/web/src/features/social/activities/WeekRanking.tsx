// Owned by crew. "Week ranking": workouts done, step target reached and meals followed this week, as a percentage.
import { Avatar } from '../Avatar';
import { useBoard } from './board-hooks';

export function WeekRanking({ groupId }: { groupId: string }) {
  const board = useBoard(groupId);
  const ranking = board.data?.ranking ?? [];
  const someHidden = !!board.data?.members.some((m) => !m.you && !m.shares);

  return (
    <section className="border border-line bg-surface p-5" aria-labelledby="wr-title">
      <h2 id="wr-title" className="display text-xl">Week ranking</h2>
      <p className="mt-1 text-sm text-ink/60">Workouts done, step target reached and meals followed this week.</p>
      {board.isPending && <p className="mt-3 text-ink/60">Loading…</p>}
      {board.isError && <p role="alert" className="mt-3 text-red-400">Could not load the ranking.</p>}
      {board.data && ranking.length === 0 && <p className="mt-3 text-ink/60">The ranking starts once your week does.</p>}
      <ol className="mt-3 space-y-2">
        {ranking.map((r, k) => (
          <li key={r.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_5rem_3rem] items-center gap-2">
            <span className="display text-lg">{k + 1}</span>
            <span className="flex min-w-0 items-center gap-2"><Avatar name={r.displayName} url={r.avatarUrl} size={28} /><span className="truncate">{r.displayName}{r.you && <span className="ml-1 text-ink/60">(you)</span>}</span></span>
            <span aria-hidden className="h-1.5 bg-ink/15"><i className="block h-1.5 bg-ink" style={{ width: `${r.score}%` }} /></span>
            <span className="text-right text-sm">{r.score}%</span>
          </li>
        ))}
      </ol>
      {someHidden && <p className="mt-3 text-xs text-ink/60">People who don&apos;t share their missed targets aren&apos;t ranked.</p>}
    </section>
  );
}
