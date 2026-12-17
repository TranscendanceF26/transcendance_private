// Owned by claude (Goal 4). Today's Quests: what is logged, what is missing, one input and one tap per quest.
import type { Quest, QuestsCard } from '../../src/apps/types';
import { PHASE_MARK, TILE, WORLD_GLYPH, cel, dayLabel, error, esc, fmt, head, pill, play, px, receipt, type CardView, type Kit } from '../ui';
import scale from '../assets/quests/weight-scale.png?inline';
import boot from '../assets/quests/steps-boot.png?inline';
import dumbbell from '../assets/quests/training-dumbbell.png?inline';
import campfire from '../assets/quests/rest-campfire.png?inline';
import plateEmpty from '../assets/kitchen/plate-empty-16x8.png?inline';
import plateBreakfast from '../assets/kitchen/plate-meal-breakfast-16x8.png?inline';
import plateLunch from '../assets/kitchen/plate-meal-lunch-16x8.png?inline';
import plateDinner from '../assets/kitchen/plate-meal-dinner-16x8.png?inline';
import coach from '../assets/coach/neutral.png?inline';
import complete from '../assets/anim/athlete-day-complete.png?inline';
import steady from '../assets/anim/athlete-day-complete-steady.png?inline';

const PLATE: Record<string, string> = { breakfast: plateBreakfast, lunch: plateLunch, dinner: plateDinner };
/** A full plate only once the meal is confirmed cooked. */
function icon(q: Quest): string {
  if (q.kind === 'weight') return px(scale, 16, 16);
  if (q.kind === 'steps') return px(boot, 16, 16);
  if (q.kind === 'training') return px(q.state === 'Rest day' ? campfire : dumbbell, 16, 16);
  return `<span class="plate">${px(q.done ? PLATE[q.kind]! : plateEmpty, 16, 8)}</span>`;
}

const LOG = {
  weight: { tool: 'log_weight', field: 'kg', unit: 'kg', label: 'Morning weight in kg', attrs: 'inputmode="decimal" step="0.1" min="30" max="300"', bad: 'Enter a weight between 30 and 300 kg.' },
  steps: { tool: 'log_steps', field: 'steps', unit: 'steps', label: 'Steps today', attrs: 'inputmode="numeric" step="1" min="0" max="100000"', bad: 'Enter a whole number of steps, from 0 to 100,000.' },
} as const;

function row(q: Quest, k: Kit): string {
  const busy = k.ui.busy === q.kind;
  let action = '';
  if (q.kind === 'weight' || q.kind === 'steps') {
    const l = LOG[q.kind];
    action = `
      <form class="log" data-a="log-${q.kind}" novalidate>
        <input id="in-${q.kind}" type="number" ${l.attrs} data-d="${q.kind}" value="${esc(k.ui.drafts?.[q.kind] ?? '')}" placeholder="${l.unit}" aria-label="${l.label}" ${busy ? 'disabled' : ''} />
        <button type="submit" id="go-${q.kind}" ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : q.done ? 'Update' : 'Log'}</button>
      </form>`;
  } else if (q.kind === 'training') {
    action = `<button type="button" id="go-training" data-a="open-training" ${busy ? 'disabled' : ''}>${busy ? 'Opening…' : 'Open training'}</button>`;
  } else {
    action = `<button type="button" id="go-${q.kind}" data-a="open-meal" data-slot="${q.kind}" ${busy ? 'disabled' : ''}>${busy ? 'Opening…' : 'View recipe'}</button>`;
  }
  return `
    <li class="row" data-quest="${q.kind}">
      <span class="row-icon">${icon(q)}</span>
      <div class="row-text"><h2>${esc(q.title)}</h2><p>${esc(q.text)}</p></div>
      ${pill(q.state, q.done)}
      <div class="row-act">${action}</div>
      ${k.ui.rowError?.kind === q.kind ? error(k.ui.rowError.text) : ''}
    </li>`;
}

