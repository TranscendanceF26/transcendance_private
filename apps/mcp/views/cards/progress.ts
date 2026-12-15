// Owned by claude (Goal 4). Progress: the last 30 days at a glance. Every number is the API's; the card only draws the
// 7-day average as a line and lets the user log this morning's weight. Withh the numbers hidden, no weight or calorie
// appears anywhere in it: only whether today is logged, steps and workouts.
import type { ProgressCard } from '../../src/apps/types';
import { PHASE_MARK, TILE, WORLD_GLYPH, error, esc, fmt, head, px, receipt, shortDay, type CardView } from '../ui';
import coach from '../assets/coach/neutral.png?inline';

const kg = (n: number) => `${n.toFixed(1)}`;
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toFixed(1)} kg`;

/** The 7-day averages as a small line: oldest on the left. Drawing only, the values are the API's. */
function spark(line: { date: string; kg: number }[]): string {
  if (line.length < 2) return '';
  const w = 280, h = 56, pad = 4;
  const lo = Math.min(...line.map((p) => p.kg)), hi = Math.max(...line.map((p) => p.kg));
  const span = hi - lo || 1;
  const pts = line.map((p, i) => `${(pad + (i * (w - 2 * pad)) / (line.length - 1)).toFixed(1)},${(pad + ((hi - p.kg) * (h - 2 * pad)) / span).toFixed(1)}`);
  const first = line[0]!, last = line[line.length - 1]!;
  const label = `7-day average weight, from ${kg(first.kg)} kg on ${shortDay(first.date)} to ${kg(last.kg)} kg on ${shortDay(last.date)}`;
  return `<figure class="spark"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><polyline points="${pts.join(' ')}" /><circle cx="${pts[pts.length - 1]!.split(',')[0]}" cy="${pts[pts.length - 1]!.split(',')[1]}" r="3" /></svg>
    <figcaption class="hint"><span>${esc(shortDay(first.date))}</span><span>${esc(shortDay(last.date))}</span></figcaption></figure>`;
}

function weightTile(c: ProgressCard): string {
  const w = c.weight;
  if (!w) return `<li class="stat"><p class="label">Weigh-in</p><p class="stat-big">${c.loggedToday ? 'Logged' : 'Not logged'}</p><p class="hint">this morning</p></li>`;
  if (w.avg7Kg === null) return `<li class="stat"><p class="label">7-day average</p><p class="stat-big">–</p><p class="hint">Not enough weigh-ins yet</p></li>`;
  return `<li class="stat"><p class="label">7-day average</p><p class="stat-big num">${kg(w.avg7Kg)} <small>kg</small></p>
    <p class="hint">${w.trendKgPerWeek !== null ? `${signed(w.trendKgPerWeek)} a week` : 'No trend yet'}${w.sinceStartKg !== null && c.world ? ` · ${signed(w.sinceStartKg)} in ${esc(c.world.name)}` : ''}</p></li>`;
}

export const progress: CardView<ProgressCard> = {
  view(c, k) {
    const id = c.world?.id ?? 'preprep';
    const top = head({
      accent: id, tile: TILE[id], glyph: px(WORLD_GLYPH[id], 16, 16), back: k.backTitle ?? undefined,
      kicker: c.world ? `${c.world.name} · week ${c.world.week}` : 'Stepzero', title: 'Progress',
      right: c.onboarded ? `<p class="date">${c.from === c.to ? 'Today' : `${esc(shortDay(c.from))} – ${esc(shortDay(c.to))}`}</p>` : '',
    });
    if (!c.onboarded) {
      return `${top}<div class="empty"><p>You don't have a plan yet. Onboarding happens on the Stepzero website; your progress shows here once you log your first days.</p>
        <button type="button" class="primary" data-a="site">Open Stepzero</button></div>`;
    }
    const busy = !!k.ui.busy;
    const s = c.steps;
    return `
      ${top}
      ${c.strip.length ? `<ol class="strip" aria-label="Your route">${c.strip.map((m) => `<li class="${m.state}"${m.state === 'current' ? ' aria-current="step"' : ''}>${px(PHASE_MARK[m.state], 8, 8)}<span>${esc(m.name)}</span><span class="sr"> (${m.state === 'past' ? 'cleared' : m.state === 'current' ? 'you are here' : 'ahead'})</span></li>`).join('')}</ol>` : ''}
      <ul class="stats">
        ${weightTile(c)}
        <li class="stat"><p class="label">Steps this week</p><p class="stat-big num">${fmt(s.thisWeek)}</p><p class="hint">of ${fmt(s.weeklyTarget)}, ${fmt(s.perRemainingDay)} a day to go</p></li>
        <li class="stat"><p class="label">Workouts</p><p class="stat-big num">${c.workouts.done} <small>done</small></p><p class="hint">${c.workouts.missed} missed since ${esc(shortDay(c.from))}</p></li>
      </ul>
      ${c.weight ? spark(c.weight.line) : ''}
      ${c.decision ? `
      <section class="band">
        <div class="note">${px(coach, 24, 24, 2)}<p><span class="label">${c.decision.applied ? 'Last change' : 'Last check'} · ${esc(shortDay(c.decision.at))}</span> ${esc(c.decision.reason ?? (c.decision.applied ? 'Your plan was adjusted.' : 'Nothing changed.'))}</p>
        <button type="button" id="why" data-a="why">${c.decision.applied ? 'Why this change?' : 'Why?'}</button></div>
      </section>` : ''}
      <form class="weigh" data-a="log-weight" novalidate>
        <label for="in-weight"><span class="label">This morning's weight</span>${c.loggedToday ? ' <span class="hint">· logged, you can correct it</span>' : ''}</label>
        <div class="log">
          <input id="in-weight" type="number" inputmode="decimal" step="0.1" min="30" max="300" placeholder="kg" data-d="weight" value="${esc(k.ui.drafts?.weight ?? '')}" ${busy ? 'disabled' : ''} />
          <button type="submit" id="go-weight" ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : c.loggedToday ? 'Update' : 'Log'}</button>
        </div>
      </form>
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },

  async act(c, k, action) {
    k.ui.error = '';
    if (action === 'site') return k.link(`${c.site}/onboarding`);
    if (action === 'why') {
      const d = c.decision;
      const sent = await k.ask(d?.applied === false
        ? `What did the Stepzero engine decide on ${d.at}, and why did it change nothing? Explain its recorded reason.`
        : `Why did my Stepzero plan change on ${d?.at ?? 'its last update'}? Explain the engine's recorded reason.`);
      if (!sent) { k.ui.error = 'Could not send that to Claude. Ask in the chat: "Why did my plan change?"'; k.render(); }
      return;
    }
    if (action === 'log-weight') {
      const raw = String(k.ui.drafts?.weight ?? '').trim().replace(',', '.');
      const n = Number(raw);
      if (raw === '' || !Number.isFinite(n) || n < 30 || n > 300) { k.ui.error = 'Enter a weight between 30 and 300 kg.'; k.render(); document.getElementById('in-weight')?.focus(); return; }
      k.ui.busy = true; k.render();
      const r = await k.call('log_weight', { date: c.today, kg: n });
      if (!r.ok) { k.ui.busy = false; k.ui.error = r.text; k.render(); return; } // the typed value stays in the field
      const fresh = await k.call('show_progress');
      k.ui.busy = false;
      k.ui.drafts.weight = '';
      k.ui.receipt = { text: c.showNumbers ? `Saved: ${kg(n)} kg this morning.` : "Saved: this morning's weigh-in.", fresh: true };
      k.tell(`The user logged this morning's weight (${c.today}) in the Stepzero Progress card.`);
      if (fresh.ok && fresh.card?.card === 'progress') k.show(fresh.card);
      else { k.ui.error = 'Saved, but the card could not refresh. Try again in a moment.'; k.render(); }
      document.getElementById('go-weight')?.focus();
    }
  },
};
