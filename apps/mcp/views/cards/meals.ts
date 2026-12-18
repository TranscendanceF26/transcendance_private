// Owned by claude (Goal 4). Today's Meal: the kitchen drawer. The day's dishes, then one recipe with the engine's grams.
// Looking never marks a meal: only "I cooked it" does, and the card says so only once Stepzero confirmed it.
import type { MealsCard, RecipeCard } from '../../src/apps/types';
import { TILE, WORLD_GLYPH, cel, dayLabel, error, esc, fmt, head, pill, play, px, receipt, type CardView } from '../ui';
import plateEmpty from '../assets/kitchen/plate-empty-16x8.png?inline';
import plateBreakfast from '../assets/kitchen/plate-meal-breakfast-16x8.png?inline';
import plateLunch from '../assets/kitchen/plate-meal-lunch-16x8.png?inline';
import plateDinner from '../assets/kitchen/plate-meal-dinner-16x8.png?inline';
import stir from '../assets/kitchen/athlete-stir.png?inline';
import serve from '../assets/kitchen/athlete-taste-serve.png?inline';

const PLATE: Record<string, string> = { breakfast: plateBreakfast, lunch: plateLunch, dinner: plateDinner };
const SLOT: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const state = (eaten: boolean | null) => (eaten ? 'Cooked' : eaten === false ? 'Skipped' : 'Not cooked');
const plate = (slot: string, eaten: boolean | null, scale = 2) => `<span class="plate">${px(eaten ? PLATE[slot]! : plateEmpty, 16, 8, scale)}</span>`;

export const meals: CardView<MealsCard> = {
  view(c, k) {
    const top = head({ accent: 'kitchen', tile: TILE.kitchen, glyph: px(WORLD_GLYPH.kitchen, 16, 16), kicker: `Kitchen · ${dayLabel(c.date)}`, title: c.date === c.today ? "Today's meals" : 'Meals', back: k.backTitle ?? undefined });
    if (!c.meals.length) return `${top}<div class="empty"><p>No meals are planned on ${esc(dayLabel(c.date))}.</p><button type="button" data-a="plan">Plan my week with Claude</button></div><div class="foot">${error(k.ui.error)}</div>`;
    return `${top}
      <ul class="slots">${c.meals.map((m) => `
        <li class="slot">
          <div class="slot-top">${plate(m.slot, m.eaten, 3)}<p class="label">${SLOT[m.slot]}</p>${pill(state(m.eaten), m.eaten === true)}</div>
          <h2>${esc(m.name)}</h2>
          <p class="sub">${esc(m.subtitle)}</p>
          <p class="meta">${m.minutes} min${c.showNumbers ? ` · ${fmt(m.kcal)} kcal · ${m.proteinG} g protein` : ''}</p>
          <button type="button" id="open-${m.slot}" data-a="open" data-slot="${m.slot}" ${k.ui.busy === m.slot ? 'disabled' : ''}>${k.ui.busy === m.slot ? 'Opening…' : 'View recipe'}</button>
        </li>`).join('')}
      </ul>
      <div class="foot">${error(k.ui.error)}</div>`;
  },
  async act(c, k, action, el) {
    k.ui.error = '';
    if (action === 'plan') { if (!(await k.ask('Plan my Stepzero meals for this week.'))) { k.ui.error = 'Could not send that to Claude. Ask in the chat: "Plan my meals for this week."'; k.render(); } return; }
    if (action === 'open') {
      const slot = el.dataset.slot!;
      k.ui.busy = slot; k.render();
      const r = await k.call('get_meal', { date: c.date, slot });
      k.ui.busy = null;
      if (r.ok && r.card) return k.push(r.card);
      k.ui.error = r.text; k.render();
    }
  },
};

