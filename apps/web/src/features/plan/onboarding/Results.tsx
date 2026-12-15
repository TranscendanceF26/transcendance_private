// Owned by plan. "Building your plan" while the engine works, then the results page with the engine's real numbers:
// targets, the journey, the training week, the first week of dinners, the basket. One version for everyone.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { OnboardingResult } from '@stepzero/contracts';
import { WEEKDAYS } from '../../../ui/controls';
import type { Answers } from './answers';

const STEPS = ['Estimating the calories you burn', 'Choosing your training split', 'Picking dinners you will like', 'Sharing ingredients to shrink the basket', 'Your plan is ready'];
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const eur = (n: number) => `€${n.toFixed(n % 1 ? 2 : 0)}`;
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function BuildingPlan({ name, ready, error, signedOut = false, onShown, onRetry, onBack, onSignIn }: {
  name: string | null; ready: boolean; error: string | null;
  /** The API answered 401: the session ended (signed out elsewhere, or the server lost it). Retrying can't work; signing in can. */
  signedOut?: boolean;
  onShown: () => void; onRetry: () => void; onBack: () => void; onSignIn?: () => void;
}) {
  const [k, setK] = useState(0);
  const step = reduced() ? 150 : 650;
  // The last line waits for the engine's answer; the results open once both are done.
  useEffect(() => {
    if (error) return;
    if (k < STEPS.length - 1) { const t = setTimeout(() => setK(k + 1), step); return () => clearTimeout(t); }
    if (ready) { const t = setTimeout(onShown, 300); return () => clearTimeout(t); }
  }, [k, ready, error, step, onShown]);
  return (
    <div className="build">
      <span className="q-kicker">ONE MOMENT</span>
      <h1 tabIndex={-1}>Building your plan{name ? `, ${name}` : ''}</h1>
      <ol aria-live="polite">
        {STEPS.map((s, j) => {
          const on = j < k || (j === k && j === STEPS.length - 1 && ready);
          const going = j === k && !on && !error;
          return <li key={s} className={on ? 'on' : going ? 'go' : undefined}><i aria-hidden>{on ? '✓' : ''}</i><span>{s}</span></li>;
        })}
      </ol>
      {error && signedOut && <SignedOut onSignIn={onSignIn} onBack={onBack} />}
      {error && !signedOut && (
        <div role="alert" className="q-plan mt-6 !block !border-l-[#ff8f7a]">
          <span className="q-kicker">YOUR PLAN COULDN'T BE BUILT</span>
          <p className="mt-1 text-sm">{error}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button type="button" className="q-btn q-primary" onClick={onRetry}>Try again</button>
            <button type="button" className="q-btn" onClick={onBack}>Back to the questions</button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The API answered 401 on the questions or the build: the session ended, or this browser never kept the sign-in cookie
 * (cookies blocked for the site). Retrying can't work; signing in can, and the answers wait on this device.
 */
export function SignedOut({ onSignIn, onBack }: { onSignIn?: () => void; onBack?: () => void }) {
  return (
    <div role="alert" className="q-plan mt-6 !block !border-l-[#ff8f7a]">
      <span className="q-kicker">YOU'RE SIGNED OUT</span>
      <p className="mt-1 text-sm">Your session ended, or this browser didn't keep your sign-in. Sign in again: your answers are kept on this device.</p>
      <p className="mt-1 text-sm">If it happens again right after signing in, your browser is blocking cookies for this site: allow them, then sign in again.</p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className="q-btn q-primary" onClick={onSignIn}>Sign in again</button>
        {onBack && <button type="button" className="q-btn" onClick={onBack}>Back to the questions</button>}
      </div>
    </div>
  );
}

export function Results({ r, a, name, onEdit }: { r: OnboardingResult; a: Answers; name: string | null; onEdit: (question: number) => void }) {
  const navigate = useNavigate();
  const people = a.adults + a.kids;
  const training = new Map(r.trainingWeek.days.filter((d) => !d.rest).map((d) => [new Date(`${d.date}T00:00:00Z`).getUTCDay(), d.name]));
  const dinnersByDay = new Map(r.dinners.map((d) => [(new Date(`${d.date}T00:00:00Z`).getUTCDay() + 6) % 7, d.name]));
  const finish = () => {
    for (const k of ['a', 'i']) localStorage.removeItem(`szob-${k}`);
    navigate('/data');
  };
  return (
    <>
      <span className="q-kicker">YOUR PLAN</span>
      <div className="q"><h1 tabIndex={-1} className="mt-2">Ready{name ? `, ${name}` : ''}.</h1></div>
      <p className="sub">Your plan starts today. Every morning: weigh in, log your steps, follow the day. The plan adapts from there.</p>

      <div className="plan">
        <div>
          <section className="box" aria-labelledby="r-targets">
            <h2 id="r-targets">Daily targets</h2>
            <div className="kpis">
              <Kpi big={fmt(r.targets.kcal)} text="kcal a day to start (your estimated maintenance)" />
              <Kpi big={`${r.targets.proteinG} g`} text={`protein · fat ${r.targets.fatG} g · carbs ${r.targets.carbsG} g`} />
              <Kpi big={fmt(r.stepCap)} text="steps a day, as a weekly average" />
            </div>
            <p className="mute small mt-3">
              Phase 1 lasts 2–3 weeks: we add 200 kcal each time your weight holds, to find the most you can eat without gaining.
              {r.journey.length > 2 && a.goal !== 'muscle' ? ' Then fat loss starts from there.' : ''}
            </p>
            <p className="mute mt-2 text-xs">Estimates, not medical advice. Your calories never go below your safe minimum. If something feels wrong, talk to a professional.</p>
            <ol className="journey" aria-label="Your journey">
              {r.journey.map((j, k) => (
                <li key={`${j.phase}-${k}`} className={k === 0 ? 'now' : undefined} aria-current={k === 0 ? 'step' : undefined}><b>{j.title}</b>{j.text}</li>
              ))}
            </ol>
          </section>

          <section className="box" aria-labelledby="r-train">
            <h2 id="r-train">Your training week</h2>
            <p className="mute small mt-2">
              {a.days.length} sessions of {a.sessionMin} minutes
              {a.priorities.length ? ` · priority: ${a.priorities.map((p) => MUSCLE[p]).join(', ')}` : ''}
              {a.pain.length ? ` · exercises adapted for: ${a.pain.map((p) => PAIN[p]).join(', ')}` : ''}
            </p>
            <ol className="wk">
              {WEEKDAYS.map((d, k) => {
                const name = training.get((k + 1) % 7);
                return <li key={d} className={name ? 'tr' : undefined}><b>{d}</b>{name ? <>{name}<br />{a.sessionMin} min</> : 'Rest · walk'}</li>;
              })}
            </ol>
          </section>

          <section className="box" aria-labelledby="r-food">
            <h2 id="r-food">Your first week of dinners</h2>
            <p className="mute small mt-2">{a.batchCook ? "Cook once, eat twice: each dinner is also the next day's lunch." : 'A fresh recipe every day.'} Grams are calculated for your targets.</p>
            <ol className="wk">
              {WEEKDAYS.map((d, k) => <li key={d}><b>{d}</b>{dinnersByDay.get(k) ?? '–'}</li>)}
            </ol>
          </section>
        </div>

        <aside className="box side" aria-label="Summary">
          <h2>Your week</h2>
          <ul>
            <Row k="Workouts" v={`${a.days.length} × ${a.sessionMin} min`} />
            <Row k="Meals planned" v={`${a.meals} a day · ${people} ${people > 1 ? 'people' : 'person'}`} />
            <Row k="Estimated basket" v={eur(r.basketEur)} />
            <Row k="Your budget" v={`${eur(r.budgetEur)}${r.basketEur <= r.budgetEur ? ' ✓' : ''}`} ok={r.basketEur <= r.budgetEur} />
            <Row k="Shopping" v={{ drive: 'Carrefour Drive', delivery: 'Home delivery', self: 'Shopping list' }[a.shop ?? 'self']} />
          </ul>
          <button type="button" className="btn pri" onClick={finish}>Open my first day</button>
          <p className="mute small mt-3">Change an answer:</p>
          <div className="edit">
            {([['Goal', 0], ['Body', 1], ['Days', 5], ['Food', 9], ['Dinners', 12], ['Budget', 15]] as const).map(([t, q]) => (
              <button key={t} type="button" onClick={() => onEdit(q)}>{t}</button>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}

const MUSCLE: Record<string, string> = { chest: 'chest', back: 'back', shoulders: 'shoulders', arms: 'arms', glutes: 'glutes', quads: 'front of thighs', hams: 'back of thighs', calves: 'calves', abs: 'abs' };
const PAIN: Record<string, string> = { knee: 'knees', back: 'lower back', shoulder: 'shoulders', wrist: 'wrists', neck: 'neck', hip: 'hips' };

const Kpi = ({ big, text }: { big: string; text: string }) => <div className="kpi"><b>{big}</b><span>{text}</span></div>;
const Row = ({ k, v, ok }: { k: string; v: string; ok?: boolean }) => <li><span>{k}</span><b className={ok ? 'ok' : undefined}>{v}</b></li>;
