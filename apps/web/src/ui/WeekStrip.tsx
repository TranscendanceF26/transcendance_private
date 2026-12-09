// Owned by plan (ui/ = the design system). Seven days in a row, one of them selected (My trainings, My meals). Each day shows
// its weekday and date, then either one mark (✓ ✕ •) or a dot per item (a meal eaten, skipped, still to come).
import { cx } from './cx';

export type Dot = 'done' | 'missed' | 'open';
export interface StripDay { date: string; weekday: string; label: string; mark?: string; missed?: boolean; dots?: Dot[] }

export function WeekStrip({ label, days, value, today, onPick }: { label: string; days: StripDay[]; value: string; today?: string; onPick: (date: string) => void }) {
  return (
    <ol className="mt-4 grid grid-cols-7 gap-1" aria-label={label}>
      {days.map((d) => {
        const on = d.date === value;
        return (
          <li key={d.date}>
            <button type="button" onClick={() => onPick(d.date)} aria-pressed={on} aria-current={d.date === today ? 'date' : undefined} aria-label={d.label}
              className={cx('flex w-full flex-col items-center gap-0.5 border px-1 py-2 text-xs', on ? 'border-ink bg-ink text-ground' : 'border-line bg-surface hover:border-ink/50')}>
              <span className="font-semibold uppercase">{d.weekday}</span>
              <b className="display text-lg leading-none">{Number(d.date.slice(8))}</b>
              {d.dots ? (
                <span aria-hidden className="flex h-4 items-center gap-0.5">
                  {d.dots.map((k, i) => <i key={i} className={cx('size-1.5 rounded-full', k === 'done' ? (on ? 'bg-ground' : 'bg-ink') : k === 'missed' ? 'bg-warn' : on ? 'bg-ground/30' : 'bg-surface-3')} />)}
                </span>
              ) : <span aria-hidden className={cx('h-4', d.missed && !on && 'text-warn')}>{d.mark}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
