// Owned by plan. "This week's plan" (Quest Mode, My meals): the week's dishes day by day, next week (planned, or the two ways
// to plan it: in Claude or the free quick plan) and the shopping list of the week shown. A native <dialog> (useModal).
import { useState } from 'react';
import { Link } from 'react-router';
import type { MealsWeek, MealSlot } from '@stepzero/contracts';
import { useModal } from '../../../ui/useModal';
import { errorText } from '../api';
import { addDays, dayLabel, mondayOf } from '../trainings/format';
import { useClearWeek, useMealsWeek, useQuickPlan, useShoppingList } from './api';
import { basketLine, eur, PLAN_PROMPT, qty, SLOT_LABEL } from './format';

export function WeekDialog({ open, onClose, today, kicker }: { open: boolean; onClose: () => void; today: string; kicker: string }) {
  const m = useModal(open, onClose);
  const thisWeek = mondayOf(today), nextWeek = addDays(thisWeek, 7);
  const [wk, setWk] = useState(thisWeek);
  const q = useMealsWeek(wk);
  return (
    <dialog ref={m.ref} {...m.props} className="q-dialog q-board" aria-labelledby="week-h">
      {open && (
        <>
          <div className="q-dialog-head">
            <div><span className="q-kicker">{kicker}</span><h2 id="week-h">{wk === thisWeek ? "This week's plan" : "Next week's plan"}</h2></div>
            <button type="button" className="q-btn" onClick={m.close}>Close</button>
          </div>
          <div className="q-tabs" role="group" aria-label="Week">
            <button type="button" className="q-btn sz-mini" aria-pressed={wk === thisWeek} onClick={() => setWk(thisWeek)}>This week</button>
            <button type="button" className="q-btn sz-mini" aria-pressed={wk === nextWeek} onClick={() => setWk(nextWeek)}>Next week</button>
          </div>
          {q.isPending && <p className="q-sub" role="status">Loading the week…</p>}
          {q.isError && <p className="q-error" role="alert">{errorText(q.error)}</p>}
          {q.data && (q.data.planned
            ? <Planned w={q.data} today={today} next={wk === nextWeek} onPick={m.close} />
            : wk === nextWeek ? <PlanNext week={wk} /> : <p className="q-sub mt-3">This week is not planned.</p>)}
        </>
      )}
    </dialog>
  );
}

