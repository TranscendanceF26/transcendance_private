// Owned by plan. My meals (docs/prototype/index.html, rMeals): this week or next week, a day strip, the day's meal
// boxes (grams set by the engine), the weekly basket. Next week stays empty until the user plans it: in Claude
// (their own subscription, through the MCP) or with the free quick plan.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { MealsWeek } from '@stepzero/contracts';
import { Button } from '../../ui/controls';
import { PageTitle } from '../../ui/PageTitle';
import { errorText } from './api';
import { useClearWeek, useMealsWeek, useQuickPlan, useShoppingList } from './meals/api';
import { ClosedBox, prefersReducedMotion, Unbox, type Opening } from './meals/MealBox';
import { basketLine, eur, kcal, mealImage, PLAN_PROMPT, qty, SLOT_LABEL } from './meals/format';
import { addDays, dayLabel, isoDay, mondayOf } from './trainings/format';

export function MealsPage() {
  const [params, setParams] = useSearchParams();
  const today = isoDay(), thisWeek = mondayOf(today), nextWeek = addDays(thisWeek, 7);
  const asked = params.get('day') ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= addDays(nextWeek, 6) ? asked : today;
  const monday = mondayOf(day);
  const week = useMealsWeek(monday);
  const pick = (d: string) => setParams({ day: d }, { replace: true });
  const w = week.data, info = w?.days.find((d) => d.date === day);
  const isNext = monday === nextWeek;
  const nav = useNavigate();
  const [opening, setOpening] = useState<Opening | null>(null);
  useEffect(() => { document.title = 'My meals · Stepzero'; }, []);
  return (
    <>
      <PageTitle title="My meals" word="EAT" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="label">{isNext ? `Next week · ${dayLabel(day)}` : dayLabel(day)}</span>
          <h2 className="display mt-1.5 text-[clamp(24px,3.4vw,36px)] leading-none">{isNext && !w?.planned ? 'Next week' : day === today ? "Today's meals" : `${dayLabel(day)}`}</h2>
          {w?.showNumbers && <p className="mt-2 text-sm text-muted">{kcal(w.daily.kcal)} kcal · {w.daily.proteinG} g protein a day</p>}
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => pick(addDays(monday, -7))} className="border border-line px-3 py-2 text-sm hover:border-ink">‹ Previous week</button>
          {monday !== thisWeek && <button type="button" onClick={() => pick(today)} className="border border-line px-3 py-2 text-sm hover:border-ink">This week</button>}
          <button type="button" disabled={isNext} title={isNext ? 'Plans open one week ahead.' : undefined} onClick={() => pick(nextWeek)}
            className="border border-line px-3 py-2 text-sm hover:border-ink disabled:opacity-40 disabled:hover:border-line">Next week ›</button>
        </div>
      </div>

      {week.isError && <p role="alert" className="mt-6 text-warn">{errorText(week.error)}</p>}
      {w && (
        <>
          <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="Week">
            {w.days.map((d) => {
              const on = d.date === day, eaten = d.meals.filter((m) => m.eaten).length;
              return (
                <li key={d.date}>
                  <button type="button" onClick={() => pick(d.date)} aria-pressed={on} aria-current={d.date === today ? 'date' : undefined}
                    aria-label={`${dayLabel(d.date)}${d.meals.length ? `: ${eaten} of ${d.meals.length} meals eaten` : ''}`}
                    className={`flex w-full flex-col items-center gap-0.5 border px-1 py-2 text-xs ${on ? 'border-ink bg-ink text-ground' : 'border-line bg-surface hover:border-ink/50'}`}>
                    <span className="font-semibold uppercase">{dayLabel(d.date).slice(0, 3)}</span>
                    <b className="display text-lg leading-none">{Number(d.date.slice(8))}</b>
                    <span aria-hidden className="flex h-4 items-center gap-0.5">
                      {d.meals.map((m) => <i key={m.slot} className={`size-1.5 rounded-full ${m.eaten ? (on ? 'bg-ground' : 'bg-ink') : m.eaten === false ? 'bg-warn' : on ? 'bg-ground/30' : 'bg-surface-3'}`} />)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {w.planned ? (
            <>
              {isNext && <PlannedBanner w={w} />}
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {info?.meals.map((m) => (
                  <Link key={m.slot} to={`/meals/${day}/${m.slot}`} className="group flex flex-col overflow-hidden bg-surface hover:bg-surface-2"
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || prefersReducedMotion()) return;
                      e.preventDefault();
                      setOpening({ date: day, slot: m.slot, recipeId: m.recipeId, name: m.name, day: dayLabel(day), slotLabel: SLOT_LABEL[m.slot] });
                    }}>
                    <CardPhoto recipeId={m.recipeId} name={m.name} day={dayLabel(day)} slot={SLOT_LABEL[m.slot]} eaten={m.eaten} />
                    <div className="flex flex-1 flex-col p-4">
                    <span className="label">{SLOT_LABEL[m.slot]} · {m.minutes} min{m.eaten ? ' · eaten ✓' : m.eaten === false ? ' · skipped' : ''}</span>
                    <h3 className="display mt-1.5 text-lg leading-tight">{m.name}</h3>
                    {m.subtitle && <span className="mt-1 text-sm text-muted">{m.subtitle}</span>}
                    {w.showNumbers && (
                      <span className="mt-3 flex gap-1.5 text-xs">
                        <span className="border border-line px-2 py-1">{kcal(m.kcal)} kcal</span><span className="border border-line px-2 py-1">{m.proteinG} g protein</span>
                      </span>
                    )}
                    </div>
                  </Link>
                ))}
              </div>
              {w.basket && <Basket w={w} />}
              {opening && <Unbox meal={opening} onDone={() => { nav(`/meals/${opening.date}/${opening.slot}`); setOpening(null); }} />}
            </>
          ) : (
            <NotPlanned week={monday} past={monday < thisWeek} />
          )}
        </>
      )}
    </>
  );
}

// The dish as it will look on the plate; the 3D box still opens on click and reveals this same photo.
function CardPhoto({ recipeId, name, day, slot, eaten }: { recipeId: string; name: string; day: string; slot: string; eaten: boolean | null }) {
  const src = mealImage(recipeId);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="p-4 pb-0"><ClosedBox day={day} slot={slot} /></div>;
  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-surface-3">
      <img src={src} alt={name} width={800} height={600} loading="lazy" onError={() => setFailed(true)}
        className={`size-full object-cover transition-transform duration-500 group-hover:scale-105 ${eaten === false ? 'opacity-50 grayscale' : ''}`} />
      <span className="absolute left-3 top-3 bg-ink px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-ground">{slot}</span>
      {eaten && <span className="absolute right-3 top-3 bg-ground px-2 py-1 text-[11px] font-bold uppercase text-ink">Eaten ✓</span>}
    </div>
  );
}

