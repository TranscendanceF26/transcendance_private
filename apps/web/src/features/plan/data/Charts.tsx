// Owned by plan. "Over time" and "Decisions", the analytics boards of My data under the World map, in Quest Mode: the range
// picker (presets or from/to), Export CSV, the weight / calories / steps charts or a day table, and the engine's decision log.
import { useState, type ReactNode } from 'react';
import { errorText } from '../api';
import type { Progress } from '@stepzero/contracts';
import { Button } from '../../../ui/controls';
import { Chart, Key, type Band } from './Chart';
import { downloadCsv, type Range } from './api';
import { daysBetween, fmt, phaseInfo, RANGES, shortDate } from './format';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The "Over time" board: kicker with the range, the toolbar, then the charts (or the table). */
export function Stats({ p, days, range, today, loading, error, onPreset, onCustom }: {
  p: Progress; days: number | null; range: Range; today: string; loading: boolean; error: string | null;
  onPreset: (d: number) => void; onCustom: (from: string, to: string) => void;
}) {
  const [table, setTable] = useState(false);
  return (
    <section className="q-board q-stats mt-5" aria-labelledby="stats-h">
      <span className="q-kicker" aria-live="polite">The logbook · {shortDate(range.from)} to {shortDate(range.to)}{loading ? ' · updating…' : ''}</span>
      <h2 id="stats-h">Over time</h2>
      <RangePicker key={`${range.from}${range.to}`} days={days} range={range} today={today} onPreset={onPreset} onCustom={onCustom} />
      {error && <p role="alert" className="q-error mt-3">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <Button aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show charts' : 'Show as table'}</Button>
        <ExportButton range={range} />
      </div>
      {table ? <DayTable p={p} /> : <Charts p={p} />}
    </section>
  );
}

function ExportButton({ range }: { range: Range }) {
  const [err, setErr] = useState('');
  return (
    <>
      {err && <p role="alert" className="q-error text-sm">{err}</p>}
      <Button onClick={() => { setErr(''); downloadCsv(range).catch((e) => setErr(errorText(e))); }}>Export CSV</Button>
    </>
  );
}

function RangePicker({ days, range, today, onPreset, onCustom }: {
  days: number | null; range: Range; today: string; onPreset: (d: number) => void; onCustom: (from: string, to: string) => void;
}) {
  const [f, setF] = useState(range.from), [t, setT] = useState(range.to);
  const bad = !ISO.test(f) || !ISO.test(t) || f > t ? 'Pick a start before the end.' : daysBetween(f, t) >= 366 ? 'At most one year at a time.' : '';
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div role="group" aria-label="Date range" className="flex flex-wrap gap-1">
        {RANGES.map((r) => <Button key={r.value} primary={days === r.value} aria-pressed={days === r.value} onClick={() => onPreset(r.value)}>{r.title}</Button>)}
      </div>
      <form className="flex flex-wrap items-end gap-1.5" noValidate onSubmit={(e) => { e.preventDefault(); if (!bad) onCustom(f, t); }}>
        <label className="q-field-label">From<input type="date" value={f} max={today} onChange={(e) => setF(e.target.value)} className="q-date" /></label>
        <label className="q-field-label">To<input type="date" value={t} max={today} onChange={(e) => setT(e.target.value)} className="q-date" /></label>
        <Button type="submit" disabled={!!bad}>Show</Button>
      </form>
      {bad && <p role="alert" className="q-error w-full text-sm">{bad}</p>}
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

function DayTable({ p }: { p: Progress }) {
  const c = (v: number | null, f: (n: number) => string = String) => (v === null ? '–' : f(v));
  return (
    <div className="q-panel mt-3 max-h-[480px] overflow-auto !p-0">
      <table className="w-full text-sm">
        <caption className="sr-only">Your days from {shortDate(p.from)} to {shortDate(p.to)}</caption>
        <thead className="sticky top-0 bg-[#34242b] text-left text-[#ffd8a8]">
          <tr>
            <th scope="col" className="p-2.5">Day</th><th scope="col" className="p-2.5 text-right">Weight</th><th scope="col" className="p-2.5 text-right">7-day avg</th>
            <th scope="col" className="p-2.5 text-right">Steps</th>
            <><th scope="col" className="p-2.5 text-right">Target kcal</th><th scope="col" className="p-2.5 text-right">Eaten kcal</th></>
            <th scope="col" className="p-2.5">Workout</th>
          </tr>
        </thead>
        <tbody>
          {[...p.days].reverse().map((d) => (
            <tr key={d.date} className="border-t border-[#865f4e66]">
              <th scope="row" className="p-2.5 text-left font-normal">{shortDate(d.date)}</th>
              <td className="p-2.5 text-right tabular-nums">{c(d.weightKg)}</td><td className="p-2.5 text-right tabular-nums">{c(d.weightAvg7Kg)}</td>
              <td className="p-2.5 text-right tabular-nums">{c(d.steps, fmt)}</td>
              <td className="p-2.5 text-right tabular-nums">{c(d.kcalTarget, fmt)}</td><td className="p-2.5 text-right tabular-nums">{c(d.kcalEaten, fmt)}</td>
              <td className="p-2.5">{d.workout ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const KIND: Record<string, string> = { daily_decision: 'Nightly check', onboarding: 'Plan created' };

export function Decisions({ p }: { p: Progress }) {
  const [all, setAll] = useState(false);
  const list = all ? p.decisions : p.decisions.slice(0, 6);
  return (
    <section className="q-board mt-5" aria-labelledby="dec-h">
      <span className="q-kicker">Engine log</span>
      <h2 id="dec-h">Decisions</h2>
      <p>Every change the engine made, or chose not to make, and why.</p>
      {list.length ? (
        <ol className="mt-3">
          {list.map((d, i) => (
            <li key={i} className="grid gap-1 border-t border-[#865f4e66] py-3 sm:grid-cols-[190px_minmax(0,1fr)_auto] sm:gap-4">
              <span className="text-sm text-[#ebc9b0]">{shortDate(d.at)} · {KIND[d.kind] ?? d.kind.replace(/_/g, ' ')}</span>
              <span className="text-sm">{d.reason}</span>
              <span className={`q-pill justify-self-start sm:justify-self-auto ${d.applied ? 'q-pill-on' : ''}`}>{d.applied ? 'Applied' : 'No change'}</span>
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 text-sm">No decisions in this range.</p>}
      {p.decisions.length > 6 && <button type="button" className="mt-2 text-sm underline" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${p.decisions.length}`}</button>}
    </section>
  );
}
