// Owned by plan. "This week's plan" (Quest Mode, My trainings): the seven days with their session, its type and its state,
// each opening the day (future days: a preview with loads from the latest results). A native <dialog> (useModal).
import { Link } from 'react-router';
import type { TrainingWeek } from '@stepzero/contracts';
import { useModal } from '../../../ui/useModal';
import { dayLabel } from './format';

type Day = TrainingWeek['days'][number];

export const dayState = (d: Day, today: string): { text: string; good: boolean } =>
  d.status === 'done' ? { text: 'Done', good: true }
    : d.status === 'missed' ? { text: 'Missed', good: false }
      : d.rest ? { text: 'Rest day', good: d.date <= today }
        : d.date === today ? { text: 'Not logged', good: false } : { text: d.date < today ? 'Not logged' : 'Planned', good: false };

export function WeekList({ week, today, onPick }: { week: TrainingWeek; today: string; onPick?: () => void }) {
  return (
    <div className="sz-wklist">
      {week.days.map((d) => {
        const s = dayState(d, today), [wd, ...rest] = dayLabel(d.date).split(' ');
        const to = d.rest && !d.type ? (d.date === today ? '/trainings' : `/trainings?day=${d.date}`) : `/trainings/${d.date}/${d.type ?? 'gym'}`;
        return (
          <div key={d.date} className={`sz-wk${d.date === today ? ' today' : ''}`}>
            <span className="d">{wd}<small>{rest.join(' ')}{d.date === today && ' · today'}</small></span>
            <div>
              <b>{d.rest ? 'Recover and walk' : d.name}</b>
              <small>{d.rest ? 'Rest day' : d.type === 'no_excuse' ? 'Home · no equipment' : 'Gym'}</small>
              <span className={`q-state${s.good ? ' good' : ''}`}>{s.text}</span>
            </div>
            <Link className="q-btn" to={to} onClick={onPick}>{d.date > today && !d.rest ? 'Preview' : 'Open'}</Link>
          </div>
        );
      })}
    </div>
  );
}

export function WeekDialog({ open, onClose, week, today, kicker, loading }: { open: boolean; onClose: () => void; week: TrainingWeek | undefined; today: string; kicker: string; loading: boolean }) {
  const m = useModal(open, onClose);
  const done = week?.days.filter((d) => d.status === 'done').length ?? 0, missed = week?.days.filter((d) => d.status === 'missed').length ?? 0;
  return (
    <dialog ref={m.ref} {...m.props} className="q-dialog q-board" aria-labelledby="tweek-h">
      {open && (
        <>
          <div className="sz-wkhead">
            <div><span className="q-kicker">{kicker}</span><h2 id="tweek-h">This week's plan</h2></div>
            <button type="button" className="q-btn" onClick={m.close}>Close</button>
          </div>
          {loading && <p className="q-sub" role="status">Loading your week…</p>}
          {week && (
            <>
              <p className="q-sub">{done} session{done === 1 ? '' : 's'} done{missed ? `, ${missed} missed` : ''}.</p>
              <WeekList week={week} today={today} onPick={m.close} />
              <p className="q-sub mt-2.5">A missed session does not progress: same plan next time. Future days open a preview with loads from your latest results.</p>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
