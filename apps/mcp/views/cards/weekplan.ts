// Week plan:  dinners of the week side by side, then the basket against the budget. Opening a dish pushes its recipe;
// "Shop on Carrefour" pushes the Supply run card, where the list is reviewed before anything goes to Carrefour.
import type { WeekPlanCard } from '../../src/apps/types';
import { TILE, WORLD_GLYPH, dayLabel, error, esc, fmt, head, pill, px, shortDay, type CardView } from '../ui';
import plateEmpty from '../assets/kitchen/plate-empty-16x8.png?inline';
import plateDinner from '../assets/kitchen/plate-meal-dinner-16x8.png?inline';
import basket from '../assets/kitchen/basket.png?inline';

const eur = (n: number) => `€${n.toFixed(2)}`;
const state = (eaten: boolean | null) => (eaten ? 'Cooked' : eaten === false ? 'Skipped' : 'Not cooked');

function dish(c: WeekPlanCard, d: WeekPlanCard['days'][number], busy: boolean): string {
  const today = d.date === c.today;
  const m = d.dinner;
  const top = `<p class="label">${esc(dayLabel(d.date))}${today ? ' · today' : ''}</p>`;
  if (!m) return `<li class="dish${today ? ' today' : ''}"${today ? ' aria-current="date"' : ''}>${top}<p class="sub">No dinner planned</p></li>`;
  const past = d.date <= c.today;
  return `
    <li class="dish${today ? ' today' : ''}"${today ? ' aria-current="date"' : ''}>
      ${top}
      <span class="plate">${px(m.eaten ? plateDinner : plateEmpty, 16, 8, 3)}</span>
      <h2>${esc(m.name)}</h2>
      <p class="sub">${esc(m.subtitle)}</p>
      <p class="meta">${m.minutes} min${m.kcal !== null ? ` · ${fmt(m.kcal)} kcal` : ''}</p>
      ${past || m.eaten !== null ? pill(state(m.eaten), m.eaten === true) : ''}
      <button type="button" id="open-${d.date}" data-a="open" data-date="${d.date}" data-slot="${m.slot}" ${busy ? 'disabled' : ''}>Recipe</button>
    </li>`;
}

export const weekplan: CardView<WeekPlanCard> = {
  view(c, k) {
    const busy = !!k.ui.busy;
    const b = c.basket;
    const top = head({
      accent: 'kitchen', tile: TILE.kitchen, glyph: px(WORLD_GLYPH.kitchen, 16, 16), back: k.backTitle ?? undefined,
      kicker: `Kitchen · ${shortDay(c.weekStart)} to ${shortDay(c.days[6]!.date)}${c.current ? ' · this week' : ''}`, title: 'Week plan',
      right: b && c.planned ? `<p class="count"><b>${eur(b.totalEur)}</b> of ${eur(b.budgetEur)}</p>` : '',
    });
    const nav = `<nav class="weeks" aria-label="Weeks">
        <button type="button" id="prev" data-a="prev" ${busy ? 'disabled' : ''}>‹ Previous week</button>
        <button type="button" id="next" data-a="next" ${busy ? 'disabled' : ''}>Next week ›</button>
      </nav>`;
    if (!c.planned) {
      return `${top}${nav}<div class="empty"><p>No meals are planned for this week yet.</p>
        <button type="button" class="primary" id="plan" data-a="plan">Plan my week with Claude</button></div>
        <div class="foot">${error(k.ui.error)}</div>`;
    }
    const share = b && b.budgetEur > 0 ? Math.min(100, Math.round((b.totalEur / b.budgetEur) * 100)) : 0;
    return `
      ${top}${nav}
      <ol class="carousel" aria-label="Dinners of the week" tabindex="0">${c.days.map((d) => dish(c, d, busy)).join('')}</ol>
      ${b ? `
      <section class="basket" aria-label="Basket">
        <div class="basket-top">${px(basket, 25, 25, 1)}<p><span class="label">Basket</span> <b>${eur(b.totalEur)}</b> of ${eur(b.budgetEur)} budget${b.totalEur > b.budgetEur ? ' · <span class="over">over budget</span>' : ''}</p></div>
        <span class="bar${b.totalEur > b.budgetEur ? ' over' : ''}" aria-hidden="true"><i style="width:${share}%"></i></span>
        <p class="hint">${b.recipes} recipes · ${b.ingredients} ingredients</p>
      </section>` : ''}
      <div class="actions"><button type="button" class="primary" id="shop" data-a="shop" ${busy ? 'disabled' : ''}>${k.ui.busy === 'shop' ? 'Opening…' : 'Shop on Carrefour'}</button></div>
      <div class="foot">${error(k.ui.error)}</div>`;
  },

  after(c, k, root) {
    // a redraw makes a new list: keep where the user scrolled, and start on today the first time this week is drawn
    const list = root.querySelector<HTMLElement>('.carousel');
    if (!list) return;
    if (k.ui.scrollWeek !== c.weekStart) {
      const today = root.querySelector<HTMLElement>('.dish.today');
      k.ui.scrollWeek = c.weekStart;
      k.ui.scrollX = today ? today.offsetLeft - list.offsetLeft - 14 : 0;
    }
    list.scrollLeft = k.ui.scrollX;
    list.addEventListener('scroll', () => { k.ui.scrollX = list.scrollLeft; }, { passive: true });
  },

  async act(c, k, action, el) {
    k.ui.error = '';
    if (action === 'plan') {
      const sent = await k.ask(`Plan my Stepzero meals for the week of ${c.weekStart}.`);
      if (!sent) { k.ui.error = 'Could not send that to Claude. Ask in the chat: "Plan my meals for this week."'; k.render(); }
      return;
    }
    if (action === 'prev' || action === 'next') {
      const d = new Date(`${c.weekStart}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + (action === 'prev' ? -7 : 7));
      k.ui.busy = action; k.render();
      const r = await k.call('get_week_meal_plan', { weekStart: d.toISOString().slice(0, 10) });
      k.ui.busy = null;
      if (r.ok && r.card?.card === 'weekplan') { k.show(r.card); document.getElementById(action)?.focus(); }
      else { k.ui.error = r.text; k.render(); }
      return;
    }
    if (action === 'open' || action === 'shop') {
      k.ui.busy = action; k.render();
      const r = action === 'open'
        ? await k.call('get_meal', { date: el.dataset.date, slot: el.dataset.slot })
        : await k.call('get_shopping_list', { weekStart: c.weekStart });
      k.ui.busy = null;
      if (r.ok && r.card) return k.push(r.card);
      k.ui.error = r.text; k.render();
    }
  },
};