export function WeekTable({ w, today, onPick }: { w: MealsWeek; today: string; onPick: () => void }) {
  const slots = (['breakfast', 'lunch', 'dinner'] as MealSlot[]).filter((s) => w.days.some((d) => d.meals.some((x) => x.slot === s)));
  return (
    <div className="overflow-x-auto">
    <table className="sz-tbl">
      <thead><tr><th scope="col">Day</th>{slots.map((s) => <th key={s} scope="col">{SLOT_LABEL[s]}</th>)}</tr></thead>
      <tbody>
        {w.days.map((d) => (
          <tr key={d.date} className={d.date === today ? 'today' : undefined}>
            <th scope="row" className="font-normal">{dayLabel(d.date).slice(0, 3)}{d.date === today && <small> today</small>}</th>
            {slots.map((s) => {
              const x = d.meals.find((y) => y.slot === s);
              return (
                <td key={s}>
                  {x ? <><Link className="q-btn sz-mini" to={`/meals/${d.date}/${s}`} onClick={onPick}>{x.name}</Link>{x.eaten && <> <span className="q-state good">Done</span></>}</> : '–'}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

function Planned({ w, today, next, onPick }: { w: MealsWeek; today: string; next: boolean; onPick: () => void }) {
  const clear = useClearWeek();
  return (
    <>
      {w.batchCook && <p className="q-sub mt-3">Cook once, eat twice: each dinner is the next day's lunch. One shop covers the week.</p>}
      <WeekTable w={w} today={today} onPick={onPick} />
      {next && (
        <p className="q-sub">
          {w.by === 'claude' ? 'Planned by Claude' : w.by === 'user' ? 'Planned by you' : 'Quick plan by Stepzero'} · grams are set by Stepzero and updated every night until you cook.{' '}
          <button type="button" className="q-btn sz-mini" disabled={clear.isPending} onClick={() => window.confirm("Clear next week's plan?") && clear.mutate(w.weekStart)}>Clear plan</button>
        </p>
      )}
      {w.basket && <Shopping w={w} />}
    </>
  );
}

function PlanNext({ week }: { week: string }) {
  const quick = useQuickPlan();
  const [copied, setCopied] = useState('Copy');
  const copy = () => navigator.clipboard?.writeText(PLAN_PROMPT).then(() => setCopied('Copied'), () => setCopied('Select it'));
  return (
    <>
      <h3 className="sz-h3">Next week · not planned yet</h3>
      <p className="q-sub">{dayLabel(week)} to {dayLabel(addDays(week, 6))}. Nothing is made until you ask, so a week you don't plan costs nothing.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="q-board">
          <span className="q-kicker">RECOMMENDED · YOUR CLAUDE</span>
          <h3 className="sz-h3">Plan it in Claude</h3>
          <p>Claude looks at how this week went and picks next week's recipes. Stepzero then weighs every ingredient.</p>
          <p className="mt-2 q-sub">"{PLAN_PROMPT}" <button type="button" className="q-btn sz-mini" onClick={copy}>{copied}</button></p>
          <Link className="q-btn mt-3" to="/claude">Connect Claude</Link>
        </div>
        <div className="q-board">
          <span className="q-kicker">FREE · NO AI</span>
          <h3 className="sz-h3">Quick plan</h3>
          <p>Stepzero picks from its recipes, sharing ingredients across the week and staying under your budget.</p>
          <button type="button" className="q-btn q-primary mt-3" disabled={quick.isPending} onClick={() => quick.mutate(week)}>{quick.isPending ? 'Planning…' : 'Plan with Stepzero'}</button>
          {quick.isError && <p className="q-error" role="alert">{errorText(quick.error)}</p>}
        </div>
      </div>
    </>
  );
}

function Shopping({ w }: { w: MealsWeek }) {
  const b = w.basket!, over = b.totalEur > b.budgetEur;
  const list = useShoppingList(w.weekStart, true);
  const [copied, setCopied] = useState('Copy the list');
  const items = list.data?.items ?? [];
  const copy = () => navigator.clipboard?.writeText(items.map((i) => `${i.name}: ${i.packs} × ${i.packaging ?? 'pack'} (${qty(i.packG)}), need ${qty(i.grams)}`).join('\n'))
    .then(() => setCopied('List copied'), () => setCopied('Select the list and copy it'));
  return (
    <>
      <h3 className="sz-h3">Shopping list{list.data && ` · ${items.length} items · about ${eur(list.data.totalEur)}`}</h3>
      <p className="q-sub">{basketLine(b, w.batchCook)}</p>
      <div className="q-bar" aria-hidden="true"><i className={over ? 'over' : undefined} style={{ width: `${Math.min(100, (b.totalEur / b.budgetEur) * 100)}%` }} /></div>
      <p className="q-sub">{eur(b.totalEur)} estimated for a €{b.budgetEur} weekly budget{over && ' · over budget: swap a dish for a cheaper one'}</p>
      {list.isPending && <p className="q-sub" role="status">Loading the list…</p>}
      {list.isError && <p className="q-error" role="alert">{errorText(list.error)}</p>}
      {items.length > 0 && (
        <table className="sz-tbl">
          <thead><tr><th scope="col">Item</th><th scope="col" className="n">Needed</th><th scope="col" className="n">Buy</th></tr></thead>
          <tbody>{items.map((i) => <tr key={i.name}><td>{i.name}</td><td className="n">{qty(i.grams)}</td><td className="n">{i.packs} × {i.packaging ?? 'pack'} ({qty(i.packG)})</td></tr>)}</tbody>
        </table>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="q-btn q-primary" disabled={!items.length} onClick={copy}>{copied}</button>
        <Link className="q-btn" to="/claude">Order with Claude</Link>
      </div>
    </>
  );
}
