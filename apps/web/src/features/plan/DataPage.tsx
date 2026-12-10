// Owned by plan. My data (docs/prototype/index.html, rData; docs/product.md "My data"): only what tells users where they
// are in the program. Three KPIs with the two daily logs (steps, morning weight), the journey (tap a phase for its goal,
// rules and exit; the open one shows progress, the fatigue self-check and "goal reached"), then weight, calories and steps
// over a date range with the phase bands behind, the engine's decision log with its reasons, a table view and CSV export.
import { useOnline } from '../../pwa/OfflineBanner';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { FatigueSignal, Progress } from '@stepzero/contracts';
import { PageTitle } from '../../ui/PageTitle';
import { Button } from '../../ui/controls';
import { errorText } from './api';
import { Chart, Key, type Band } from './data/Chart';
import { downloadCsv, useFatigue, useLogSteps, useLogWeight, usePhaseGoal, useProgress, type Range } from './data/api';
import {
  daysBetween, FATIGUE, fmt, GOAL_BUTTON, journeyTiles, parseKg, parseSteps, phaseInfo, RANGES, shortDate, signed, span, withoutNumbers, type Tile,
} from './data/format';
import { addDays, isoDay } from './trainings/format';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function DataPage() {
  const today = isoDay();
  const [params, setParams] = useSearchParams();
  const from = params.get('from') ?? '', to = params.get('to') ?? '';
  const custom = ISO.test(from) && ISO.test(to) && from <= to;
  const days = RANGES.some((r) => r.value === Number(params.get('days'))) ? Number(params.get('days')) : 30;
  const range: Range = custom ? { from, to } : { from: addDays(today, -(days - 1)), to: today };
  const q = useProgress(range);
  const p = q.data;
  const online = useOnline();

  return (
    <>
      <PageTitle title="My data" word="DATA" />
      {q.isError && !p && <p role="alert" className="text-warn">Your data couldn't be loaded: {errorText(q.error)} Reload the page to try again.</p>}
      {!p && q.isPending && (online ? <p className="text-muted">Loading your data…</p> : <p role="status" className="text-muted">My data needs a connection: your weight and calories are never saved on this device. Reconnect to see them.</p>)}
      {p && (
        <>
          <Header p={p} today={today} range={range} />
          <Kpis p={p} today={today} />
          <Journey p={p} today={today} />
          <RangePicker key={`${range.from}${range.to}`} days={custom ? null : days} range={range} today={today} loading={q.isFetching}
            onPreset={(d) => setParams({ days: String(d) }, { replace: true })}
            onCustom={(f, t) => setParams({ from: f, to: t }, { replace: true })} />
          {q.isError && <p role="alert" className="mt-3 text-warn">{errorText(q.error)}</p>}
          <Charts p={p} />
          <Decisions p={p} />
        </>
      )}
    </>
  );
}

function Header({ p, today, range }: { p: Progress; today: string; range: Range }) {
  const [err, setErr] = useState('');
  const title = p.now ? `${phaseInfo(p.now.phase).name}, week ${p.now.week}` : 'Your progress';
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span className="label">{shortDate(today)}</span>
        <h2 className="display mt-1.5 text-[clamp(24px,3.4vw,36px)] leading-none">{title}</h2>
      </div>
      <div className="text-right">
        <Button onClick={() => { setErr(''); downloadCsv(range).catch((e) => setErr(errorText(e))); }}>Export CSV</Button>
        {err && <p role="alert" className="mt-1 text-sm text-warn">{err}</p>}
      </div>
    </div>
  );
}

// ---------- KPIs and the daily logs ----------

