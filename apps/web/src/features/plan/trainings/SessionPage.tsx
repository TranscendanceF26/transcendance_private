// Owned by plan. One session (docs/prototype/index.html, openGym / openHome): the gym workout logged set by set with
// the rest timer, or the no-excuse player (rounds of work and rest on a ring timer). Finishing shows what changes next time.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { CoachButton } from '../coach/CoachDrawer';
import { workoutRef } from '../coach/format';
import type { WorkoutDetail, WorkoutResult } from '@stepzero/contracts';
import { Button } from '../../../ui/controls';
import { errorText } from '../api';
import { useFinish, useLogSet, useSkip, useWorkoutDay, type WorkoutType } from './api';
import { Demo, Thumb, type DemoOf } from './Demo';
import { circuit, dayLabel, isoDay, lastTimeText, minutes, mmss, target } from './format';
import { RestTimer, useRestTimer } from './RestTimer';

type Ex = WorkoutDetail['exercises'][number];

export function SessionPage() {
  const { date = '', type: t = '' } = useParams();
  const type: WorkoutType = t === 'no_excuse' ? 'no_excuse' : 'gym';
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const w = useWorkoutDay(date, type, valid);
  const [demo, setDemo] = useState<DemoOf | null>(null);
  useEffect(() => { document.title = `${type === 'gym' ? 'Gym workout' : 'No-excuse'} · Stepzero`; }, [type]);
  return (
    <>
      <Link to={`/trainings?day=${date}`} className="label inline-block py-2 hover:text-ink">‹ My trainings / {valid ? dayLabel(date) : ''}</Link>
      {!valid || w.data === null ? (
        <p className="mt-6">There's no session on this day. <Link to="/trainings" className="underline">Back to My trainings</Link></p>
      ) : w.isError ? (
        <p role="alert" className="mt-6 text-warn">{errorText(w.error)}</p>
      ) : !w.data ? (
        <p className="mt-6 text-muted">Loading…</p>
      ) : (
        <>
          <Hero w={w.data} />
          {w.data.id === null && <p className="mt-4 border-l-[3px] border-ink bg-surface p-3.5 text-sm">A preview: this session opens on {dayLabel(date)}, with loads set from your latest results.</p>}
          {w.data.status === 'missed' && <p className="mt-4 border-l-[3px] border-warn bg-surface p-3.5 text-sm">Skipped{w.data.note ? `: ${w.data.note}` : ''}. A skipped session doesn't progress: same plan next time.</p>}
          {type === 'gym' ? <Gym w={w.data} onDemo={setDemo} /> : <NoExcuse w={w.data} onDemo={setDemo} />}
        </>
      )}
      <Demo ex={demo} onClose={() => setDemo(null)} />
    </>
  );
}

function Hero({ w }: { w: WorkoutDetail }) {
  const gym = w.type === 'gym';
  return (
    <>
      <div className="relative mt-2 overflow-hidden border border-line bg-surface px-5 py-8">
        <span aria-hidden className="display pointer-events-none absolute -right-2 -top-4 select-none text-8xl text-transparent [-webkit-text-stroke:1px_var(--color-line)]">{gym ? 'GYM' : 'NO EXCUSE'}</span>
        <span className="label relative">{gym ? 'Gym workout' : 'No-excuse · anywhere'} · {dayLabel(w.date)}</span>
        <h1 tabIndex={-1} className="display relative mt-2 text-[clamp(26px,4vw,40px)] leading-none">{w.name}</h1>
        <div className="relative mt-4"><CoachButton thread="workout" refId={workoutRef(w.date, w.type)} about={`${w.name} · ${dayLabel(w.date)}`} /></div>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
        <dt className="label pt-0.5">Duration</dt><dd>About {minutes(w)} min</dd>
        {gym ? (
          <>
            <dt className="label pt-0.5">Effort</dt><dd>Stop 0–2 reps before failure (RIR)</dd>
            <dt className="label pt-0.5">Rest</dt><dd>3–5 min on compound lifts, 1:30–2 min on isolation</dd>
          </>
        ) : (
          <>
            <dt className="label pt-0.5">Where</dt><dd>Anywhere: a hotel room, a living room, a park. No equipment.</dd>
            <dt className="label pt-0.5">Format</dt><dd>{w.rounds} rounds, 1:30 rest between rounds</dd>
          </>
        )}
      </dl>
    </>
  );
}

// ---------- gym ----------

type Draft = Record<string, { reps: string; kg: string }>;

function Gym({ w, onDemo }: { w: WorkoutDetail; onDemo: (e: DemoOf) => void }) {
  const log = useLogSet(w.date, 'gym'), finish = useFinish(w.date, 'gym');
  const timer = useRestTimer();
  const [draft, setDraft] = useState<Draft>({});
  const [extra, setExtra] = useState<Record<string, number>>({});
  const can = w.id !== null && w.status !== 'missed' && w.date <= isoDay();
  const done = w.exercises.reduce((n, e) => n + e.logged.length, 0);

  const tick = (e: Ex, setNo: number) => {
    if (!w.id) return;
    const d = draft[`${e.exerciseId}-${setNo}`], logged = e.logged.find((s) => s.setNo === setNo);
    const reps = Number(d?.reps || logged?.repsDone || e.repsMin);
    const kgText = d?.kg ?? (logged?.loadKg ?? e.loadKg)?.toString() ?? '';
    log.mutate({ id: w.id, input: { exerciseId: e.exerciseId, setNo, repsDone: Math.min(300, reps), loadKg: kgText === '' ? null : Math.min(500, Number(kgText.replace(',', '.'))), rir: null } });
    if (!logged) timer.start(e.restS);
  };

  return (
    <>
      <div className="mt-5 border-l-[3px] border-ink bg-surface p-3.5 text-sm">
        <b className="block font-semibold uppercase">How to log</b>
        After each set, write the reps and the kg you really did, then tick. If you did exactly the target, just tick. Ticking starts your rest timer. Tap a picture to watch the movement.
      </div>
      <div className="mt-5 grid gap-3.5 lg:grid-cols-2">
        {w.exercises.map((e) => {
          const rows = Math.max(e.sets, ...e.logged.map((s) => s.setNo), 0) + (extra[e.exerciseId] ?? 0);
          return (
            <section key={e.exerciseId} className="bg-surface p-4" aria-label={e.name}>
              <div className="flex items-center gap-3.5">
                <Thumb ex={e} onOpen={() => onDemo(e)} />
                <div className="min-w-0"><b className="block font-semibold">{e.name}</b><small className="text-muted">{e.muscle}</small></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                <span><b className="font-semibold">Target</b> {e.sets} sets × {target(e)}</span>
                <span className="text-muted">RIR {e.rir}</span>
                <button type="button" onClick={() => timer.start(e.restS)} className="ml-auto border border-line px-2.5 py-1 hover:border-ink">Rest {mmss(e.restS)}</button>
              </div>
              <div className="mt-3 grid grid-cols-[28px_minmax(0,1fr)_64px_64px_44px] gap-1.5 text-[11px] font-semibold uppercase text-muted" aria-hidden>
                <span>Set</span><span>Target</span><span>Reps</span><span>kg</span><span>Done</span>
              </div>
              {Array.from({ length: rows }, (_, j) => {
                const setNo = j + 1, key = `${e.exerciseId}-${setNo}`, s = e.logged.find((x) => x.setNo === setNo), d = draft[key];
                const low = s && s.repsDone !== null && s.repsDone < e.repsMin;
                const field = (k: 'reps' | 'kg', v: string) => setDraft((x) => ({ ...x, [key]: { reps: x[key]?.reps ?? s?.repsDone?.toString() ?? '', kg: x[key]?.kg ?? s?.loadKg?.toString() ?? '', [k]: v } }));
                return (
                  <div key={key} className={`mt-1.5 grid grid-cols-[28px_minmax(0,1fr)_64px_64px_44px] items-center gap-1.5 text-sm ${s ? (low ? 'text-warn' : '') : ''}`}>
                    <span className="tabular-nums">{setNo}</span>
                    <span className="truncate text-muted">{e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`} × {e.loadKg ?? 'BW'}{low ? ' · low' : ''}</span>
                    <input inputMode="numeric" disabled={!can} aria-label={`${e.name}, reps done, set ${setNo}`} placeholder={String(e.repsMin)}
                      value={d?.reps ?? s?.repsDone?.toString() ?? ''} onChange={(ev) => field('reps', ev.target.value.replace(/\D/g, '').slice(0, 3))}
                      className="h-10 w-full border border-line bg-ground px-2 text-center tabular-nums disabled:opacity-40" />
                    <input inputMode="decimal" disabled={!can} aria-label={`${e.name}, kg, set ${setNo}`} placeholder={e.loadKg?.toString() ?? '–'}
                      value={d?.kg ?? s?.loadKg?.toString() ?? ''} onChange={(ev) => field('kg', ev.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                      className="h-10 w-full border border-line bg-ground px-2 text-center tabular-nums disabled:opacity-40" />
                    <button type="button" disabled={!can || log.isPending} aria-pressed={!!s} aria-label={`${e.name}, set ${setNo} done`} onClick={() => tick(e, setNo)}
                      className={`grid h-10 place-items-center border ${s ? 'border-ink bg-ink text-ground' : 'border-line hover:border-ink'} disabled:opacity-40`}>✓</button>
                  </div>
                );
              })}
              <div className="mt-2.5 flex items-center justify-between gap-3 text-sm">
                <button type="button" disabled={!can || rows >= e.sets + 2} onClick={() => setExtra((x) => ({ ...x, [e.exerciseId]: (x[e.exerciseId] ?? 0) + 1 }))}
                  className="underline-offset-2 hover:underline disabled:opacity-40">+ Add a set</button>
                <span className="text-muted">{e.lastTime ? `Last time: ${lastTimeText(e.lastTime)}` : 'First time'}</span>
              </div>
            </section>
          );
        })}
      </div>
      {log.isError && <p role="alert" className="mt-3 text-sm text-warn">{errorText(log.error)}</p>}
      {can && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button primary disabled={!done || finish.isPending} onClick={() => finish.mutate({ id: w.id!, input: {} })}>{w.status === 'done' ? 'Log the workout again' : 'Finish and log workout'}</Button>
          <span className="text-sm text-muted">{done ? `${done} sets logged. What you log sets next session's loads.` : 'Tick at least one set to finish.'}</span>
        </div>
      )}
      {can && w.status === 'planned' && <SkipBox w={w} />}
      {finish.isError && <p role="alert" className="mt-3 text-sm text-warn">{errorText(finish.error)}</p>}
      <ResultDialog r={finish.data ?? null} gym onClose={() => finish.reset()} />
      <RestTimer t={timer} />
    </>
  );
}

function SkipBox({ w }: { w: WorkoutDetail }) {
  const skip = useSkip(w.date, w.type);
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-4 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">Can't train today?</button>;
  return (
    <div className="mt-4 bg-surface p-4">
      <b className="block text-sm font-semibold uppercase">Skip this session: why?</b>
      <p className="mt-1 text-sm text-muted">Your weekly review reads it. Missing is fine: the plan adapts.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {['No time', 'Sick', 'Injured', 'Travelling', 'Too tired'].map((r) => (
          <button key={r} type="button" disabled={skip.isPending} onClick={() => w.id && skip.mutate({ id: w.id, input: { reason: r } })} className="border border-line px-3 py-2 text-sm hover:border-ink">{r}</button>
        ))}
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm text-muted">Cancel</button>
      </div>
      {skip.isError && <p role="alert" className="mt-2 text-sm text-warn">{errorText(skip.error)}</p>}
    </div>
  );
}

function ResultDialog({ r, gym, onClose }: { r: WorkoutResult | null; gym: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (r && ref.current && !ref.current.open) ref.current.showModal(); }, [r]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="res-title" className="m-auto w-[min(720px,calc(100vw-24px))] border border-line bg-surface p-5 text-ink backdrop:bg-black/75">
      {r && (
        <>
          <div className="flex items-start justify-between gap-3">
            <h2 id="res-title" className="display text-xl">{gym ? 'Workout logged' : 'Session logged'}</h2>
            <Button onClick={() => ref.current?.close()}>Close</Button>
          </div>
          <p className="mt-2 text-sm text-muted">Here's what changes next session.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-[11px] uppercase text-muted"><th className="py-2 pr-3 font-semibold">Exercise</th><th className="py-2 pr-3 font-semibold">Next session</th><th className="py-2 font-semibold">Why</th></tr></thead>
              <tbody>
                {r.next.map((x) => (
                  <tr key={x.exerciseId} className="border-t border-line align-top">
                    <td className="py-2 pr-3">{x.name}</td>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{gym ? `${x.repsTarget} reps${x.loadKg !== null ? ` × ${x.loadKg} kg` : ''}` : `${x.repsTarget} s`}</td>
                    <td className="py-2 text-muted">{x.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </dialog>
  );
}

// ---------- no-excuse ----------

function NoExcuse({ w, onDemo }: { w: WorkoutDetail; onDemo: (e: DemoOf) => void }) {
  const steps = circuit(w), finish = useFinish(w.date, 'no_excuse');
  const [i, setI] = useState(0), [left, setLeft] = useState(steps[0]?.s ?? 0), [run, setRun] = useState(false), [over, setOver] = useState(false);
  const can = w.id !== null && w.status !== 'missed' && w.date <= isoDay();
  const step = steps[i]!, ex = w.exercises[step.kind === 'round' ? 0 : step.kind === 'rest' ? Math.min(step.k + 1, w.exercises.length - 1) : step.k]!;
  const nextUp = steps.slice(i + 1).find((s) => s.kind === 'work');

  const advance = () => {
    if (i + 1 >= steps.length) { setRun(false); setOver(true); return; }
    setI(i + 1); setLeft(steps[i + 1]!.s);
  };
  useEffect(() => {
    if (!run) return;
    if (left <= 0) { advance(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }); // re-armed every second while running

  const frac = Math.max(0, left / step.s), a = frac * Math.PI * 2, x = 100 + 80 * Math.sin(a), y = 100 - 80 * Math.cos(a);
  const color = step.kind === 'work' ? 'var(--color-ink)' : 'var(--color-muted)';
  return (
    <>
      <section aria-label="Player" className="mt-5 grid items-center gap-5 bg-surface p-5 md:grid-cols-[200px_minmax(0,1fr)_minmax(0,1fr)]">
        <svg viewBox="0 0 200 200" className="mx-auto w-44 md:w-full" role="img" aria-label={`${mmss(left)} left`}>
          <circle cx="100" cy="100" r="80" fill="none" stroke="var(--color-line)" strokeWidth="12" />
          {frac > 0.999 ? <circle cx="100" cy="100" r="80" fill="none" stroke={color} strokeWidth="12" />
            : <path d={`M100 20A80 80 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke={color} strokeWidth="12" />}
          <text x="100" y="108" textAnchor="middle" className="display fill-ink text-[36px]">{mmss(left)}</text>
          <text x="100" y="134" textAnchor="middle" className="fill-muted text-[12px] font-semibold">{step.kind === 'work' ? 'WORK' : 'REST'}</text>
        </svg>
        <div aria-live="polite">
          <span className="label">{over ? 'Finished' : `Round ${step.round} of ${w.rounds ?? 4}`}</span>
          <div className="display mt-1.5 text-[clamp(22px,3vw,32px)] leading-none">{over ? 'Session done' : step.kind === 'work' ? ex.name : step.kind === 'round' ? 'Round rest' : 'Rest'}</div>
          <p className="mt-2 text-sm text-muted">{over ? 'How did it feel?' : step.kind === 'work' ? ex.cue : step.kind === 'round' ? `Breathe. Round ${step.round} is next.` : `Next up: ${ex.name}`}</p>
          {!over && nextUp && step.kind === 'work' && <p className="mt-1 text-sm text-muted">Next: {w.exercises[nextUp.k]!.name}</p>}
          {can && !over && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button primary onClick={() => setRun(!run)}>{run ? 'Pause' : i || left !== steps[0]!.s ? 'Resume' : 'Start'}</Button>
              <Button onClick={advance}>Skip</Button>
            </div>
          )}
        </div>
        <div className="relative aspect-video overflow-hidden bg-black">
          {ex.videoUrl ? <video key={ex.videoUrl} src={ex.videoUrl} muted autoPlay loop playsInline aria-hidden className="size-full object-cover" />
            : <span aria-hidden className="display grid size-full place-items-center p-4 text-center text-2xl text-muted">{ex.name}</span>}
        </div>
      </section>

      {can && (over || w.status === 'done') && (
        <div className="mt-4 bg-surface p-4">
          <b className="block text-sm font-semibold uppercase">{w.status === 'done' ? `Logged${w.feltEasy === null ? '' : w.feltEasy ? ': felt easy' : ': hard enough'}. Change your answer?` : 'How did it feel?'}</b>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button primary={!w.feltEasy} disabled={finish.isPending} onClick={() => finish.mutate({ id: w.id!, input: { easy: false } })}>Hard enough · same next time</Button>
            <Button disabled={finish.isPending} onClick={() => finish.mutate({ id: w.id!, input: { easy: true } })}>Easy · +5 s next time</Button>
          </div>
        </div>
      )}
      {can && !over && w.status === 'planned' && (
        <button type="button" onClick={() => { setRun(false); setOver(true); }} className="mt-4 mr-5 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">Done it already? Log it</button>
      )}
      {can && w.status === 'planned' && <SkipBox w={w} />}
      {finish.isError && <p role="alert" className="mt-3 text-sm text-warn">{errorText(finish.error)}</p>}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-[11px] uppercase text-muted"><th className="py-2 pr-3 font-semibold">Exercise</th><th className="py-2 pr-3 font-semibold">Work</th><th className="py-2 pr-3 font-semibold">Rest</th><th className="py-2 font-semibold">How</th></tr></thead>
          <tbody>
            {w.exercises.map((e) => (
              <tr key={e.exerciseId} className="border-t border-line align-middle">
                <td className="py-2 pr-3"><span className="flex items-center gap-3"><Thumb ex={e} onOpen={() => onDemo(e)} /><b className="font-semibold">{e.name}</b></span></td>
                <td className="py-2 pr-3 tabular-nums">{e.workS} s</td>
                <td className="py-2 pr-3 tabular-nums">{e.restS} s</td>
                <td className="py-2 text-muted">{e.cue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ResultDialog r={finish.data ?? null} gym={false} onClose={() => finish.reset()} />
    </>
  );
}