function PlannedBanner({ w }: { w: MealsWeek }) {
  const clear = useClearWeek();
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-ink bg-surface p-3.5 text-sm">
      <span><b className="font-semibold">{w.by === 'claude' ? 'Planned by Claude' : w.by === 'user' ? 'Planned by you' : 'Quick plan by Stepzero'}</b> · grams are set by Stepzero and updated every night until you cook.</span>
      <button type="button" disabled={clear.isPending} onClick={() => window.confirm('Clear next week\'s plan?') && clear.mutate(w.weekStart)} className="border border-line px-3 py-1.5 hover:border-ink">Clear plan</button>
    </div>
  );
}

function NotPlanned({ week, past }: { week: string; past: boolean }) {
  const quick = useQuickPlan();
  const [copied, setCopied] = useState('Copy');
  if (past) return <p className="mt-6 bg-surface p-5 text-muted">No meals were planned that week.</p>;
  const copy = () => navigator.clipboard?.writeText(PLAN_PROMPT).then(() => setCopied('Copied'), () => setCopied('Select it'));
  return (
    <section className="mt-5 bg-surface p-5" aria-labelledby="np-title">
      <span className="label">Next week · {dayLabel(week)} to {dayLabel(addDays(week, 6))}</span>
      <h3 id="np-title" className="display mt-2 text-2xl">Not planned yet</h3>
      <p className="mt-2 max-w-[46em] text-muted">Nothing is made until you ask, so a week you don't plan costs nothing. Choose how to plan it:</p>
      <div className="mt-5 grid gap-3.5 md:grid-cols-2">
        <div className="flex flex-col border border-line p-4">
          <span className="label">Recommended · uses your Claude subscription</span>
          <h4 className="display mt-2 text-lg">Plan it in Claude</h4>
          <p className="mt-2 text-sm text-muted">Claude looks at how this week went (skipped meals, missed workouts, your notes, your weight) and picks next week's recipes. Stepzero then weighs every ingredient.</p>
          <div className="mt-4 flex items-center justify-between gap-2 bg-surface-2 p-3 text-sm"><span>"{PLAN_PROMPT}"</span><button type="button" onClick={copy} className="border border-line px-2.5 py-1 hover:border-ink">{copied}</button></div>
          <Link to="/claude" className="mt-3 self-start text-sm underline-offset-2 hover:underline">Connect Claude</Link>
        </div>
        <div className="flex flex-col border border-line p-4">
          <span className="label">Free · no AI</span>
          <h4 className="display mt-2 text-lg">Quick plan</h4>
          <p className="mt-2 text-sm text-muted">Stepzero picks from its recipes, sharing ingredients across the week and staying under your budget. Instant, but it doesn't read your notes.</p>
          <Button className="mt-auto self-start" disabled={quick.isPending} onClick={() => quick.mutate(week)}>{quick.isPending ? 'Planning…' : 'Plan with Stepzero'}</Button>
          {quick.isError && <p role="alert" className="mt-2 text-sm text-warn">{errorText(quick.error)}</p>}
        </div>
      </div>
    </section>
  );
}

