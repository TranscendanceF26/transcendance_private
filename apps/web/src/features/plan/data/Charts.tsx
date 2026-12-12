// Owned by plan. "Over time", the analytics board of My data under the World map, in Quest Mode: a date range (presets),
// the weight, calories and steps charts, and a quiet "Save this logbook (CSV)" export of the range at the bottom.
import { useState, type ReactNode } from 'react';
import { errorText } from '../api';
import type { Progress } from '@stepzero/contracts';
import { Button } from '../../../ui/controls';
import { Chart, Key, type Band } from './Chart';
import { downloadCsv, type Range } from './api';
import { fmt, phaseInfo, RANGES, shortDate } from './format';

/** The "Over time" board: kicker with the range, the date presets, the charts, then the export. */
export function Stats({ p, days, range, loading, error, onPreset }: {
  p: Progress; days: number; range: Range; loading: boolean; error: string | null; onPreset: (d: number) => void;
}) {
  return (
    <section className="q-board q-stats mt-5" aria-labelledby="stats-h">
      <span className="q-kicker" aria-live="polite">The logbook · {shortDate(range.from)} to {shortDate(range.to)}{loading ? ' · updating…' : ''}</span>
      <h2 id="stats-h">Over time</h2>
      <div role="group" aria-label="Date range" className="flex flex-wrap gap-1">
        {RANGES.map((r) => <Button key={r.value} primary={days === r.value} aria-pressed={days === r.value} onClick={() => onPreset(r.value)}>{r.title}</Button>)}
      </div>
      {error && <p role="alert" className="q-error mt-3">{error}</p>}
      <Charts p={p} />
      <SaveLogbook range={range} />
    </section>
  );
}

/** The export, kept quiet: a small text action at the bottom right, so it never competes with the charts. */
function SaveLogbook({ range }: { range: Range }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = () => {
    setErr(''); setBusy(true);
    downloadCsv(range).catch((e) => setErr(errorText(e))).finally(() => setBusy(false));
  };
  return (
    <div className="mt-4 flex flex-col items-end gap-1">
      {err && <p role="alert" className="q-error text-sm">{err}</p>}
      <button type="button" className="q-save" onClick={save} disabled={busy}>
        <span aria-hidden="true">↓ </span>{busy ? 'Saving…' : 'Save this logbook (CSV)'}
      </button>
    </div>
  );
}

function Charts({ p }: { p: Progress }) {
  const d = p.days, dates = d.map((x) => x.date);
  const bands: Band[] = p.journey.map((j) => ({ from: j.from, to: j.to, label: phaseInfo(j.phase).name }));
  const stepped = d.filter((x) => x.steps !== null);
  const avgSteps = stepped.length ? Math.round(stepped.reduce((a, x) => a + x.steps!, 0) / stepped.length) : null;
  const target = d[d.length - 1]?.stepTarget ?? 0;
  const hit = stepped.filter((x) => x.steps! >= x.stepTarget).length;
  const kgFmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const kFmt = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));
  const when = `from ${shortDate(p.from)} to ${shortDate(p.to)}`;
  return (
    <>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            <Box title="Weight" note="Dots: morning weigh-ins. Line: 7-day average. Decisions follow the line, never one day."
              legend={<><Key mark="dot">Weigh-in</Key><Key mark="line">7-day average</Key><Key mark="band">Phase</Key></>}>
              {d.some((x) => x.weightKg !== null)
                ? <Chart label={`Weight ${when}`} dates={dates} dots={d.map((x) => x.weightKg)} lines={[{ values: d.map((x) => x.weightAvg7Kg) }]} bands={bands} fmtY={kgFmt}
                  tip={(i) => <>{shortDate(d[i]!.date)} · {d[i]!.weightKg !== null ? `${d[i]!.weightKg} kg` : 'no weigh-in'}{d[i]!.weightAvg7Kg !== null && ` · avg ${d[i]!.weightAvg7Kg} kg`}</>} />
                : <Empty>No weigh-ins in this range yet. Log your morning weight above.</Empty>}
            </Box>
            <Box title="Calories" note="Every change is ±200 kcal, taken from carbs. Dots: the meals you marked eaten."
              legend={<><Key mark="line">Daily target</Key><Key mark="dot">Eaten</Key><Key mark="band">Phase</Key></>}>
              <Chart label={`Calorie target ${when}`} dates={dates} lines={[{ values: d.map((x) => x.kcalTarget), step: true }]} dots={d.map((x) => x.kcalEaten)} bands={bands} fmtY={fmt}
                tip={(i) => <>{shortDate(d[i]!.date)} · target {d[i]!.kcalTarget !== null ? fmt(d[i]!.kcalTarget!) : '–'}{d[i]!.kcalEaten !== null && ` · eaten ${fmt(d[i]!.kcalEaten!)}`}</>} />
            </Box>
          </div>
          <Box title="Steps" className="mt-3"
            note={avgSteps !== null ? `Average ${fmt(avgSteps)} a day, target reached ${hit} of ${stepped.length} days logged. A low day is fine: the week counts.` : 'No steps logged in this range yet.'}
            legend={<><Key mark="bar">Reached the target</Key><Key mark="bar-faint">Under it</Key><Key mark="dashed">{fmt(target)} target</Key></>}>
            <Chart label={`Daily steps ${when}`} dates={dates} fromZero height={200}
              bars={{ values: d.map((x) => x.steps), target: d.map((x) => x.stepTarget) }} lines={[{ values: d.map((x) => x.stepTarget), dashed: true, step: true }]} fmtY={kFmt}
              tip={(i) => <>{shortDate(d[i]!.date)} · {d[i]!.steps !== null ? `${fmt(d[i]!.steps!)} steps` : 'not logged'}{d[i]!.workout && ` · workout ${d[i]!.workout}`}</>} />
          </Box>
    </>
  );
}

function Box({ title, note, legend, className = '', children }: { title: string; note: string; legend: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`q-panel min-w-0 ${className}`}>
      <h3 className="q-panel-h">{title}</h3>
      <p className="mt-1.5 text-sm">{note}</p>
      <div className="q-legend mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">{legend}</div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="mt-3 grid min-h-40 place-items-center border border-dashed border-[#865f4e] px-4 text-center text-sm">{children}</p>;