export const recipe: CardView<RecipeCard> = {
  view(c, k) {
    const m = c.meal;
    const future = m.date > c.today;
    const busy = !!k.ui.busy;
    const mark = future
      ? `<p class="hint">This meal is on ${esc(dayLabel(m.date))}: you can mark it on the day.</p>`
      : m.eaten === true
        ? `<button type="button" id="mark-skip" data-a="mark" data-eaten="0" ${busy ? 'disabled' : ''}>Change to skipped</button>`
        : `<button type="button" class="primary" id="mark-cooked" data-a="mark" data-eaten="1" ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : 'I cooked it'}</button>${m.eaten === null ? `<button type="button" id="mark-skip" data-a="mark" data-eaten="0" ${busy ? 'disabled' : ''}>I skipped it</button>` : ''}`;
    return `
      ${head({
        accent: 'kitchen', tile: TILE.kitchen, glyph: px(WORLD_GLYPH.kitchen, 16, 16), kicker: `${SLOT[m.slot]} · ${dayLabel(m.date)}`, title: m.name, back: k.backTitle ?? undefined,
        art: k.ui.served ? cel(serve, 6, 0, 2, 'serve') : cel(stir, 8, 0, 2), right: `${plate(m.slot, m.eaten, 3)}${pill(state(m.eaten), m.eaten === true)}`,
      })}
      <p class="sub lead">${esc(m.subtitle)}</p>
      <p class="meta">${m.minutes} min${m.showNumbers ? ` · <b>${fmt(m.nutrition.kcal)} kcal</b> · ${m.nutrition.proteinG} g protein · ${m.nutrition.carbsG} g carbs · ${m.nutrition.fatG} g fat` : ''}</p>
      <div class="recipe${k.ui.cook ? ' cook' : ''}">
        <section aria-labelledby="ing"><h2 id="ing" class="label">Ingredients</h2>
          <ul class="lines">${m.ingredients.map((i) => `<li><span>${esc(i.name)}${i.allergens.length ? ` <small>(${esc(i.allergens.join(', '))})</small>` : ''}</span><span class="num">${fmt(i.grams)} g</span></li>`).join('')}</ul>
          ${m.utensils.length ? `<p class="hint">You need: ${esc(m.utensils.join(', '))}.</p>` : ''}
        </section>
        <section aria-labelledby="steps"><h2 id="steps" class="label">Steps</h2>
          <ol class="steps">${m.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        </section>
      </div>
      <div class="actions">${mark}
        <button type="button" id="cook" data-a="cook" aria-pressed="${k.ui.cook ? 'true' : 'false'}">Cook mode</button>
        <button type="button" id="change" data-a="change">Change this meal</button>
      </div>
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },
  after(_c, k, root) {
    if (k.ui.served === 'fresh') { k.ui.served = 'played'; play(root.querySelector<HTMLElement>('#serve'), 64, [120, 165, 210, 130, 140, 240]); }
    else if (k.ui.served === 'played') { const el = root.querySelector<HTMLElement>('#serve'); if (el) el.style.backgroundPosition = `-${5 * 64}px 0`; }
  },
  async act(c, k, action, el) {
    const m = c.meal;
    k.ui.error = '';
    if (action === 'cook') { k.ui.cook = !k.ui.cook; if (k.ui.cook && k.canExpand && !k.expanded) k.expand(); else k.render(); return; }
    if (action === 'change') {
      if (!(await k.ask(`I'd like to change my Stepzero ${m.slot} on ${m.date} (${m.name}).`))) { k.ui.error = `Could not send that to Claude. Ask in the chat: "Change my ${m.slot}."`; k.render(); }
      return;
    }
    if (action === 'mark') {
      const eaten = el.dataset.eaten === '1';
      // Skipped (also after "Cooked" by mitake): Stepzero needs what was eaten instead. Claude asks, estimates the calories
      // and logs them (mark_meal with kcal).
      if (!eaten) {
        const what = m.eaten === true ? `I marked my Stepzero ${m.slot} on ${m.date} (${m.name}) as cooked, but I actually skipped it.` : `I skipped my Stepzero ${m.slot} on ${m.date} (${m.name}).`;
        const sent = await k.ask(`${what} Ask me what I ate instead, estimate the calories, and log it.`);
        if (!sent) { k.ui.error = `Could not send that to Claude. Tell Claude in the chat what you ate instead of your ${m.slot}.`; k.render(); }
        return;
      }
      k.ui.busy = true; k.render();
      const r = await k.call('mark_meal', { date: m.date, slot: m.slot, eaten });
      if (!r.ok) { k.ui.busy = false; k.ui.error = r.text; k.render(); return; }
      const fresh = await k.call('get_meal', { date: m.date, slot: m.slot });
      k.ui.busy = false;
      const confirmed = fresh.card?.card === 'recipe' && fresh.card.meal.eaten === eaten;
      k.ui.receipt = { text: eaten ? 'Marked cooked. Your quests are updated.' : 'Marked skipped.', fresh: true };
      if (eaten && confirmed) k.ui.served = 'fresh'; else k.ui.served = null;
      k.tell(`The user marked their ${m.slot} on ${m.date} (${m.name}) as ${eaten ? 'cooked' : 'skipped'} in the Stepzero card.`);
      if (fresh.card?.card === 'recipe') k.show(fresh.card); else k.show({ ...c, meal: { ...m, eaten } });
      document.getElementById(eaten ? 'mark-skip' : 'mark-cooked')?.focus();
    }
  },
};