function Basket({ w }: { w: MealsWeek }) {
  const b = w.basket!, over = b.totalEur > b.budgetEur;
  const [open, setOpen] = useState(false);
  const list = useShoppingList(w.weekStart, open);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open && ref.current && !ref.current.open) ref.current.showModal(); }, [open]);
  return (
    <section className="mt-5 grid items-end gap-4 bg-surface p-5 md:grid-cols-[minmax(0,1fr)_auto]" aria-labelledby="b-title">
      <div>
        <h3 id="b-title" className="display text-lg">{w.weekStart === mondayOf(isoDay()) ? "This week's basket" : "Next week's basket"}</h3>
        <p className="mt-2 text-sm text-muted">{basketLine(b, w.batchCook)}</p>
        <div className="mt-3 h-1.5 bg-surface-3" aria-hidden><i className={`block h-full ${over ? 'bg-warn' : 'bg-ink'}`} style={{ width: `${Math.min(100, (b.totalEur / b.budgetEur) * 100)}%` }} /></div>
        <p className="mt-2 text-sm"><b className="font-semibold">{eur(b.totalEur)}</b> estimated for a <b className="font-semibold">€{b.budgetEur}</b> weekly budget{over && <span className="text-warn"> · over budget: swap a dish for a cheaper one</span>}</p>
      </div>
      <div className="flex flex-wrap gap-2"><Button onClick={() => setOpen(true)}>See the list</Button><Link to="/claude" className="inline-flex min-h-12 items-center border border-ink bg-ink px-5 text-sm font-bold uppercase tracking-wide text-ground hover:bg-paper">Order with Claude</Link></div>
      <dialog ref={ref} onClose={() => setOpen(false)} aria-labelledby="sl-title" className="m-auto w-[min(720px,calc(100vw-24px))] border border-line bg-surface p-5 text-ink backdrop:bg-black/75">
        <div className="flex items-start justify-between gap-3"><h2 id="sl-title" className="display text-xl">Shopping list</h2><Button onClick={() => ref.current?.close()}>Close</Button></div>
        <p className="mt-1.5 text-sm text-muted">Week of {dayLabel(w.weekStart)} · {b.meals} meals{b.people > 1 ? ` · ${b.people} portions each` : ''} · estimated prices</p>
        {list.isError && <p role="alert" className="mt-3 text-warn">{errorText(list.error)}</p>}
        {list.data && (
          <div className="mt-3 max-h-[60vh] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-[11px] uppercase text-muted"><th className="py-2 pr-3 font-semibold">Ingredient</th><th className="py-2 pr-3 text-right font-semibold">Needed</th><th className="py-2 pr-3 text-right font-semibold">Buy</th><th className="py-2 text-right font-semibold">€</th></tr></thead>
              <tbody>
                {list.data.items.map((i) => (
                  <tr key={i.name} className="border-t border-line">
                    <td className="py-2 pr-3">{i.name}</td><td className="py-2 pr-3 text-right tabular-nums">{qty(i.grams)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{i.packs} × {qty(i.packG)}</td><td className="py-2 text-right tabular-nums">{i.estEur.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="border-t border-ink"><td className="py-2 font-semibold">Total</td><td /><td /><td className="py-2 text-right font-semibold tabular-nums">{list.data.totalEur.toFixed(2)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </dialog>
    </section>
  );
}
