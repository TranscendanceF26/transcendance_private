// Owned by plan. "Building your plan" while the engine works, then the results page with the engine's real numbers:
// targets (hidden after an eating-disorder answer), the journey, the training week, the first week of dinners, the basket.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { OnboardingResult } from '@stepzero/contracts';
import { Logo } from '../../../app/Logo';
import { Button, WEEKDAYS } from '../../../ui/controls';
import type { Answers } from './answers';

const STEPS = ['Estimating the calories you burn', 'Choosing your training split', 'Picking dinners you will like', 'Sharing ingredients to shrink the basket', 'Your plan is ready'];
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const eur = (n: number) => `€${n.toFixed(n % 1 ? 2 : 0)}`;
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function BuildingPlan({ name, ready, error, onShown, onRetry, onBack }: {
  name: string | null; ready: boolean; error: string | null; onShown: () => void; onRetry: () => void; onBack: () => void;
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
    <div className="mx-auto mt-[6vh] max-w-155">
      <span className="label">One moment</span>
      <h1 tabIndex={-1} className="display mt-2 text-[clamp(28px,4.4vw,50px)] leading-none">Building your plan{name ? `, ${name}` : ''}</h1>
      <ol className="mt-7.5" aria-live="polite">
        {STEPS.map((s, j) => {
          const on = j < k || (j === k && j === STEPS.length - 1 && ready);
          const going = j === k && !on && !error;
          return (
            <li key={s} className={`grid grid-cols-[30px_minmax(0,1fr)] gap-3 border-b border-line py-3 transition-colors ${on || going ? 'text-ink' : 'text-muted'}`}>
              <i className={`grid size-5.5 place-items-center rounded-full border-2 text-xs not-italic ${on ? 'border-ink bg-ink text-ground' : going ? 'animate-spin border-ink border-r-transparent' : 'border-surface-3'}`}>{on ? '✓' : ''}</i>
              <span>{s}</span>
            </li>
          );
        })}
      </ol>
      {error && (
        <div role="alert" className="mt-6 border-l-[3px] border-warn bg-surface p-4 text-sm">
          <b className="block font-semibold uppercase">Your plan couldn't be built</b>
          <p className="mt-1">{error}</p>
          <div className="mt-3 flex flex-wrap gap-2.5"><Button primary onClick={onRetry}>Try again</Button><Button onClick={onBack}>Back to the questions</Button></div>
        </div>
      )}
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
    navigate('/trainings');
  };
  return (
    <>
      <div className="mb-6.5"><Logo className="h-24" /></div>
      <span className="label block">Your plan</span>
      <h1 tabIndex={-1} className="display mt-2 text-[clamp(28px,4.4vw,50px)] leading-none">Ready{name ? `, ${name}` : ''}.</h1>
      <p className="mt-3.5 max-w-155 text-muted">Your plan starts today. Every morning: weigh in, log your steps, follow the day. The plan adapts from there.</p>

      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-3.5">
          <section className="bg-surface p-5" aria-labelledby="r-targets">
            <h2 id="r-targets" className="display text-[clamp(18px,2vw,22px)]">Daily targets</h2>
            {r.showNumbers ? (
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
                <Kpi big={fmt(r.targets.kcal)} text="kcal a day to start (your estimated maintenance)" />
                <Kpi big={`${r.targets.proteinG} g`} text={`protein · fat ${r.targets.fatG} g · carbs ${r.targets.carbsG} g`} />
                <Kpi big={fmt(r.stepCap)} text="steps a day, as a weekly average" />
              </div>
            ) : (
              <p className="mt-2.5 text-sm">No calorie numbers, as you asked. Your meals are already portioned for you: just follow the grams. Your step goal: <b className="font-semibold">{fmt(r.stepCap)} a day</b>, as a weekly average.</p>
            )}
            <p className="mt-3 text-sm text-muted">
              {r.showNumbers
                ? `Phase 1 lasts 2–3 weeks: we add 200 kcal each time your weight holds, to find the most you can eat without gaining.${r.journey.length > 2 && a.goal !== 'muscle' ? ' Then fat loss starts from there.' : ''}`
                : 'Phase 1 finds how much food keeps your weight steady. Then the plan stays there: no deficit.'}
            </p>
            {r.showNumbers && <p className="mt-2 text-xs text-muted">Estimates, not medical advice. Your calories never go below your safe minimum. If something feels wrong, talk to a professional.</p>}
            <ol className="mt-3.5 grid grid-cols-2 gap-1 sm:grid-cols-4" aria-label="Your journey">
              {r.journey.map((j, k) => (
                <li key={`${j.phase}-${k}`} className={`p-2.5 text-[13px] ${k === 0 ? 'bg-ink text-ground' : 'bg-surface-2'}`} aria-current={k === 0 ? 'step' : undefined}>
                  <b className="display block text-[13px]">{j.title}</b>{j.text}
                </li>
              ))}
            </ol>
          </section>

          <section className="bg-surface p-5" aria-labelledby="r-train">
            <h2 id="r-train" className="display text-[clamp(18px,2vw,22px)]">Your training week</h2>
            <p className="mt-2 text-sm text-muted">
              {a.days.length} sessions of {a.sessionMin} minutes
              {a.priorities.length ? ` · priority: ${a.priorities.map((p) => MUSCLE[p]).join(', ')}` : ''}
              {a.pain.length ? ` · exercises adapted for: ${a.pain.map((p) => PAIN[p]).join(', ')}` : ''}
            </p>
            <ol className="mt-3.5 grid grid-cols-4 gap-1 md:grid-cols-7">
              {WEEKDAYS.map((d, k) => {
                const name = training.get((k + 1) % 7);
                return (
                  <li key={d} className={`min-h-19.5 px-1.5 py-2.5 text-xs ${name ? 'bg-ink text-ground' : 'bg-surface-2'}`}>
                    <b className="display mb-1.5 block text-xs">{d}</b>{name ? <>{name}<br />{a.sessionMin} min</> : 'Rest · walk'}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="bg-surface p-5" aria-labelledby="r-food">
            <h2 id="r-food" className="display text-[clamp(18px,2vw,22px)]">Your first week of dinners</h2>
            <p className="mt-2 text-sm text-muted">{a.batchCook ? "Cook once, eat twice: each dinner is also the next day's lunch." : 'A fresh recipe every day.'} Grams are calculated for your targets.</p>
            <ol className="mt-3.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-7">
              {WEEKDAYS.map((d, k) => (
                <li key={d} className="min-h-19.5 bg-surface-2 p-2.5 text-xs leading-snug"><b className="display mb-1 block text-xs">{d}</b>{dinnersByDay.get(k) ?? '–'}</li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="bg-surface p-5 lg:sticky lg:top-24" aria-label="Summary">
          <h2 className="display text-[clamp(18px,2vw,22px)]">Your week</h2>
          <ul className="my-3">
            <Row k="Workouts" v={`${a.days.length} × ${a.sessionMin} min`} />
            <Row k="Meals planned" v={`${a.meals} a day · ${people} ${people > 1 ? 'people' : 'person'}`} />
            <Row k="Estimated basket" v={eur(r.basketEur)} />
            <Row k="Your budget" v={`${eur(r.budgetEur)}${r.basketEur <= r.budgetEur ? ' ✓' : ''}`} ok={r.basketEur <= r.budgetEur} />
            <Row k="Shopping" v={{ drive: 'Carrefour Drive', delivery: 'Home delivery', self: 'Shopping list' }[a.shop ?? 'self']} />
          </ul>
          <Button primary className="w-full" onClick={finish}>Open my first day</Button>
          <p className="mt-3 text-sm text-muted">Change an answer:</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {([['Goal', 0], ['Body', 1], ['Days', 5], ['Food', 9], ['Dinners', 12], ['Budget', 15]] as const).map(([t, q]) => (
              <button key={t} type="button" onClick={() => onEdit(q)} className="border border-line px-2.5 py-1.5 text-[13px] hover:border-ink">{t}</button>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}

const MUSCLE: Record<string, string> = { chest: 'chest', back: 'back', shoulders: 'shoulders', arms: 'arms', glutes: 'glutes', quads: 'front of thighs', hams: 'back of thighs', calves: 'calves', abs: 'abs' };
const PAIN: Record<string, string> = { knee: 'knees', back: 'lower back', shoulder: 'shoulders', wrist: 'wrists', neck: 'neck', hip: 'hips' };

const Kpi = ({ big, text }: { big: string; text: string }) => (
  <div className="bg-surface-2 p-3.5"><b className="display block text-[clamp(22px,2.6vw,30px)]">{big}</b><span className="text-[13px] text-muted">{text}</span></div>
);
const Row = ({ k, v, ok }: { k: string; v: string; ok?: boolean }) => (
  <li className="flex justify-between gap-2.5 border-b border-line py-2.5 text-[15px]"><span>{k}</span><b className={`font-semibold ${ok ? 'text-[#7be38a]' : ''}`}>{v}</b></li>
);
