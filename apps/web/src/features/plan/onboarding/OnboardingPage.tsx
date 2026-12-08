// Owned by plan. Onboarding (docs/prototype/onboarding.html): one question per screen, a 4-stage progress bar, a fixed
// Back · Next bar, then "building your plan" while the engine computes it, then the results. Answers are kept in
// localStorage (szob-) so a reload doesn't lose them.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Logo } from '../../../app/Logo';
import { useCurrentUser } from '../../../app/session';
import { Button } from '../../../ui/controls';
import { errorText, useOnboard, usePlanStatus } from '../api';
import { restore, toInput, type Answers } from './answers';
import { QUESTIONS, STAGES } from './questions';
import { BuildingPlan, Results } from './Results';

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
  const q = QUESTIONS[i]!;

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
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-ground/95">
        <div className="mx-auto grid max-w-295 grid-cols-[44px_minmax(0,1fr)] items-center gap-2.5 px-4 py-3 md:grid-cols-[auto_44px_minmax(0,1fr)] md:gap-4 md:px-[3vw]">
          <Link to="/" aria-label="Stepzero, home" className="hidden md:block"><Logo /></Link>
          <button type="button" onClick={() => goTo(i - 1)} aria-label="Previous question"
            className={`grid size-11 place-items-center ${i === 0 || building ? 'invisible' : ''}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </button>
          <Stages stage={building ? 3 : q.stage} progress={building ? 1 : stageProgress(i)} />
        </div>
      </header>

      <main className="mx-auto max-w-295 px-4 pb-36 pt-[clamp(24px,4vw,48px)] md:px-[3vw]">
        {done ? (
          <Results r={onboard.data} a={a} name={me.data?.displayName ?? null} onEdit={goTo} />
        ) : building ? (
          <BuildingPlan name={me.data?.displayName ?? null} ready={onboard.isSuccess} onShown={onShown} error={onboard.isError ? errorText(onboard.error) : null}
            onRetry={() => onboard.mutate(toInput(a, new Date().getFullYear()))} onBack={() => goTo(QUESTIONS.length - 1)} />
        ) : (
          <div className={q.hero ? 'grid items-start gap-[clamp(24px,4vw,56px)] md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]' : ''}>
            <div>
              <span className="label mb-3 block">Question {i + 1} of {QUESTIONS.length}</span>
              <h1 ref={title} tabIndex={-1} className="display text-balance text-[clamp(28px,4.4vw,50px)] leading-none outline-none">{q.title}</h1>
              {q.sub && <p className="mt-3.5 max-w-155 text-muted">{q.sub}</p>}
              {i === 0 && status.data?.onboarded && <p className="mt-3.5 max-w-155 border-l-[3px] border-warn pl-3 text-sm">You already have a plan. Finishing these questions again starts a new one.</p>}
              {q.body(a, set)}
              <p role="alert" className="mt-3.5 min-h-[1.3em] text-sm text-warn">{err}</p>
            </div>
            {q.hero && <div className="relative order-first aspect-video max-h-55 overflow-hidden bg-black md:order-none md:aspect-[4/5] md:max-h-140"><img src={q.hero} alt="" className="size-full object-cover" /></div>}
          </div>
        )}
      </main>

      {!building && (
        <nav aria-label="Questions" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-ground/95">
          <div className="mx-auto grid max-w-190 grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] gap-3 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
            {i > 0 ? <Button onClick={() => goTo(i - 1)}>Back</Button> : <Button onClick={startOver}>Start over</Button>}
            <Button primary onClick={next}>{i === QUESTIONS.length - 1 ? 'Build my plan' : 'Next'}</Button>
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
    <div aria-hidden className="grid grid-cols-4 gap-2">
      {STAGES.map((s, k) => (
        <div key={s}>
          <div className="relative h-1 bg-surface-3"><i className="absolute inset-y-0 left-0 bg-ink transition-[width] duration-300" style={{ width: `${(k < stage ? 1 : k > stage ? 0 : progress) * 100}%` }} /></div>
          <span className={`mt-1.5 block truncate text-[11px] font-semibold md:text-xs ${k === stage ? 'text-ink' : 'text-muted'}`}>{s}</span>
        </div>
      ))}
    </div>
  );
}
