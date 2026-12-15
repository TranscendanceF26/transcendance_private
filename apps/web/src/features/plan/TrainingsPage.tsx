// Owned by plan. My trainings (Quest Mode, the gym room): today's sessions. A training day offers the gym workout and the
// no-excuse session (time-based, anywhere); the program's own comes first. A rest day offers recovery and an optional
// no-excuse session. The week opens in "This week's plan" (trainings/WeekDialog.tsx); ?day= still opens another day.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { WorkoutDetail } from '@stepzero/contracts';
import { useProgress } from './data/api';
import { WORLDS, currentWorld } from './quest/worlds';
import { useTrainingWeek, useWorkoutDay, type WorkoutType } from './trainings/api';
import { dayLabel, isoDay, minutes, mondayOf } from './trainings/format';
import { WeekDialog } from './trainings/WeekDialog';
import { useFooterOnArt } from './quest/useFooterOnArt';

export function TrainingsPage() {
  const room = useRef<HTMLElement>(null);
  useFooterOnArt(room);
  const [params] = useSearchParams();
  const today = isoDay(), day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day')! : today;
  const week = useTrainingWeek(mondayOf(day));
  const thisWeek = useTrainingWeek(mondayOf(today));
  const prog = useProgress({ from: today, to: today }).data, now = prog?.now; // same query as My data: usually cached
  const [open, setOpen] = useState(false);
  useEffect(() => { document.title = 'My trainings · Stepzero'; }, []);
  const info = week.data?.days.find((d) => d.date === day);
  const isToday = day === today;
  const kicker = `${now ? `${WORLDS[currentWorld(now.phase, prog?.journey)].title} · ` : ''}GYM`;
  return (
    <section ref={room} className="q-room q-gym -mx-4 -mt-6">
      <div className="q-wrap q-room-wrap">
        {!isToday && <Link className="q-back" to="/trainings">← Today</Link>}
        <header className="q-title">
          <span className="q-kicker">{isToday ? kicker : dayLabel(day).toUpperCase()}</span>
          <h1>{isToday ? "Today's training" : dayLabel(day)}</h1>
          <p>Two ways to train it. Pick one, it counts the same.</p>
          <button type="button" className="q-btn sz-planbtn mt-4" aria-haspopup="dialog" onClick={() => setOpen(true)}><i aria-hidden="true" />This week's plan</button>
        </header>
        {week.isPending && <p className="q-sub" role="status">Loading your week…</p>}
        {week.isError && <p className="q-error" role="alert">Your week couldn't be loaded. Reload the page to try again.</p>}
        {week.data && !info && (
          <div className="q-board">
            <h2>Your week starts Monday</h2>
            <p>Your sessions appear here once the plan is built. Until then: walk, sleep, weigh in.</p>
            <Link className="q-btn mt-3" to="/onboarding">Review my answers</Link>
          </div>
        )}
        {info && (
          <div className="q-tgrid">
            {info.rest
              ? <><RestCard /><SessionCard date={day} type="no_excuse" optional /></>
              : (info.type === 'no_excuse' ? ['no_excuse', 'gym'] as const : ['gym', 'no_excuse'] as const).map((t) => <SessionCard key={t} date={day} type={t} />)}
          </div>
        )}
      </div>
      <WeekDialog open={open} onClose={() => setOpen(false)} week={thisWeek.data} loading={thisWeek.isPending} today={today} kicker={kicker} />
    </section>
  );
}

export function RestCard() {
  return (
    <section className="q-board q-tcard" aria-label="Rest day">
      <img className="q-ticon" src="/quest/icons/icon-run.svg" alt="" width={48} height={48} />
      <div>
        <span className="q-kicker">REST DAY</span>
        <h2>Recover and walk</h2>
        <p className="q-tmeta">Steps are your biggest lever today: they burn energy without adding fatigue. Muscle grows while you recover.</p>
        <ul className="q-tlist"><li><span>Sleep 7–9 h, same bedtime</span></li><li><span>Same meals as training days</span></li></ul>
        <div className="q-trow"><span className="q-state good">Rest day</span></div>
      </div>
    </section>
  );
}

function SessionCard({ date, type, optional }: { date: string; type: WorkoutType; optional?: boolean }) {
  const w = useWorkoutDay(date, type);
  const gym = type === 'gym';
  return (
    <Link to={`/trainings/${date}/${type}`} className="q-board q-tcard" data-open={gym ? 'gym' : 'home'}>
      <img className="q-ticon" src={gym ? '/quest/icons/icon-dumbbell.svg' : '/quest/icons/icon-run.svg'} alt="" width={48} height={48} />
      <div>
        <span className="q-kicker">{gym ? 'GYM WORKOUT' : optional ? 'OPTIONAL · ANYWHERE' : 'NO-EXCUSE · ANYWHERE'}</span>
        {w.data ? <CardBody w={w.data} gym={gym} /> : <p className="q-tmeta">{w.isError ? "This session couldn't be loaded." : 'Loading…'}</p>}
      </div>
    </Link>
  );
}

export function CardBody({ w, gym }: { w: WorkoutDetail; gym: boolean }) {
  return (
    <>
      <h2>{w.name}</h2>
      <p className="q-tmeta">About {minutes(w)} min{!gym && ` · ${w.rounds} rounds · No equipment`}</p>
      <ul className="q-tlist">
        {w.exercises.slice(0, 5).map((e) => (
          <li key={e.exerciseId}><span>{e.name}</span><b>{gym ? `${e.sets}×${e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}` : `${e.workS} s`}</b></li>
        ))}
        {w.exercises.length > 5 && <li><span>+{w.exercises.length - 5} more</span></li>}
      </ul>
      <div className="q-trow">
        <span className={`q-state${w.status === 'done' ? ' good' : ''}`}>{w.status === 'done' ? 'Done' : w.status === 'missed' ? 'Skipped' : 'Not logged'}</span>
        <span className="q-tcta">{gym ? 'Open the workout →' : 'Open the session →'}</span>
      </div>
    </>
  );
}
