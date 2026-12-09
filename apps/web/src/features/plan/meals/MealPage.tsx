// Owned by plan. One meal (docs/prototype/index.html, openRecipe): the recipe with the grams the engine set for the
// user, nutrition and allergens, swaps that fit their diet, the steps, then eaten / skipped and stars.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { MealDetail, MealSlot } from '@stepzero/contracts';
import { Button } from '../../../ui/controls';
import { CoachButton } from '../coach/CoachDrawer';
import { mealRef } from '../coach/format';
import { errorText } from '../api';
import { addDays, dayLabel, isoDay } from '../trainings/format';
import { useMarkMeal, useMeal, useRate, useSwap } from './api';
import { kcal, mealImage, qty, SLOT_LABEL, stepParts } from './format';

const SLOTS = ['breakfast', 'lunch', 'dinner'] as const;
const SWAP_LABEL: Record<string, string> = { protein: 'Protein', carb: 'Carbs', veg: 'Vegetables', fruit: 'Fruit', topping: 'Topping' };

export function MealPage() {
  const { date = '', slot: s = '' } = useParams();
  const slot = (SLOTS as readonly string[]).includes(s) ? (s as MealSlot) : null;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && slot !== null;
  const m = useMeal(date, slot ?? 'dinner', valid);
  useEffect(() => { document.title = `${m.data?.name ?? 'Meal'} · Stepzero`; }, [m.data?.name]);
  return (
    <>
      <Link to={`/meals?day=${date}`} className="label inline-block py-2 hover:text-ink">‹ My meals / {valid ? `${dayLabel(date)} / ${SLOT_LABEL[slot!]}` : ''}</Link>
      {!valid ? <p className="mt-6">This meal doesn't exist. <Link to="/meals" className="underline">Back to My meals</Link></p>
        : m.isError ? <p role="alert" className="mt-6 text-warn">{errorText(m.error)}</p>
          : !m.data ? <p className="mt-6 text-muted">Loading…</p>
            : <Recipe m={m.data} />}
    </>
  );
}

function DishPhoto({ m }: { m: MealDetail }) {
  const src = mealImage(m.recipeId);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img src={src} alt={`${m.name}, as it will look on your plate`} width={800} height={600} onError={() => setFailed(true)} className="aspect-[16/9] w-full border-b border-line object-cover" />;
}

