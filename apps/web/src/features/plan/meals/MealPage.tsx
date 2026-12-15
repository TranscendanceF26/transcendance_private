// Owned by plan. One meal (docs/prototype/index.html, openRecipe): the recipe with the grams the engine set for the
// user, nutrition and allergens, swaps that fit their diet, the steps, then cooked / skipped and stars. Quest Mode: the kitchen room.
// The coach lives on My data only (Hugo's decision), so it's not on this page.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { MealDetail, MealSlot } from '@stepzero/contracts';
import { errorText } from '../api';
import { addDays, dayLabel, isoDay } from '../trainings/format';
import { useMarkMeal, useMeal, useRate, useSwap } from './api';
import { kcal, qty, SLOT_LABEL, stepParts } from './format';
import { useCheer } from '../quest/useRewards';
import { KitchenScene } from './KitchenScene';
import { useFooterOnArt } from '../quest/useFooterOnArt';

const SLOTS = ['breakfast', 'lunch', 'dinner'] as const;
const SWAP_LABEL: Record<string, string> = { protein: 'Protein', carb: 'Carbs', veg: 'Vegetables', fruit: 'Fruit', topping: 'Topping' };

export function MealPage() {
  const room = useRef<HTMLElement>(null);
  useFooterOnArt(room);
  const { date = '', slot: s = '' } = useParams();
  const slot = (SLOTS as readonly string[]).includes(s) ? (s as MealSlot) : null;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && slot !== null;
  const m = useMeal(date, slot ?? 'dinner', valid);
  useEffect(() => { document.title = `${m.data?.name ?? 'Meal'} · Stepzero`; }, [m.data?.name]);
  return (
    <section ref={room} className="q-room q-kitchen -mx-4 -mt-6">
      {valid && <KitchenScene date={date} />}
      <div className="q-wrap q-room-wrap">
        <Link to={date === isoDay() ? '/meals' : `/meals?day=${date}`} className="q-back">← {date === isoDay() ? "Today's recipes" : `${dayLabel(date)}'s recipes`}</Link>
        {!valid ? <div className="q-board"><p>This meal doesn't exist. <Link to="/meals" className="underline">Back to My meals</Link></p></div>
          : m.isError ? <p role="alert" className="q-error">{errorText(m.error)}</p>
            : !m.data ? <p className="q-sub" role="status">Loading the recipe…</p>
              : <Recipe m={m.data} />}
      </div>
    </section>
  );
}