export const quests: CardView<QuestsCard> = {
  view(c, k) {
    if (!c.onboarded) {
      return `${head({ accent: 'preprep', tile: TILE.preprep, glyph: px(WORLD_GLYPH.preprep, 16, 16), kicker: 'Stepzero', title: "Today's quests" })}
        <div class="empty"><p>You don't have a plan yet. Onboarding (17 questions) happens on the Stepzero website; your quests appear here right after.</p>
        <button type="button" class="primary" data-a="site">Open Stepzero</button></div>`;
    }
    const w = c.world;
    const all = c.of > 0 && c.done === c.of;
    const bar = Array.from({ length: c.of }, (_, i) => `<i class="${i < c.done ? 'on' : ''}"></i>`).join('');
    return `
      ${head({
        accent: w?.id ?? 'preprep', tile: TILE[w?.id ?? 'preprep'], glyph: px(WORLD_GLYPH[w?.id ?? 'preprep'], 16, 16),
        kicker: w ? `${w.name} · week ${w.week}` : 'Stepzero', title: "Today's quests",
        right: `<p class="count" aria-live="polite"><b>${c.done} / ${c.of}</b> done</p><p class="date">${esc(dayLabel(c.date))}</p><span class="bar" aria-hidden="true">${bar}</span>`,
      })}
      ${c.strip.length ? `<ol class="strip" aria-label="Your route">${c.strip.map((s) => `<li class="${s.state}"${s.state === 'current' ? ' aria-current="step"' : ''}>${px(PHASE_MARK[s.state], 8, 8)}<span>${esc(s.name)}</span><span class="sr"> (${s.state === 'past' ? 'cleared' : s.state === 'current' ? 'you are here' : 'ahead'})</span></li>`).join('')}</ol>` : ''}
      ${c.plan ? `
      <section class="plan" aria-label="Today's plan">
        <p class="label">Today's plan</p>
        <p class="plan-line">${c.plan.kcal === null ? '' : `<b>${fmt(c.plan.kcal)} kcal</b> · `}${fmt(c.plan.steps)} steps · ${esc(c.plan.session)}</p>
        ${c.plan.note ? `<div class="note">${px(coach, 24, 24, 2)}<p><span class="label">Today's note</span> ${esc(c.plan.note)}</p><button type="button" id="why" data-a="why">Why this plan?</button></div>` : ''}
      </section>` : ''}
      <ul class="rows">${c.quests.map((q) => row(q, k)).join('')}</ul>
      ${all ? `<section class="done" role="status">${cel(k.ui.cheer ? complete : steady, k.ui.cheer ? 6 : 1, 0, 2, 'cheer')}<div><p class="label">Day complete</p><p>All ${c.of} quests done. Weigh in again tomorrow morning.</p></div></section>` : ''}
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },

  after(_c, k, root) {
    if (k.ui.cheer === 'fresh') { k.ui.cheer = 'played'; play(root.querySelector<HTMLElement>('#cheer'), 64, [90, 100, 100, 135, 110, 200]); }
    else if (k.ui.cheer === 'played') { const el = root.querySelector<HTMLElement>('#cheer'); if (el) el.style.backgroundPosition = `-${5 * 64}px 0`; }
  },

  async act(c, k, action, el) {
    k.ui.error = '';
    k.ui.rowError = null;
    if (action === 'site') return k.link(`${c.site}/onboarding`);
    if (action === 'why') {
      const sent = await k.ask("Why did my Stepzero plan change today? Explain the engine's recorded reason.");
      if (!sent) { k.ui.error = 'Could not send that to Claude. Ask in the chat: "Why did my plan change today?"'; k.render(); }
      return;
    }
    if (action === 'log-weight' || action === 'log-steps') {
      const kind = action === 'log-weight' ? 'weight' : 'steps', l = LOG[kind];
      const raw = String(k.ui.drafts?.[kind] ?? '').trim().replace(',', '.');
      const n = Number(raw);
      const ok = raw !== '' && Number.isFinite(n) && (kind === 'weight' ? n >= 30 && n <= 300 : Number.isInteger(n) && n >= 0 && n <= 100_000);
      if (!ok) { k.ui.rowError = { kind, text: l.bad }; k.render(); document.getElementById(`in-${kind}`)?.focus(); return; }
      const before = c.done;
      k.ui.busy = kind; k.render();
      const r = await k.call(l.tool, { date: c.date, [l.field]: n });
      k.ui.busy = null;
      if (!r.ok) { k.ui.rowError = { kind, text: r.text }; k.render(); return; } // the typed value stays in the field
      const fresh = r.card?.card === 'quests' ? r.card : (await k.call('get_today_plan')).card;
      k.ui.drafts[kind] = '';
      k.ui.receipt = { text: kind === 'weight' ? (c.showNumbers ? `Saved: ${n} kg this morning.` : "Saved: this morning's weigh-in.") : `Saved: ${fmt(n)} steps.`, fresh: true };
      if (fresh?.card === 'quests') {
        if (fresh.of > 0 && fresh.done === fresh.of && before < fresh.of) k.ui.cheer = 'fresh';
        k.tell(`The user logged their ${kind === 'weight' ? 'morning weight' : 'steps'} for ${c.date} in the Stepzero card: ${fresh.done} of ${fresh.of} quests done.`);
        k.show(fresh);
      } else k.render();
      document.getElementById(`go-${kind}`)?.focus();
      return;
    }
    if (action === 'open-meal' || action === 'open-training') {
      const kind = action === 'open-training' ? 'training' : el.dataset.slot!;
      k.ui.busy = kind; k.render();
      const r = action === 'open-training' ? await k.call('get_workout', { date: c.date }) : await k.call('get_meal', { date: c.date, slot: kind });
      k.ui.busy = null;
      if (r.ok && r.card) return k.push(r.card);
      k.ui.rowError = { kind, text: r.text }; k.render();
    }
  },
};
