// Owned by plan. Onboarding (docs/prototype/onboarding.html): one question per screen, a 4-stage progress bar, a fixed
// Back · Next bar, then "building your plan" while the engine computes it, then the results. Answers are kept in
// localStorage (szob-) so a reload doesn't lose them.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../../app/api';
import { useCurrentUser } from '../../../app/session';
import { errorText, useOnboard, usePlanStatus } from '../api';
import { restore, toInput, type Answers } from './answers';
import { QUESTIONS, STAGES } from './questions';
import { BuildingPlan, Results, SignedOut } from './Results';

const KEY = 'szob-';
const load = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(KEY + k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const keep = (k: string, v: unknown) => {
  try {
    localStorage.setItem(KEY + k, JSON.stringify(v));
  } catch { /* private mode: answers only live in memory */ }
};

export function OnboardingPage() {
  const [a, setA] = useState<Answers>(() => restore(load('a', null)));
  const [i, setI] = useState(() => Math.min(Math.max(0, load('i', 0)), QUESTIONS.length - 1));
  const [err, setErr] = useState('');
  const [building, setBuilding] = useState(false);
  const [shown, setShown] = useState(false);
  const onShown = useCallback(() => setShown(true), []);
  const onboard = useOnboard();
  const status = usePlanStatus();
  const me = useCurrentUser();
  const title = useRef<HTMLHeadingElement>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signedOut = onboard.error instanceof ApiError && onboard.error.status === 401;
  // Checked when the questions open (the plan status needs the session): a browser that didn't keep the sign-in, or a
  // session already gone, is told on question 1, not after the 17th.
  const noSession = status.error instanceof ApiError && status.error.status === 401;
  useEffect(() => { if (noSession) window.scrollTo(0, 0); }, [noSession]);
  // Forget the old session's answers (who is signed in, plan status) so the welcome screen asks again, instead of sending
  // "you" straight back. The answers stay in localStorage: after signing in (or creating the account again), the plan
  // tabs bring the user back here, on the last question, to build it.
  const signIn = () => {
    qc.removeQueries({ queryKey: ['me'] });
    qc.removeQueries({ queryKey: ['plan'] });
    navigate('/welcome');
  };
  const q = QUESTIONS[i]!;
  const blocked = q.gate?.(a) === false;

  useEffect(() => keep('a', a), [a]);
  useEffect(() => keep('i', i), [i]);
  useEffect(() => { document.title = 'Your plan · Stepzero'; }, []);

  const set = (patch: Partial<Answers>) => { setA((x) => ({ ...x, ...patch })); setErr(''); };
  const goTo = (k: number) => {
    setI(k); setErr(''); onboard.reset(); setBuilding(false); setShown(false);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  };
  const next = () => {
    const e = q.check?.(a) ?? '';
    if (e) return setErr(e);
    if (i < QUESTIONS.length - 1) return goTo(i + 1);
    setBuilding(true);
    onboard.mutate(toInput(a, new Date().getFullYear()));
  };
  const startOver = () => {
    if (!window.confirm('Start over? All your answers will be cleared.')) return;
    setA(restore(null)); goTo(0);
  };

  const done = building && shown && onboard.isSuccess;
  return (
    <div id="v-onboarding" data-stage={building ? 3 : q.stage}>
      <header className="ob-top">
        <div className="in">
          <Link to="/" className="logo" aria-label="Stepzero, home"><img src="/quest/ui/logo-pixel.png" alt="" />STEPZERO</Link>
          <button type="button" className="back" onClick={() => goTo(i - 1)} aria-label="Previous question"
            style={i === 0 || building ? { visibility: 'hidden' } : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </button>
          <Stages stage={building ? 3 : q.stage} progress={building ? 1 : stageProgress(i)} />
        </div>
      </header>

      <main id="ob-main">
        {done ? (
          <Results r={onboard.data} a={a} name={me.data?.displayName ?? null} onEdit={goTo} />
        ) : building ? (
          <BuildingPlan name={me.data?.displayName ?? null} ready={onboard.isSuccess} onShown={onShown} error={onboard.isError ? errorText(onboard.error) : null} signedOut={signedOut} onSignIn={signIn}
            onRetry={() => onboard.mutate(toInput(a, new Date().getFullYear()))} onBack={() => goTo(QUESTIONS.length - 1)} />
        ) : (
          <div className={q.hero ? 'split' : undefined}>
            <div className="q">
              {noSession && <SignedOut onSignIn={signIn} />}
              <span className="count">Question {i + 1} of {QUESTIONS.length}</span>
              <h1 ref={title} tabIndex={-1}>{q.title}</h1>
              {q.sub && <p className="sub">{q.sub}</p>}
              {i === 0 && status.data?.onboarded && <p className="note !block">You already have a plan. Finishing these questions again starts a new one.</p>}
              {q.body(a, set)}
              <p role="alert" className="err">{err}</p>
            </div>
            {q.hero && <div className="hero"><img src={q.hero} alt="" /></div>}
          </div>
        )}
      </main>

      {!building && (
        <nav aria-label="Questions" className="ob-foot">
          <div className="in">
            {i > 0 ? <button type="button" className="btn" onClick={() => goTo(i - 1)}>Back</button> : <button type="button" className="btn" onClick={startOver}>Start over</button>}
            <button type="button" className="btn pri" onClick={next} disabled={blocked} aria-disabled={blocked}>{i === QUESTIONS.length - 1 ? 'Build my plan' : 'Next'}</button>
          </div>
        </nav>
      )}
    </div>
  );
}

/** How far into its stage question i is (0–1]. */
function stageProgress(i: number) {
  const st = QUESTIONS[i]!.stage, idx = QUESTIONS.map((q, k) => (q.stage === st ? k : -1)).filter((k) => k >= 0);
  return (idx.indexOf(i) + 1) / (idx.length + (st === 3 ? 1 : 0)); // the plan stage also holds the results
}

function Stages({ stage, progress }: { stage: number; progress: number }) {
  return (
    <div aria-hidden className="ob-stages">
      {STAGES.map((s, k) => (
        <div key={s} className={k === stage ? 'stage on' : 'stage'}>
          <div className="bar"><i style={{ width: `${(k < stage ? 1 : k > stage ? 0 : progress) * 100}%` }} /></div>
          <span>{s}</span>
        </div>
      ))}
    </div>
  );
}