function Recipe({ m }: { m: MealDetail }) {
  const allergens = [...new Set(m.ingredients.flatMap((i) => i.allergens))];
  return (
    <>
      <header className="q-title">
        <span className="q-kicker">{SLOT_LABEL[m.slot].toUpperCase()} · {dayLabel(m.date).toUpperCase()}</span>
        <h1 tabIndex={-1}>{m.name}</h1>
        {m.subtitle && <p>{m.subtitle}</p>}
      </header>
      <div className="q-plan">
        <span className="q-kicker">THIS PORTION</span>
        <span><strong>{m.minutes} min</strong> · {kcal(m.nutrition.kcal)} kcal · {m.nutrition.proteinG} g protein</span>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="q-board" aria-labelledby="box-title">
          <h2 id="box-title">What you need</h2>
          <p>Weighed for you: {Math.round(m.share * 100)}% of your day's calories. Weigh each one raw on your kitchen scale.</p>
          <ul className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {m.ingredients.map((i) => (
              <li key={i.ingredientId} className="bg-surface-2 p-3"><b className="block text-lg font-extrabold tabular-nums">{qty(i.grams, /oil/i.test(i.name))}</b><span className="text-sm">{i.name}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">From your cupboard: salt, pepper, spices.</p>
          {m.swaps.length > 0 && <Swaps m={m} />}
        </section>
        <aside className="q-board grid gap-4 text-sm">
          {m.utensils.length > 0 && <div><h3 className="label">Utensils</h3><ul className="mt-2">{m.utensils.map((u) => <li key={u} className="border-b border-line py-1.5">{u}</li>)}</ul></div>}
          <div><h3 className="label">Nutrition per portion</h3>
              <ul className="mt-2">
                {([['Energy', `${kcal(m.nutrition.kcal)} kcal`], ['Protein', `${m.nutrition.proteinG} g`], ['Carbohydrates', `${m.nutrition.carbsG} g`], ['Fat', `${m.nutrition.fatG} g`]] as const).map(([k, v]) => (
                  <li key={k} className="flex justify-between border-b border-line py-1.5"><span>{k}</span><b className="font-semibold">{v}</b></li>
                ))}
              </ul>
            </div>
          <div><h3 className="label">Allergens</h3><p className="mt-2">{allergens.length ? allergens.join(', ') : 'None of the 14 main allergens'}</p></div>
        </aside>
      </div>

      <section className="q-board mt-5" aria-labelledby="cook-title">
        <h2 id="cook-title">Cook in this order</h2>
        <ol className="mt-3 grid gap-2">
          {m.steps.map((st, k) => (
            <li key={k} className="grid grid-cols-[32px_minmax(0,1fr)] gap-3 bg-surface-2 p-3.5">
              <span className="pixel grid size-8 place-items-center bg-accent text-[11px] text-accent-ink">{k + 1}</span>
              <span className="self-center">{stepParts(st).map((p, j) => (p.bold ? <b key={j} className="font-semibold">{p.text}</b> : <span key={j}>{p.text}</span>))}</span>
            </li>
          ))}
        </ol>
      </section>

      <AfterMeal m={m} />
    </>
  );
}

function Swaps({ m }: { m: MealDetail }) {
  const swap = useSwap();
  return (
    <div className="mt-5 bg-surface-2 p-4">
      <h3 className="label">Swap an ingredient</h3>
      <p className="mt-1 text-sm text-muted">Only what fits your diet and allergies. The grams are re-weighed for you.</p>
      {m.swaps.map((s) => (
        <div key={s.key} className="mt-3.5 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Swap the ${SWAP_LABEL[s.key] ?? s.key}`}>
          <span className="w-full text-xs font-semibold uppercase text-muted">{SWAP_LABEL[s.key] ?? s.key}</span>
          {s.options.map((o) => (
            <button key={o.ingredientId} type="button" aria-pressed={o.ingredientId === s.current} disabled={swap.isPending || o.ingredientId === s.current}
              onClick={() => swap.mutate({ date: m.date, slot: m.slot, swap: s.key, ingredientId: o.ingredientId })}
              className={`q-btn sz-mini${o.ingredientId === s.current ? ' q-primary' : ''}`}>{o.name}</button>
          ))}
        </div>
      ))}
      {swap.data && !swap.data.applied && <p role="alert" className="mt-2 text-sm text-warn">{swap.data.reason}</p>}
      {swap.isError && <p role="alert" className="mt-2 text-sm text-warn">{errorText(swap.error)}</p>}
    </div>
  );
}

function AfterMeal({ m }: { m: MealDetail }) {
  const mark = useMarkMeal(), rate = useRate(), cheer = useCheer();
  const [why, setWhy] = useState(false);
  const [instead, setInstead] = useState('');
  const [bad, setBad] = useState('');
  const can = m.date <= isoDay();
  // A skipped meal still fed you: the engine needs what you ate instead (your estimate, or Claude's), not a zero.
  const saveInstead = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(instead.trim());
    if (instead.trim() === '' || !Number.isInteger(n) || n < 0 || n > 5000) return setBad('Enter about how many calories you ate instead, from 0 to 5,000.');
    setBad('');
    mark.mutate({ date: m.date, slot: m.slot, eaten: false, kcal: n }, { onSuccess: () => { setWhy(false); setInstead(''); } });
  };
  const soon = m.date === addDays(isoDay(), 1) ? 'tomorrow' : dayLabel(m.date);
  return (
    <section className="q-board mt-5 grid gap-3.5 md:grid-cols-2" aria-label="After the meal">
      <div>
        <h2 className="!text-[15px]">Did you cook it?</h2>
        {!can ? <p className="mt-2 text-sm text-muted">You can mark it {soon}.</p> : (
          <>
            {m.eaten
              ? <p className="mt-2"><span className="q-state good">✓ Cooked</span> <span className="q-sub">Logged in Today's quests.</span></p>
              : <p className="mt-2 text-sm">{m.eaten === false ? `Skipped${m.kcalInstead !== null && m.showNumbers ? ` · about ${kcal(m.kcalInstead)} kcal eaten instead` : m.note ? `: ${m.note}` : ''}` : 'Not marked yet.'}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {!m.eaten && <button type="button" className="q-btn q-primary" id="cook-toggle" disabled={mark.isPending} onClick={(e) => { const b = e.currentTarget; mark.mutate({ date: m.date, slot: m.slot, eaten: true }, { onSuccess: () => cheer(b, m.date === isoDay() ? "Cooked · logged in Today's quests" : 'Cooked · logged') }); }}>I cooked it</button>}
              <button type="button" className="q-btn" aria-expanded={why} disabled={mark.isPending} onClick={() => setWhy(!why)}>Skipped</button>
            </div>
            {why && m.showNumbers && (
              <form className="mt-3 grid gap-2" onSubmit={saveInstead} noValidate>
                <label htmlFor="kcal-instead" className="text-sm">What did you eat instead? About how many calories?</label>
                <div className="flex flex-wrap gap-2">
                  <input id="kcal-instead" type="number" inputMode="numeric" min={0} max={5000} step={1} placeholder="kcal" value={instead} onChange={(e) => setInstead(e.target.value)}
                    aria-invalid={!!bad} aria-describedby="kcal-instead-help" className="w-28 border border-line bg-ground px-3 py-2 text-ink" />
                  <button type="submit" className="q-btn q-primary" disabled={mark.isPending}>Save</button>
                </div>
                <p id="kcal-instead-help" className="text-xs text-muted">Not sure? Tell Claude what you ate and how much: it estimates the calories and logs them. Ate nothing: enter 0.</p>
                {bad && <p role="alert" className="text-sm text-warn">{bad}</p>}
              </form>
            )}
            {why && !m.showNumbers && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Why did you skip it?">
                {['Ate out', 'Not hungry', 'No time to cook', 'Missing ingredients', "Didn't like it"].map((r) => (
                  <button key={r} type="button" onClick={() => { mark.mutate({ date: m.date, slot: m.slot, eaten: false, reason: r }); setWhy(false); }}
                    className="q-btn sz-mini">{r}</button>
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
              className={`q-btn size-11 text-lg${(m.stars ?? 0) >= n ? ' q-primary' : ''}`}>★</button>
          ))}
        </div>
      </div>
    </section>
  );
}
