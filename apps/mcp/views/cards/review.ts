// Owned by claude (Goal 4). Weekly review: one week, as the API's review reports it. The card reads and moves between
// weeks; "What should change next week?" hands the conversation to Claude, which proposes changes the engine checks.
import type { ReviewCard } from '../../src/apps/types';
import { TILE, dayLabel, error, esc, fmt, head, pill, px, shortDay, type CardView } from '../ui';
import coach from '../assets/coach/attentive.png?inline';

const eur = (n: number) => `€${n.toFixed(2)}`;
const sunday = (monday: string) => { const d = new Date(`${monday}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); };
const reason = (r: string | null) => (r ? ` · ${esc(r)}` : '');
const block = (title: string, big: string, body = '', tag = '') =>
  `<section class="rv"><div class="rv-top"><h2>${title}</h2>${tag}</div><p class="stat-big">${big}</p>${body}</section>`;

export const review: CardView<ReviewCard> = {
  view(c, k) {
    const r = c.review;
    const busy = !!k.ui.busy;
    const t = r.weight.trendKgPerWeek;
    const stepsHit = r.steps.weeklyTarget > 0 && r.steps.done >= r.steps.weeklyTarget;
    return `
      ${head({
        accent: 'reverse', tile: TILE.reverse, glyph: px(coach, 24, 24, 1), back: k.backTitle ?? undefined,
        kicker: `${shortDay(c.weekStart)} to ${shortDay(sunday(c.weekStart))}${c.current ? ' · this week' : ''}`, title: 'Weekly review',
        right: `<p class="count"><b>${r.workouts.done} / ${r.workouts.planned}</b> sessions</p>`,
      })}
      <nav class="weeks" aria-label="Weeks">
        <button type="button" id="prev" data-a="prev" ${busy ? 'disabled' : ''}>‹ Previous week</button>
        <button type="button" id="next" data-a="next" ${busy || c.current ? 'disabled' : ''}>Next week ›</button>
      </nav>
      <div class="review">
        ${block('Training', `${r.workouts.done} <small>of ${r.workouts.planned} done</small>`,
          r.workouts.missed.length ? `<ul class="lines">${r.workouts.missed.map((m) => `<li><span>${esc(dayLabel(m.date))} · ${esc(m.name)}${reason(m.reason)}</span></li>`).join('')}</ul>` : '',
          r.workouts.planned > 0 && r.workouts.missed.length === 0 && r.workouts.done === r.workouts.planned ? pill('Done', true) : '')}
        ${block('Steps', `<span class="num">${fmt(r.steps.done)}</span> <small>of ${fmt(r.steps.weeklyTarget)}</small>`, '', stepsHit ? pill('Done', true) : '')}
        ${block('Meals', r.meals.skipped.length ? `${r.meals.skipped.length} <small>skipped</small>` : '<small>None skipped</small>',
          (r.meals.skipped.length ? `<ul class="lines">${r.meals.skipped.map((m) => `<li><span>${esc(dayLabel(m.date))} · ${esc(m.slot)}${reason(m.reason)}</span></li>`).join('')}</ul>` : '')
          + (r.meals.notes.length ? `<ul class="notes">${r.meals.notes.map((n) => `<li>“${esc(n)}”</li>`).join('')}</ul>` : ''))}
        ${block('Pain', r.pain.length ? `${r.pain.length} <small>reported</small>` : '<small>None reported</small>',
          r.pain.length ? `<ul class="lines">${r.pain.map((p) => `<li><span>${esc(dayLabel(p.date))} · ${esc(p.area)}${p.exercise ? ` (${esc(p.exercise)})` : ''}</span></li>`).join('')}</ul>` : '')}
        ${block('Weight', t === null ? `<small>${r.weight.onPace ? 'On pace for this phase' : 'Not on pace yet'}</small>` : `<span class="num">${t > 0 ? '+' : t < 0 ? '−' : '±'}${Math.abs(t).toFixed(1)}</span> <small>kg a week</small>`,
          t === null ? '' : `<p class="hint">${r.weight.onPace ? 'On pace for this phase' : 'Not on pace for this phase yet'}</p>`)}
        ${block('Groceries', `<span class="num">${eur(r.groceries.spentEur)}</span> <small>of ${eur(r.groceries.budgetEur)}</small>`)}
      </div>
      <div class="actions"><button type="button" class="primary" id="next-week" data-a="ask" ${busy ? 'disabled' : ''}>${c.current ? 'What should change next week?' : 'What should change now?'}</button></div>
      <div class="foot">${error(k.ui.error)}</div>`;
  },

  async act(c, k, action) {
    k.ui.error = '';
    if (action === 'ask') {
      const when = c.current ? 'next week' : 'from now on';
      const sent = await k.ask(`Review my Stepzero week of ${c.weekStart} with me: what should change ${when}? Propose the changes through Stepzero, so the engine checks them.`);
      if (!sent) { k.ui.error = `Could not send that to Claude. Ask in the chat: "What should change ${when}?"`; k.render(); }
      return;
    }
    if (action === 'prev' || action === 'next') {
      const d = new Date(`${c.weekStart}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + (action === 'prev' ? -7 : 7));
      k.ui.busy = true; k.render();
      const r = await k.call('get_week_review', { weekStart: d.toISOString().slice(0, 10) });
      k.ui.busy = false;
      if (r.ok && r.card?.card === 'review') { k.show(r.card); document.getElementById(action)?.focus(); }
      else { k.ui.error = r.text; k.render(); }
    }
  },
};
