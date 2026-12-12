// Owned by crew. The points leaderboard of the campfire (Fable's reference): this week, month or season. Sample data
// until the crew API serves the real points (crew-points.ts); the rules are the plan's (10 a quest, +25, +50).
import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { samplePoints, type PointsRange } from './crew-points';

const RANGES: { key: PointsRange; label: string }[] = [{ key: 'week', label: 'This week' }, { key: 'month', label: 'Month' }, { key: 'season', label: 'Season' }];

export function PointsBoard() {
  const [range, setRange] = useState<PointsRange>('week');
  const rows = samplePoints(range);
  const top = Math.max(1, ...rows.map((r) => r.points));
  const me = rows.find((r) => r.you);
  return (
    <section className="q-board" aria-labelledby="fr-points">
      <span className="q-kicker">Leaderboard · sample</span>
      <h2 id="fr-points">Points</h2>
      <div role="group" aria-label="Period" className="flex flex-wrap gap-1">
        {RANGES.map((r) => <Button key={r.key} className="min-h-10 px-3 text-xs" primary={range === r.key} aria-pressed={range === r.key} onClick={() => setRange(r.key)}>{r.label}</Button>)}
      </div>
      <p className="mt-3 text-sm">Points this week. 10 per quest, +25 for a perfect day, +50 for a full week.</p>
      <ol className="mt-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <span aria-label={`Rank ${r.rank}`} className={`grid size-8 shrink-0 place-items-center border text-xs ${r.rank === 1 ? 'border-[#ffbd7f] bg-[#633624]' : 'border-line'}`}>{r.rank === 1 ? '★' : r.rank}</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate">{r.name}</b>
              <small className="text-xs opacity-70">{r.perfectDays} perfect {r.perfectDays === 1 ? 'day' : 'days'}</small>
            </span>
            <span className="w-24 text-right text-sm">
              {r.points} pts
              <i aria-hidden className="mt-1 block h-1 bg-[#ffc487]" style={{ width: `${Math.round((r.points / top) * 100)}%`, marginLeft: 'auto' }} />
            </span>
          </li>
        ))}
      </ol>
      {me && <p className="mt-3 border-l-[3px] border-l-[#f3a967] bg-[#34242b] px-3 py-2 text-sm"><b>{me.points} pts</b> · rank {me.rank} of {rows.length}</p>}
      <p className="mt-2 text-xs">Same rank for ties. Sample group: your crew&apos;s real points arrive with the leaderboard.</p>
    </section>
  );
}
