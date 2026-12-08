// Owned by plan. My trainings (docs/prototype/index.html, rTrain): the week strip, then the day's sessions. A training day
// offers the gym workout and the no-excuse session (time-based, anywhere); the program's own comes first. A rest day
// offers recovery and an optional no-excuse session.
import { Link, useSearchParams } from 'react-router';
import type { TrainingWeek, WorkoutDetail } from '@stepzero/contracts';
import { PageTitle } from '../../ui/PageTitle';
import { useTrainingWeek, useWorkoutDay, type WorkoutType } from './trainings/api';
import { addDays, dayLabel, isoDay, minutes, mondayOf } from './trainings/format';

type Day = TrainingWeek['days'][number];

export function TrainingsPage() {
  const [params, setParams] = useSearchParams();
  const today = isoDay(), day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day')! : today;
  const week = useTrainingWeek(mondayOf(day));
  const pick = (d: string) => setParams({ day: d }, { replace: true });
  const info = week.data?.days.find((d) => d.date === day);
  return (
    <>
      <PageTitle title="My trainings" word="TRAIN" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="label">{dayLabel(day)}</span>
          <h2 className="display mt-1.5 text-[clamp(24px,3.4vw,36px)] leading-none">{day === today ? "Today's training" : dayLabel(day)}</h2>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => pick(addDays(mondayOf(day), -7))} className="border border-line px-3 py-2 text-sm hover:border-ink">‹ Previous week</button>
          {mondayOf(day) !== mondayOf(today) && <button type="button" onClick={() => pick(today)} className="border border-line px-3 py-2 text-sm hover:border-ink">Today</button>}
          <button type="button" onClick={() => pick(addDays(mondayOf(day), 7))} className="border border-line px-3 py-2 text-sm hover:border-ink">Next week ›</button>
        </div>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="Week">
        {(week.data?.days ?? []).map((d) => <DayButton key={d.date} d={d} on={d.date === day} today={d.date === today} onPick={() => pick(d.date)} />)}
      </ol>

      {week.isError && <p role="alert" className="mt-6 text-warn">Your week couldn't be loaded. Reload the page to try again.</p>}
      {info && (
        <div className="mt-6 grid gap-3.5 md:grid-cols-2">
          {info.rest ? (
            <>
              <RestCard />
              <SessionCard date={day} type="no_excuse" optional />
            </>
          ) : (
            (info.type === 'no_excuse' ? ['no_excuse', 'gym'] as const : ['gym', 'no_excuse'] as const).map((t) => <SessionCard key={t} date={day} type={t} />)
          )}
        </div>
      )}
    </>
  );
}

function DayButton({ d, on, today, onPick }: { d: Day; on: boolean; today: boolean; onPick: () => void }) {
  const mark = d.status === 'done' ? '✓' : d.status === 'missed' ? '✕' : d.rest ? '' : '•';
  return (
    <li>
      <button type="button" onClick={onPick} aria-pressed={on} aria-current={today ? 'date' : undefined}
        aria-label={`${dayLabel(d.date)}: ${d.rest && !d.workoutId ? 'rest day' : `${d.name}, ${d.status === 'planned' ? 'planned' : d.status}`}`}
        className={`flex w-full flex-col items-center gap-0.5 border px-1 py-2 text-xs ${on ? 'border-ink bg-ink text-ground' : 'border-line bg-surface hover:border-ink/50'}`}>
        <span className="font-semibold uppercase">{dayLabel(d.date).slice(0, 3)}</span>
        <b className="display text-lg leading-none">{Number(d.date.slice(8))}</b>
        <span aria-hidden className={`h-4 ${d.status === 'missed' && !on ? 'text-warn' : ''}`}>{mark}</span>
      </button>
    </li>
  );
}

function RestCard() {
  return (
    <section className="flex flex-col bg-paper p-5 text-ground" aria-label="Rest day">
      <span className="label !text-[#555]">Rest day</span>
      <h3 className="display mt-2 text-[clamp(22px,2.6vw,30px)] leading-none">Recover and walk</h3>
      <p className="mt-3 max-w-[40ch] text-sm">Steps are your biggest lever today: they burn energy without adding fatigue. Muscle grows while you recover.</p>
      <ul className="mt-4 text-sm">
        <li className="border-t border-black/15 py-2">Sleep 7–9 h, same bedtime</li>
        <li className="border-t border-black/15 py-2">Same meals as training days</li>
      </ul>
    </section>
  );
}

function SessionCard({ date, type, optional }: { date: string; type: WorkoutType; optional?: boolean }) {
  const w = useWorkoutDay(date, type);
  const gym = type === 'gym';
  const label = gym ? 'Gym workout' : optional ? 'Optional · anywhere' : 'No-excuse · anywhere';
  return (
    <Link to={`/trainings/${date}/${type}`}
      className={`group flex min-h-72 flex-col p-5 ${gym ? 'bg-paper text-ground' : 'border border-line bg-surface hover:border-ink/50'}`}>
      <span className={`label ${gym ? '!text-[#555]' : ''}`}>{label}</span>
      {w.data ? <CardBody w={w.data} gym={gym} /> : <p className="mt-3 text-sm opacity-70">{w.isError ? "This session couldn't be loaded." : 'Loading…'}</p>}
      <span className={`mt-auto inline-flex self-start border px-3.5 py-2 text-sm font-bold uppercase tracking-wide ${gym ? 'border-ground' : 'border-ink'} group-hover:underline`}>
        {w.data?.status === 'done' ? 'Done · see it' : w.data?.status === 'missed' ? 'Skipped · see it' : gym ? 'Open the workout' : 'Open the session'}
      </span>
    </Link>
  );
}

function CardBody({ w, gym }: { w: WorkoutDetail; gym: boolean }) {
  return (
    <>
      <h3 className="display mt-2 text-[clamp(22px,2.6vw,30px)] leading-none">{w.name}</h3>
      <div className={`mt-2.5 flex flex-wrap gap-x-3 text-sm ${gym ? 'text-black/65' : 'text-muted'}`}>
        <span>About {minutes(w)} min</span>
        {!gym && <><span>{w.rounds} rounds</span><span>No equipment</span></>}
        {w.status !== 'planned' && <b className={`font-semibold ${w.status === 'missed' ? 'text-warn' : ''}`}>{w.status === 'done' ? 'Done ✓' : 'Skipped'}</b>}
      </div>
      <ul className="my-4 text-sm">
        {w.exercises.slice(0, 5).map((e) => (
          <li key={e.exerciseId} className={`flex justify-between gap-3 border-t py-1.5 ${gym ? 'border-black/15' : 'border-line'}`}>
            <span>{e.name}</span><span className="whitespace-nowrap tabular-nums">{gym ? `${e.sets}×${e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}` : `${e.workS} s`}</span>
          </li>
        ))}
        {w.exercises.length > 5 && <li className="pt-1.5 opacity-70">+{w.exercises.length - 5} more</li>}
      </ul>
    </>
  );
}