function Recipe({ m }: { m: MealDetail }) {
  const allergens = [...new Set(m.ingredients.flatMap((i) => i.allergens))];
  return (
    <>
      <div className="relative mt-2 overflow-hidden border border-line bg-surface">
        <DishPhoto m={m} />
        <div className="relative px-5 py-8">
        <span aria-hidden className="display pointer-events-none absolute -right-2 -top-4 select-none text-8xl text-transparent [-webkit-text-stroke:1px_var(--color-line)]">{SLOT_LABEL[m.slot].toUpperCase()}</span>
        <span className="label relative">{SLOT_LABEL[m.slot]} · {dayLabel(m.date)}</span>
        <h1 tabIndex={-1} className="display relative mt-2 text-[clamp(26px,4vw,44px)] leading-none">{m.name}</h1>
        {m.subtitle && <p className="relative mt-2.5 text-lg text-muted">{m.subtitle}</p>}
        <dl className="relative mt-5 flex flex-wrap gap-2">
          <Tag k="Time" v={`${m.minutes} min`} />
          {m.showNumbers && <><Tag k="kcal" v={kcal(m.nutrition.kcal)} /><Tag k="protein" v={`${m.nutrition.proteinG} g`} /></>}
        </dl>
        <div className="relative mt-4"><CoachButton thread="meal" refId={mealRef(m.date, m.slot)} about={`${m.name} · ${SLOT_LABEL[m.slot]}, ${dayLabel(m.date)}`} /></div>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="box-title">
          <h2 id="box-title" className="display text-xl">In your box</h2>
          <p className="mt-2 text-sm text-muted">
            {m.showNumbers ? `Weighed for you: ${Math.round(m.share * 100)}% of your day's calories. ` : 'Weighed for you. '}Weigh each one raw on your kitchen scale.
          </p>
          <ul className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {m.ingredients.map((i) => (
              <li key={i.ingredientId} className="bg-surface p-3"><b className="display block text-lg tabular-nums">{qty(i.grams, /oil/i.test(i.name))}</b><span className="text-sm">{i.name}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">From your cupboard: salt, pepper, spices.</p>
          {m.swaps.length > 0 && <Swaps m={m} />}
        </section>
        <aside className="grid gap-4 bg-surface p-5 text-sm">
          {m.utensils.length > 0 && <div><h3 className="label">Utensils</h3><ul className="mt-2">{m.utensils.map((u) => <li key={u} className="border-b border-line py-1.5">{u}</li>)}</ul></div>}
          {m.showNumbers && (
            <div><h3 className="label">Nutrition per portion</h3>
              <ul className="mt-2">
                {([['Energy', `${kcal(m.nutrition.kcal)} kcal`], ['Protein', `${m.nutrition.proteinG} g`], ['Carbohydrates', `${m.nutrition.carbsG} g`], ['Fat', `${m.nutrition.fatG} g`]] as const).map(([k, v]) => (
                  <li key={k} className="flex justify-between border-b border-line py-1.5"><span>{k}</span><b className="font-semibold">{v}</b></li>
                ))}
              </ul>
            </div>
          )}
          <div><h3 className="label">Allergens</h3><p className="mt-2">{allergens.length ? allergens.join(', ') : 'None of the 14 main allergens'}</p></div>
        </aside>
      </div>

      <section className="mt-6" aria-labelledby="cook-title">
        <h2 id="cook-title" className="display text-xl">Cook it</h2>
        <ol className="mt-3 grid gap-2">
          {m.steps.map((st, k) => (
            <li key={k} className="grid grid-cols-[32px_minmax(0,1fr)] gap-3 bg-surface p-3.5">
              <span className="display grid size-8 place-items-center bg-ink text-ground">{k + 1}</span>
              <span className="self-center">{stepParts(st).map((p, j) => (p.bold ? <b key={j} className="font-semibold">{p.text}</b> : <span key={j}>{p.text}</span>))}</span>
            </li>
          ))}
        </ol>
      </section>

      <AfterMeal m={m} />
    </>
  );
}

const Tag = ({ k, v }: { k: string; v: string }) => (
  <div className="border border-line bg-ground px-3 py-2"><dt className="sr-only">{k}</dt><dd><b className="display block">{v}</b><span className="text-xs text-muted">{k}</span></dd></div>
);

function Swaps({ m }: { m: MealDetail }) {
  const swap = useSwap();
  return (
    <div className="mt-5 bg-surface p-4">
      <h3 className="label">Swap an ingredient</h3>
      <p className="mt-1 text-sm text-muted">Only what fits your diet and allergies. The grams are re-weighed for you.</p>
      {m.swaps.map((s) => (
        <div key={s.key} className="mt-3.5 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Swap the ${SWAP_LABEL[s.key] ?? s.key}`}>
          <span className="w-full text-xs font-semibold uppercase text-muted">{SWAP_LABEL[s.key] ?? s.key}</span>
          {s.options.map((o) => (
            <button key={o.ingredientId} type="button" aria-pressed={o.ingredientId === s.current} disabled={swap.isPending || o.ingredientId === s.current}
              onClick={() => swap.mutate({ date: m.date, slot: m.slot, swap: s.key, ingredientId: o.ingredientId })}
              className={`border px-3 py-1.5 text-sm ${o.ingredientId === s.current ? 'border-ink bg-ink text-ground' : 'border-line hover:border-ink'}`}>{o.name}</button>
          ))}
        </div>
      ))}
      {swap.data && !swap.data.applied && <p role="alert" className="mt-2 text-sm text-warn">{swap.data.reason}</p>}
      {swap.isError && <p role="alert" className="mt-2 text-sm text-warn">{errorText(swap.error)}</p>}
    </div>
  );
}

function AfterMeal({ m }: { m: MealDetail }) {
  const mark = useMarkMeal(), rate = useRate();
  const [why, setWhy] = useState(false);
  const can = m.date <= isoDay();
  const soon = m.date === addDays(isoDay(), 1) ? 'tomorrow' : dayLabel(m.date);
  return (
    <section className="mt-6 grid gap-3.5 bg-surface p-5 md:grid-cols-2" aria-label="After the meal">
      <div>
        <h3 className="label">Did you eat it?</h3>
        {!can ? <p className="mt-2 text-sm text-muted">You can mark it {soon}.</p> : (
          <>
            <p className="mt-2 text-sm">{m.eaten ? 'Eaten ✓' : m.eaten === false ? `Skipped${m.note ? `: ${m.note}` : ''}` : 'Not marked yet.'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button primary={!m.eaten} disabled={mark.isPending} onClick={() => mark.mutate({ date: m.date, slot: m.slot, eaten: true })}>Eaten</Button>
              <Button disabled={mark.isPending} onClick={() => setWhy(!why)}>Skipped</Button>
            </div>
            {why && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Why did you skip it?">
                {['Ate out', 'Not hungry', 'No time to cook', 'Missing ingredients', "Didn't like it"].map((r) => (
                  <button key={r} type="button" onClick={() => { mark.mutate({ date: m.date, slot: m.slot, eaten: false, reason: r }); setWhy(false); }}
                    className="border border-line px-3 py-1.5 text-sm hover:border-ink">{r}</button>
                ))}
              </div>
            )}
            {mark.isError && <p role="alert" className="mt-2 text-sm text-warn">{errorText(mark.error)}</p>}
          </>
        )}
      </div>
      <div>
        <h3 className="label" id="stars-label">Your rating</h3>
        <p className="mt-2 text-sm text-muted">1 star: never again. 5 stars: more often.</p>
        <div className="mt-3 flex gap-1" role="radiogroup" aria-labelledby="stars-label">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={m.stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} disabled={rate.isPending}
              onClick={() => rate.mutate({ recipeId: m.recipeId, stars: n })}
              className={`grid size-11 place-items-center border text-lg ${(m.stars ?? 0) >= n ? 'border-ink bg-ink text-ground' : 'border-line hover:border-ink'}`}>★</button>
          ))}
        </div>
      </div>
    </section>
  );
}