function Kpis({ p, today }: { p: Progress; today: string }) {
  const k = p.kpis, cap = k.weeklyStepTarget / 7;
  const since = p.now?.weightChangeKg ?? null;
  return (
    <div className={`mt-5 grid gap-3 ${p.showNumbers ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      <Kpi label="Steps today" value={k.stepsToday ? fmt(k.stepsToday) : '–'}>
        <p className="text-sm text-muted">Aim for <b className="text-ink">{fmt(k.stepsPerRemainingDay)}</b> a day to keep your {fmt(cap)} average this week ({fmt(k.stepsThisWeek)} so far).</p>
        <LogForm label="Today's steps" placeholder="Steps" mode="numeric" parse={parseSteps} error="Enter a whole number between 0 and 100,000." kind="steps" today={today} />
      </Kpi>
      <Kpi label="Morning weight" value={k.weightKg !== null ? `${k.weightKg} kg` : '–'}>
        <p className="text-sm text-muted">
          {k.weightAvg7Kg !== null ? <>7-day average {k.weightAvg7Kg} kg</> : 'Weigh in each morning, before breakfast.'}
          {since !== null && p.now && <> · {signed(since, ' kg')} since {phaseInfo(p.now.phase).name.toLowerCase()} started</>}
        </p>
        <LogForm label="Morning weight in kg" placeholder="kg" mode="decimal" parse={parseKg} error="Enter a weight between 30 and 300 kg." kind="weight" today={today} />
      </Kpi>
      {p.showNumbers && (
        <Kpi label="Calories today" value={fmt(k.targets.kcal)}>
          <p className="text-sm text-muted">{k.targets.proteinG} g protein · {k.targets.fatG} g fat · {k.targets.carbsG} g carbs · {k.targets.fibreG} g fibre</p>
          {p.now?.maintenanceKcal && <p className="mt-3 text-sm">Your maintenance: {fmt(p.now.maintenanceKcal)} kcal.</p>}
          <p className="mt-3 text-xs text-muted">An estimate, not medical advice.</p>
        </Kpi>
      )}
    </div>
  );
}

function Kpi({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="border border-line bg-surface p-4.5">
      <span className="label">{label}</span>
      <span className="display my-2 block text-[clamp(28px,3.6vw,44px)] leading-none">{value}</span>
      {children}
    </div>
  );
}

function LogForm({ label, placeholder, mode, parse, error, kind, today }: {
  label: string; placeholder: string; mode: 'numeric' | 'decimal'; parse: (s: string) => number | null; error: string; kind: 'steps' | 'weight'; today: string;
}) {
  const [text, setText] = useState(''), [err, setErr] = useState('');
  const steps = useLogSteps(), weight = useLogWeight();
  const pending = steps.isPending || weight.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parse(text);
    if (v === null) return setErr(error);
    setErr('');
    const done = { onSuccess: () => setText(''), onError: (x: unknown) => setErr(errorText(x)) };
    if (kind === 'steps') steps.mutate({ date: today, steps: v }, done);
    else weight.mutate({ date: today, kg: v }, done);
  };
  const id = `log-${kind}`;
  return (
    <form onSubmit={submit} noValidate className="mt-3">
      <div className="flex gap-1.5">
        <input id={id} value={text} onChange={(e) => setText(e.target.value)} inputMode={mode} placeholder={placeholder} aria-label={label}
          aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined}
          className="min-h-11 w-full min-w-0 border border-ink/30 bg-ground px-2.5 text-base" />
        <Button primary type="submit" disabled={pending} className="min-h-11 px-4">Log</Button>
      </div>
      {err && <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-warn">{err}</p>}
    </form>
  );
}

// ---------- the journey ----------

function Journey({ p, today }: { p: Progress; today: string }) {
  const tiles = journeyTiles(p.path, p.journey);
  const current = tiles.find((t) => t.state === 'now');
  const [sel, setSel] = useState<string | null>(null);
  const tile = tiles.find((t) => t.key === sel) ?? current ?? tiles[0];
  if (!tile) return null;
  return (
    <section className="mt-3 border border-line bg-surface p-4.5" aria-labelledby="journey-h">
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
            {info.rules.map(([when, then, soft]) => (
              <tr key={when} className="border-b border-line last:border-0">
                <td className="w-1/2 py-2.5 pr-2 text-muted">{when}</td>
                <td className="py-2.5 font-semibold">{!p.showNumbers && soft ? soft : then}</td>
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

// ---------- range, charts, table, decisions ----------

function RangePicker({ days, range, today, loading, onPreset, onCustom }: {
  days: number | null; range: Range; today: string; loading: boolean; onPreset: (d: number) => void; onCustom: (from: string, to: string) => void;
}) {
  const [f, setF] = useState(range.from), [t, setT] = useState(range.to);
  const bad = !ISO.test(f) || !ISO.test(t) || f > t ? 'Pick a start before the end.' : daysBetween(f, t) >= 366 ? 'At most one year at a time.' : '';
  return (
    <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="display text-xl">Over time</h3>
        <p className="mt-1 text-sm text-muted" aria-live="polite">{shortDate(range.from)} to {shortDate(range.to)}{loading ? ' · updating…' : ''}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div role="group" aria-label="Date range" className="flex border border-ink/35">
          {RANGES.map((r, k) => (
            <button key={r.value} type="button" aria-pressed={days === r.value} onClick={() => onPreset(r.value)}
              className={`min-h-11 px-3 text-sm font-semibold ${k > 0 ? 'border-l border-ink/20' : ''} ${days === r.value ? 'bg-ink text-ground' : ''}`}>{r.title}</button>
          ))}
        </div>
        <form className="flex items-end gap-1.5" noValidate onSubmit={(e) => { e.preventDefault(); if (!bad) onCustom(f, t); }}>
          <label className="text-xs text-muted">From<input type="date" value={f} max={today} onChange={(e) => setF(e.target.value)} className="block min-h-11 border border-ink/30 bg-ground px-2 text-sm text-ink" /></label>
          <label className="text-xs text-muted">To<input type="date" value={t} max={today} onChange={(e) => setT(e.target.value)} className="block min-h-11 border border-ink/30 bg-ground px-2 text-sm text-ink" /></label>
          <Button type="submit" disabled={!!bad} className="min-h-11 px-3">Show</Button>
        </form>
      </div>
      {bad && <p role="alert" className="w-full text-right text-sm text-warn">{bad}</p>}
    </div>
  );
}

function Charts({ p }: { p: Progress }) {
  const [table, setTable] = useState(false);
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
      <div className="mt-3 flex justify-end">
        <button type="button" aria-pressed={table} onClick={() => setTable(!table)} className="border border-line px-3 py-2 text-sm hover:border-ink">{table ? 'Show charts' : 'Show as table'}</button>
      </div>
      {table ? <DayTable p={p} /> : (
        <>
          <div className={`mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 ${p.showNumbers ? 'lg:grid-cols-2' : ''}`}>
            <Box title="Weight" note="Dots: morning weigh-ins. Line: 7-day average. Decisions follow the line, never one day."
              legend={<><Key mark="dot">Weigh-in</Key><Key mark="line">7-day average</Key><Key mark="band">Phase</Key></>}>
              {d.some((x) => x.weightKg !== null)
                ? <Chart label={`Weight ${when}`} dates={dates} dots={d.map((x) => x.weightKg)} lines={[{ values: d.map((x) => x.weightAvg7Kg) }]} bands={bands} fmtY={kgFmt}
                  tip={(i) => <>{shortDate(d[i]!.date)} · {d[i]!.weightKg !== null ? `${d[i]!.weightKg} kg` : 'no weigh-in'}{d[i]!.weightAvg7Kg !== null && ` · avg ${d[i]!.weightAvg7Kg} kg`}</>} />
                : <Empty>No weigh-ins in this range yet. Log your morning weight above.</Empty>}
            </Box>
            {p.showNumbers && (
              <Box title="Calories" note="Every change is ±200 kcal, taken from carbs. Dots: the meals you marked eaten."
                legend={<><Key mark="line">Daily target</Key><Key mark="dot">Eaten</Key><Key mark="band">Phase</Key></>}>
                <Chart label={`Calorie target ${when}`} dates={dates} lines={[{ values: d.map((x) => x.kcalTarget), step: true }]} dots={d.map((x) => x.kcalEaten)} bands={bands} fmtY={fmt}
                  tip={(i) => <>{shortDate(d[i]!.date)} · target {d[i]!.kcalTarget !== null ? fmt(d[i]!.kcalTarget!) : '–'}{d[i]!.kcalEaten !== null && ` · eaten ${fmt(d[i]!.kcalEaten!)}`}</>} />
              </Box>
            )}
          </div>
          <Box title="Steps" className="mt-3"
            note={avgSteps !== null ? `Average ${fmt(avgSteps)} a day, target reached ${hit} of ${stepped.length} days logged. A low day is fine: the week counts.` : 'No steps logged in this range yet.'}
            legend={<><Key mark="bar">Reached the target</Key><Key mark="bar-faint">Under it</Key><Key mark="dashed">{fmt(target)} target</Key></>}>
            <Chart label={`Daily steps ${when}`} dates={dates} fromZero height={200}
              bars={{ values: d.map((x) => x.steps), target: d.map((x) => x.stepTarget) }} lines={[{ values: d.map((x) => x.stepTarget), dashed: true, step: true }]} fmtY={kFmt}
              tip={(i) => <>{shortDate(d[i]!.date)} · {d[i]!.steps !== null ? `${fmt(d[i]!.steps!)} steps` : 'not logged'}{d[i]!.workout && ` · workout ${d[i]!.workout}`}</>} />
          </Box>
        </>
      )}
    </>
  );
}

function Box({ title, note, legend, className = '', children }: { title: string; note: string; legend: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 border border-line bg-surface p-4.5 ${className}`}>
      <h4 className="display text-lg">{title}</h4>
      <p className="mt-1.5 text-sm text-muted">{note}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{legend}</div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="mt-3 grid min-h-40 place-items-center border border-dashed border-line px-4 text-center text-sm text-muted">{children}</p>;

function DayTable({ p }: { p: Progress }) {
  const c = (v: number | null, f: (n: number) => string = String) => (v === null ? '–' : f(v));
  return (
    <div className="mt-3 max-h-[480px] overflow-auto border border-line bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">Your days from {shortDate(p.from)} to {shortDate(p.to)}</caption>
        <thead className="sticky top-0 bg-surface-2 text-left">
          <tr>
            <th scope="col" className="p-2.5">Day</th><th scope="col" className="p-2.5 text-right">Weight</th><th scope="col" className="p-2.5 text-right">7-day avg</th>
            <th scope="col" className="p-2.5 text-right">Steps</th>
            {p.showNumbers && <><th scope="col" className="p-2.5 text-right">Target kcal</th><th scope="col" className="p-2.5 text-right">Eaten kcal</th></>}
            <th scope="col" className="p-2.5">Workout</th>
          </tr>
        </thead>
        <tbody>
          {[...p.days].reverse().map((d) => (
            <tr key={d.date} className="border-t border-line">
              <th scope="row" className="p-2.5 text-left font-normal">{shortDate(d.date)}</th>
              <td className="p-2.5 text-right tabular-nums">{c(d.weightKg)}</td><td className="p-2.5 text-right tabular-nums">{c(d.weightAvg7Kg)}</td>
              <td className="p-2.5 text-right tabular-nums">{c(d.steps, fmt)}</td>
              {p.showNumbers && <><td className="p-2.5 text-right tabular-nums">{c(d.kcalTarget, fmt)}</td><td className="p-2.5 text-right tabular-nums">{c(d.kcalEaten, fmt)}</td></>}
              <td className="p-2.5">{d.workout ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const KIND: Record<string, string> = { daily_decision: 'Nightly check', onboarding: 'Plan created' };

function Decisions({ p }: { p: Progress }) {
  const [all, setAll] = useState(false);
  const list = all ? p.decisions : p.decisions.slice(0, 6);
  return (
    <section className="mt-3 border border-line bg-surface p-4.5" aria-labelledby="dec-h">
      <h4 id="dec-h" className="display text-lg">Decisions</h4>
      <p className="mt-1.5 text-sm text-muted">Every change the engine made, or chose not to make, and why.</p>
      {list.length ? (
        <ol className="mt-3">
          {list.map((d, i) => (
            <li key={i} className="grid gap-1 border-t border-line py-3 sm:grid-cols-[190px_minmax(0,1fr)_auto] sm:gap-4">
              <span className="text-sm text-muted">{shortDate(d.at)} · {KIND[d.kind] ?? d.kind.replace(/_/g, ' ')}</span>
              <span className="text-sm">{p.showNumbers ? d.reason : withoutNumbers(d.reason)}</span>
              <span className={`label ${d.applied ? '!text-ink' : ''}`}>{d.applied ? 'Applied' : 'No change'}</span>
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 text-sm text-muted">No decisions in this range.</p>}
      {p.decisions.length > 6 && <button type="button" className="mt-2 text-sm underline" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${p.decisions.length}`}</button>}
    </section>
  );
}
