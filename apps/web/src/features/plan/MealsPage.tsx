// Owned by plan. My meals (Quest Mode, the kitchen): today's recipes, one card each. The week, next week's plan and the
// shopping list open in "This week's plan" (meals/WeekDialog.tsx). ?day= still opens another day (links from the week).
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { errorText } from './api';
import { useMealsWeek } from './meals/api';
import { SLOT_LABEL, kcal } from './meals/format';
import { KitchenScene } from './meals/KitchenScene';
import { WeekDialog } from './meals/WeekDialog';
import { useProgress } from './data/api';
import { WORLDS, currentWorld } from './quest/worlds';
import { addDays, dayLabel, isoDay, mondayOf } from './trainings/format';
import { useFooterOnArt } from './quest/useFooterOnArt';

export function MealsPage() {
  const room = useRef<HTMLElement>(null);
  useFooterOnArt(room);
  const [params] = useSearchParams();
  const today = isoDay(), thisWeek = mondayOf(today), nextWeek = addDays(thisWeek, 7);
  const asked = params.get('day') ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= addDays(nextWeek, 6) ? asked : today;
  const week = useMealsWeek(mondayOf(day));
  const prog = useProgress({ from: today, to: today }).data, now = prog?.now; // same query as My data: usually cached
  const [open, setOpen] = useState(false);
  useEffect(() => { document.title = 'My meals · Stepzero'; }, []);
  const w = week.data, meals = w?.days.find((d) => d.date === day)?.meals ?? [];
  const isToday = day === today;
  return (
    <section ref={room} className="q-room q-kitchen -mx-4 -mt-6">
      <KitchenScene date={day} />
      <div className="q-wrap q-room-wrap">
        {!isToday && <Link className="q-back" to="/meals">← Today</Link>}
        <header className="q-title">
          <span className="q-kicker">{isToday ? `${now ? `${WORLDS[currentWorld(now.phase, prog?.journey)].title} · ` : ''}KITCHEN` : dayLabel(day).toUpperCase()}</span>
          <h1>{isToday ? 'My Meals' : dayLabel(day)}</h1>
          <p>Pick a recipe, cook it, then mark it done.</p>
          <button type="button" className="q-btn sz-planbtn mt-4" aria-haspopup="dialog" onClick={() => setOpen(true)}><i aria-hidden="true" />This week's plan &amp; shopping list</button>
        </header>
        {week.isPending && <p className="q-sub" role="status">Loading your meals…</p>}
        {week.isError && <p className="q-error" role="alert">{errorText(week.error)}</p>}
        {w && (meals.length ? (
          <div className="q-meal-grid">
            {meals.map((m) => (
              <Link key={m.slot} to={`/meals/${day}/${m.slot}`} className="q-meal q-board">
                <img className="q-ticon" src="/quest/icons/icon-mealbox.svg" alt="" width={48} height={48} />
                <div>
                  <span className="q-kicker">{SLOT_LABEL[m.slot].toUpperCase()} · {m.minutes} MIN</span>
                  <h2>{m.name}</h2>
                  {m.subtitle && <p className="q-sub">{m.subtitle}</p>}
                  <span className="q-sub">{kcal(m.kcal)} kcal · {m.proteinG} g protein</span><br />
                  <span className={`q-state${m.eaten ? ' good' : ''}`}>{m.eaten ? 'Done' : m.eaten === false ? 'Skipped' : 'Not cooked'}</span>
                </div>
                <span className="q-meal-arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="q-board">
            <p>{w.planned ? 'No meal planned that day.' : day < thisWeek ? 'No meals were planned that week.' : 'This week is not planned yet. Open the week to plan it.'}</p>
          </div>
        ))}
      </div>
      <WeekDialog open={open} onClose={() => setOpen(false)} today={today} kicker={`${now ? `${WORLDS[currentWorld(now.phase, prog?.journey)].title} · ` : ''}KITCHEN`} />
    </section>
  );
}
