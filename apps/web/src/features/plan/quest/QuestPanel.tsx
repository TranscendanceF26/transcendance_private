// Owned by plan. Today's quests (Quest Mode, My data): weight, steps, each meal and the training, with the engine's targets
// above. Every number comes from the plan's own data; nothing here invents one.
import { Link } from 'react-router';
import type { Progress } from '@stepzero/contracts';
import { dateKicker, doneCount, planStrip, progressText, questsOf, type MealDay, type TrainingDay } from './quests';
import { QuestLog } from './QuestLog';
import { FatigueCheck } from './CheckIns';

export interface QuestPanelProps {
  today: string; progress: Progress | undefined; meals: MealDay; training: TrainingDay;
  loading: boolean; error: string | null; onRetry: () => void;
  /** Called after a weight or steps log (rewards, next PRs). */
  onLogged?: (kind: 'weight' | 'steps') => void;
}

export function QuestPanel({ today, progress, meals, training, loading, error, onRetry, onLogged }: QuestPanelProps) {
  const head = (pill: string) => (
    <div className="q-board-head">
      <div><span className="q-kicker">{dateKicker(today)}</span><h2>Today's quests</h2></div>
      <span className="q-pill" aria-live="polite">{pill}</span>
    </div>
  );
  if (!progress) {
    return (
      <div className="q-board">
        {head('– / – DONE')}
        {error
          ? <><p className="q-error" role="alert">We could not read today's plan. Your logs are safe.</p><button type="button" className="q-btn" onClick={onRetry}>Try again</button></>
          : loading ? <p className="q-sub" role="status">Loading your day…</p> : null}
      </div>
    );
  }
  const quests = questsOf(today, progress, meals, training);
  const { done, of } = doneCount(quests);
  const strip = planStrip(today, progress, training);
  const noPlan = progress.now === null;
  return (
    <div className="q-board">
      {head(progressText(quests))}
      {of > 0 && done === of && (
        <div className="g-banner" role="status">
          <span className="q-event-icon" aria-hidden="true">✓</span>
          <div><b>DAY COMPLETE</b><p>All quests done. Weigh in again tomorrow.</p></div>
        </div>
      )}
      <div className="q-plan">
        <span className="q-kicker">TODAY'S PLAN</span>
        <span id="daily-targets">{noPlan ? 'Your plan starts Monday' : <><strong>{strip.kcal}</strong> · {strip.steps} · {strip.session}</>}</span>
        {noPlan && <Link className="q-btn" to="/onboarding">Review my answers</Link>}
        {!noPlan && strip.note && <p>{strip.note}</p>}
      </div>
      <div id="daily-rows">
        {quests.map((q) => (
          <div className="q-quest" key={q.kind} data-quest={q.kind}>
            <div><h3>{q.title}</h3><p>{q.text}</p></div>
            <span className={`q-state${q.done ? ' good' : ''}`}>{q.state}</span>
            {q.kind === 'weight' || q.kind === 'steps'
              ? <QuestLog kind={q.kind} today={today} logged={q.done} onLogged={() => onLogged?.(q.kind as 'weight' | 'steps')} />
              : <Link className="q-btn" to={q.href!}>{q.cta}</Link>}
          </div>
        ))}
        <FatigueCheck p={progress} today={today} />
      </div>
    </div>
  );
}
