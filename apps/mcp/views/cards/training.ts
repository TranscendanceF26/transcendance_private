// Owned by claude (Goal 4). Training: the set-by-set cockpit. Targets, logged sets and "last time" come from Stepzero;
// the card adds the typing, the rest countdown and the clip. A countdown is a display aid: it never logs a set.
import type { WorkoutDetail } from '@stepzero/contracts';
import type { TrainingCard } from '../../src/apps/types';
import { TILE, cel, clock, dayLabel, error, esc, head, pill, px, receipt, shortDay, type CardView, type Kit } from '../ui';
import gym from '../assets/workout/gym.png?inline';
import noExcuse from '../assets/workout/no-excuse.png?inline';
import campfire from '../assets/quests/rest-campfire.png?inline';
import curl from '../assets/athlete/athlete-curl-front.png?inline';
import burpee from '../assets/athlete/athlete-burpee-profile-right.png?inline';
import idle from '../assets/athlete/athlete-idle-look-up.png?inline';

type Ex = WorkoutDetail['exercises'][number];
const timed = (e: Ex) => e.workS !== null;
const target = (e: Ex) => (timed(e) ? `${e.sets} × ${e.workS} s` : `${e.sets} × ${e.repsMin}–${e.repsMax}${e.loadKg ? ` · ${e.loadKg} kg` : ''}`);
const done = (e: Ex) => e.logged.filter((s) => s.repsDone !== null).length;
const setText = (e: Ex, s: { repsDone: number | null; loadKg: number | null }) => (timed(e) ? `${s.repsDone ?? 0} s` : `${s.repsDone ?? 0} reps${s.loadKg !== null ? ` · ${s.loadKg} kg` : ''}`);
const totals = (w: WorkoutDetail) => ({ logged: w.exercises.reduce((n, e) => n + Math.min(done(e), e.sets), 0), planned: w.exercises.reduce((n, e) => n + e.sets, 0) });
/** The first exercise that still has a set to log. */
const nextUp = (w: WorkoutDetail) => w.exercises.find((e) => done(e) < e.sets)?.exerciseId ?? w.exercises[0]?.exerciseId ?? null;

// ---- the countdown (rest, or the work of a timed exercise): local display only ----
interface Timer { kind: 'rest' | 'work'; ex: string; setNo: number; total: number; left: number; running: boolean; at: number; id?: number }
function stop(k: Kit) { const t = k.ui.timer as Timer | undefined; if (t?.id) clearInterval(t.id); }
function start(k: Kit, t: Omit<Timer, 'left' | 'running' | 'at'>) {
  stop(k);
  const timer: Timer = { ...t, left: t.total, running: true, at: Date.now() };
  k.ui.timer = timer;
  run(k, timer);
}
function run(k: Kit, t: Timer) {
  t.running = true; t.at = Date.now();
  const from = t.left;
  t.id = window.setInterval(() => {
    t.left = Math.max(0, from - Math.round((Date.now() - t.at) / 1000));
    const el = document.getElementById('timer-n');
    if (el) el.textContent = clock(t.left);
    if (t.left === 0) { clearInterval(t.id); t.running = false; k.render(); }
  }, 250);
}

function timerBox(t: Timer | undefined, e: Ex): string {
  if (!t || t.ex !== e.exerciseId) return '';
  const over = t.left === 0;
  if (t.kind === 'rest') {
    return `<div class="timer" role="timer" aria-label="Rest countdown"><p class="label">Rest · display only</p><p class="big num" id="timer-n">${clock(t.left)}</p>
      ${over ? '<p>Rest is over. Start your next set when you are ready.</p>' : `<button type="button" id="t-more" data-a="t-more">+15 s</button>`}<button type="button" id="t-skip" data-a="t-clear">${over ? 'Close' : 'Skip rest'}</button></div>`;
  }
  const worked = t.total - t.left;
  return `<div class="timer" role="timer" aria-label="Work countdown"><p class="label">Set ${t.setNo} · work</p><p class="big num" id="timer-n">${clock(t.left)}</p>
    ${over ? `<p>Time. Nothing is logged yet.</p>` : `<button type="button" id="t-pause" data-a="${t.running ? 't-pause' : 't-resume'}">${t.running ? 'Pause' : 'Resume'}</button><button type="button" id="t-stop" data-a="t-stop">Stop here</button>`}
    ${over || !t.running ? `<button type="button" class="primary" id="t-log" data-a="log-timed" data-ex="${esc(e.exerciseId)}" data-set="${t.setNo}" data-s="${worked}" ${worked ? '' : 'disabled'}>Log ${worked} s</button>` : ''}
    <button type="button" id="t-clear" data-a="t-clear">Cancel</button></div>`;
}

function exercise(e: Ex, w: WorkoutDetail, k: Kit, editable: boolean): string {
  const open = k.ui.open === e.exerciseId;
  const n = done(e);
  const rows = Math.min(Math.max(e.sets, n + (k.ui.extra === e.exerciseId ? 1 : 0)), e.sets + 2);
  const busy = k.ui.busy;
  const lastLoad = [...e.logged].reverse().find((s) => s.loadKg !== null)?.loadKg ?? null;
  let body = '';
  if (open) {
    const sets = Array.from({ length: rows }, (_, i) => {
      const setNo = i + 1, s = e.logged.find((x) => x.setNo === setNo && x.repsDone !== null), editing = k.ui.edit === `${e.exerciseId}:${setNo}`;
      const key = `${e.exerciseId}:${setNo}`;
      if (s && !editing) return `<li class="set"><span class="set-n">Set ${setNo}</span><span class="set-v">${pill('Done', true)} <b class="num">${setText(e, s)}</b></span>${editable ? `<button type="button" id="edit-${key}" data-a="edit" data-key="${key}">Edit</button>` : ''}</li>`;
      if (!editable) return `<li class="set"><span class="set-n">Set ${setNo}</span><span class="set-v">${pill('Not logged')}</span></li>`;
      if (timed(e)) return `<li class="set"><span class="set-n">Set ${setNo}</span><span class="set-v">${pill('Not logged')} target ${e.workS} s</span><button type="button" id="work-${key}" data-a="t-work" data-ex="${esc(e.exerciseId)}" data-set="${setNo}" ${k.ui.timer ? 'disabled' : ''}>Start ${e.workS} s</button></li>`;
      const first = setNo === (e.logged.length ? Math.max(...e.logged.map((x) => x.setNo)) + 1 : 1) || editing;
      return `<li class="set">
        <form class="set-form" data-a="log-set" data-ex="${esc(e.exerciseId)}" data-set="${setNo}" novalidate>
          <span class="set-n">Set ${setNo}</span>
          <input id="reps-${key}" type="number" inputmode="numeric" min="0" max="300" step="1" data-d="reps:${key}" value="${esc(k.ui.drafts?.[`reps:${key}`] ?? (editing && s ? s.repsDone : ''))}" placeholder="${e.repsMin}–${e.repsMax}" aria-label="Set ${setNo}: reps done" ${busy ? 'disabled' : ''} />
          <span aria-hidden="true">×</span>
          <input id="kg-${key}" type="number" inputmode="decimal" min="0" max="500" step="0.5" data-d="kg:${key}" value="${esc(k.ui.drafts?.[`kg:${key}`] ?? (editing && s ? (s.loadKg ?? '') : (lastLoad ?? '')))}" placeholder="${e.loadKg ?? 'kg'}" aria-label="Set ${setNo}: load in kg, empty for bodyweight" ${busy ? 'disabled' : ''} />
          <span>kg</span>
          <button type="submit" id="log-${key}" class="${first ? 'primary' : ''}" ${busy ? 'disabled' : ''}>${busy === key ? 'Saving…' : editing ? 'Save' : 'Log set'}</button>
        </form>
        ${k.ui.setError?.key === key ? error(k.ui.setError.text) : ''}
      </li>`;
    }).join('');
    body = `
      <div class="ex-body">
        ${e.cue ? `<p class="cue"><span class="label">Cue</span> ${esc(e.cue)}</p>` : ''}
        ${e.videoUrl ? `<div class="clip"><video id="clip-${esc(e.exerciseId)}" controls playsinline preload="none" src="${esc(e.videoUrl)}" aria-label="${esc(e.name)}: demo clip"></video><button type="button" id="slow-${esc(e.exerciseId)}" data-a="slow" data-ex="${esc(e.exerciseId)}" aria-pressed="${k.ui.slow ? 'true' : 'false'}">Slow motion</button><p class="hint clip-off" hidden>The clip can't play here. Follow the cue${e.cue ? ' above' : ''}, or open the exercise on the Stepzero website.</p></div>` : ''}
        ${e.lastTime ? `<p class="hint">Last time (${esc(shortDay(e.lastTime.date))}): <span class="num">${e.lastTime.sets.map((s) => (timed(e) ? `${s.reps ?? 0} s` : `${s.reps ?? 0}${s.loadKg !== null ? ` × ${s.loadKg} kg` : ''}`)).join(', ')}</span></p>` : ''}
        <ol class="sets">${sets}</ol>
        ${timerBox(k.ui.timer, e)}
        ${editable && !timed(e) && rows < e.sets + 2 && n >= e.sets ? `<button type="button" id="add-${esc(e.exerciseId)}" data-a="add-set" data-ex="${esc(e.exerciseId)}">Add a set</button>` : ''}
      </div>`;
  }
  return `
    <li class="ex${open ? ' open' : ''}">
      <h2><button type="button" class="ex-head" id="ex-${esc(e.exerciseId)}" data-a="open-ex" data-ex="${esc(e.exerciseId)}" aria-expanded="${open}">
        <span class="ex-name">${esc(e.name)}</span><span class="ex-target num">${target(e)} · rest ${e.restS} s</span><span class="ex-count num">${Math.min(n, rows)} / ${e.sets} logged</span>
      </button></h2>
      ${body}
    </li>`;
}

export const training: CardView<TrainingCard> = {
  view(c, k) {
    const w = c.workout;
    const isToday = c.date === c.today;
    if (!w) {
      return `${head({ accent: 'grind', tile: TILE.grind, glyph: px(campfire, 16, 16), kicker: `Training · ${dayLabel(c.date)}`, title: 'Rest day', back: k.backTitle ?? undefined, art: cel(idle, 1, 0, 2), right: pill('Rest day', true) })}
        <div class="empty"><p>No session is planned ${isToday ? 'today' : 'that day'}. Recover and walk: steps are your lever on a rest day.</p>
        ${c.date <= c.today ? `<button type="button" id="ne" data-a="type" data-type="no_excuse" ${k.ui.busy ? 'disabled' : ''}>Open an optional no-excuse session</button>` : ''}</div>
        <div class="foot">${error(k.ui.error)}</div>`;
    }
    k.ui.open ??= nextUp(w);
    const t = totals(w);
    const editable = w.id !== null && w.date <= c.today && w.status === 'planned';
    const state = w.status === 'done' ? 'Done' : w.status === 'missed' ? 'Skipped' : 'Planned';
    const canSwitch = editable && (w.type === 'gym' || k.ui.fromGym || k.ui.fromRest) && !t.logged;
    if (w.type === 'gym') k.ui.fromGym = true;
    const left = t.planned - t.logged;
    const finish = !editable ? '' : k.ui.confirm
      ? `<div class="confirm" role="group" aria-label="Finish the workout">
          <p>${left > 0 ? `<b>${left} set${left === 1 ? ' is' : 's are'} not logged.</b> Finishing keeps only what you logged.` : 'Every set is logged.'}</p>
          ${w.type === 'no_excuse' ? `<label class="check"><input type="checkbox" id="easy" data-c="easy" ${k.ui.easy ? 'checked' : ''} /> It felt easy</label>` : ''}
          <button type="button" class="primary" id="finish-yes" data-a="finish" ${k.ui.busy ? 'disabled' : ''}>${k.ui.busy === 'finish' ? 'Finishing…' : 'Finish workout'}</button>
          <button type="button" id="finish-no" data-a="confirm-off">Keep going</button></div>`
      : `<button type="button" class="${left === 0 ? 'primary' : ''}" id="finish" data-a="confirm-on">Finish workout…</button>`;
    return `
      ${head({
        accent: 'grind', tile: TILE.grind, glyph: px(w.type === 'gym' ? gym : noExcuse, 16, 16), kicker: `${w.type === 'gym' ? 'Gym' : 'No-excuse'} · ${dayLabel(w.date)}${w.rounds ? ` · ${w.rounds} rounds` : ''}`, title: w.name,
        back: k.backTitle ?? undefined, art: cel(w.type === 'gym' ? curl : burpee, w.type === 'gym' ? 8 : 10, 0, 2), right: `${pill(state, w.status === 'done')}<p class="count"><b class="num">${t.logged} / ${t.planned}</b> sets</p>`,
      })}
      ${canSwitch ? `<div class="seg" role="group" aria-label="Session type">
        <button type="button" id="type-gym" data-a="type" data-type="gym" aria-pressed="${w.type === 'gym'}" ${k.ui.fromRest && !k.ui.fromGym ? 'hidden' : ''}>Gym</button>
        <button type="button" id="type-ne" data-a="type" data-type="no_excuse" aria-pressed="${w.type === 'no_excuse'}">No-excuse</button>
        ${k.ui.fromRest && !k.ui.fromGym ? `<button type="button" id="type-rest" data-a="type" data-type="">Back to rest day</button>` : ''}</div>` : ''}
      ${w.id === null || w.date > c.today ? `<p class="hint band">Preview of ${esc(dayLabel(w.date))}: you log it on the day.</p>` : ''}
      ${w.status === 'missed' ? `<p class="hint band">This session was skipped${w.note ? `: ${esc(w.note)}` : ''}.</p>` : ''}
      ${c.result ? `<section class="done" role="status"><div><p class="label">Workout done · next time</p><ul class="lines">${c.result.next.map((n) => `<li><span><b>${esc(n.name)}</b> ${esc(n.reason)}</span></li>`).join('')}</ul></div></section>` : ''}
      <ol class="exs">${w.exercises.map((e) => exercise(e, w, k, editable)).join('')}</ol>
      <div class="actions">${finish}
        ${k.canExpand ? `<button type="button" id="expand" data-a="expand">${k.expanded ? 'Back to the chat' : 'Expand'}</button>` : ''}
        ${editable ? `<button type="button" id="adapt" data-a="adapt">Ask Claude to adapt</button>` : ''}
      </div>
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },

  after(_c, k, root) {
    root.querySelectorAll<HTMLVideoElement>('video').forEach((v) => {
      v.playbackRate = k.ui.slow ? 0.5 : 1;
      v.addEventListener('error', () => { v.hidden = true; v.parentElement?.querySelector<HTMLElement>('.clip-off')?.removeAttribute('hidden'); v.parentElement?.querySelector<HTMLElement>('button')?.setAttribute('hidden', ''); }, { once: true });
    });
  },
  leave: stop,

  async act(c, k, action, el) {
    const w = c.workout;
    k.ui.error = '';
    const t = k.ui.timer as Timer | undefined;
    if (action === 'expand') return k.expand();
    if (action === 'type') {
      stop(k); k.ui.timer = null;
      if (!w) k.ui.fromRest = true;
      k.ui.busy = 'type'; k.render();
      const r = await k.call('get_workout', { date: c.date, ...(el.dataset.type ? { type: el.dataset.type } : {}) });
      k.ui.busy = null;
      if (r.ok && r.card) { k.ui.open = null; k.ui.confirm = false; return k.show(r.card); }
      k.ui.error = r.text; return k.render();
    }
    if (!w) return;
    if (action === 'adapt') {
      if (!(await k.ask(`Something is in the way of my Stepzero workout "${w.name}" on ${w.date} (pain, or equipment I don't have). Help me adapt it.`))) { k.ui.error = 'Could not send that to Claude. Tell Claude in the chat what is in the way.'; k.render(); }
      return;
    }
    if (action === 'open-ex') { k.ui.open = k.ui.open === el.dataset.ex ? '' : el.dataset.ex; k.ui.edit = null; return k.render(); }
    if (action === 'edit') { k.ui.edit = el.dataset.key; return k.render(); }
    if (action === 'add-set') { k.ui.extra = el.dataset.ex; return k.render(); }
    if (action === 'slow') {
      k.ui.slow = !k.ui.slow;
      document.querySelectorAll<HTMLVideoElement>('video').forEach((v) => { v.playbackRate = k.ui.slow ? 0.5 : 1; });
      document.querySelectorAll<HTMLElement>('[data-a="slow"]').forEach((b) => b.setAttribute('aria-pressed', k.ui.slow ? 'true' : 'false'));
      return;
    }
    if (action === 'easy') { k.ui.easy = (el as HTMLInputElement).checked; return; }
    if (action === 'confirm-on' || action === 'confirm-off') { k.ui.confirm = action === 'confirm-on'; k.render(); document.getElementById(k.ui.confirm ? 'finish-yes' : 'finish')?.focus(); return; }

    if (action === 't-work') { const e = w.exercises.find((x) => x.exerciseId === el.dataset.ex)!; start(k, { kind: 'work', ex: e.exerciseId, setNo: Number(el.dataset.set), total: e.workS ?? 30 }); k.render(); document.getElementById('t-pause')?.focus(); return; }
    if (action === 't-pause' && t) { clearInterval(t.id); t.running = false; k.render(); document.getElementById('t-pause')?.focus(); return; }
    if (action === 't-resume' && t) { run(k, t); k.render(); document.getElementById('t-pause')?.focus(); return; }
    if (action === 't-stop' && t) { clearInterval(t.id); t.running = false; t.total -= t.left; t.left = 0; k.render(); document.getElementById('t-log')?.focus(); return; }
    if (action === 't-more' && t) { clearInterval(t.id); t.left += 15; t.total += 15; run(k, t); const n = document.getElementById('timer-n'); if (n) n.textContent = clock(t.left); return; }
    if (action === 't-clear') { stop(k); k.ui.timer = null; return k.render(); }

    if (action === 'log-set' || action === 'log-timed') {
      if (!w.id) return;
      const ex = el.dataset.ex!, setNo = Number(el.dataset.set), key = `${ex}:${setNo}`;
      const e = w.exercises.find((x) => x.exerciseId === ex)!;
      let repsDone: number, loadKg: number | null = null;
      k.ui.setError = null;
      if (action === 'log-timed') repsDone = Number(el.dataset.s);
      else {
        const reps = String(k.ui.drafts?.[`reps:${key}`] ?? (document.getElementById(`reps-${key}`) as HTMLInputElement | null)?.value ?? '').trim();
        const kg = String(k.ui.drafts?.[`kg:${key}`] ?? (document.getElementById(`kg-${key}`) as HTMLInputElement | null)?.value ?? '').trim().replace(',', '.');
        repsDone = Number(reps);
        if (reps === '' || !Number.isInteger(repsDone) || repsDone < 0 || repsDone > 300) { k.ui.setError = { key, text: 'Enter the reps you did (0 to 300).' }; k.render(); document.getElementById(`reps-${key}`)?.focus(); return; }
        if (kg !== '') { loadKg = Number(kg); if (!Number.isFinite(loadKg) || loadKg < 0 || loadKg > 500) { k.ui.setError = { key, text: 'Enter the load in kg (0 to 500), or leave it empty for bodyweight.' }; k.render(); document.getElementById(`kg-${key}`)?.focus(); return; } }
      }
      k.ui.busy = key; k.render();
      const r = await k.call('log_set', { workoutId: w.id, exerciseId: ex, setNo, repsDone, loadKg });
      k.ui.busy = null;
      if (!r.ok || r.card?.card !== 'training') { k.ui.setError = { key, text: r.text || 'Not saved.' }; if (action === 'log-timed') k.ui.error = r.text; return k.render(); } // drafts stay
      if (k.ui.drafts) { delete k.ui.drafts[`reps:${key}`]; delete k.ui.drafts[`kg:${key}`]; }
      k.ui.edit = null;
      const saved = r.card.workout?.exercises.find((x) => x.exerciseId === ex);
      // no clip next to a running countdown: the receipt is text and a still tick
      k.ui.receipt = { text: `Saved: ${e.name}, set ${setNo}${saved ? ` (${setText(e, { repsDone, loadKg })})` : ''}.`, fresh: false };
      stop(k); k.ui.timer = null;
      if (saved && done(saved) < saved.sets + (k.ui.extra === ex ? 1 : 0) && e.restS > 0) start(k, { kind: 'rest', ex, setNo, total: e.restS });
      else if (saved && done(saved) >= saved.sets && r.card.workout) k.ui.open = nextUp(r.card.workout);
      k.show({ ...r.card, ...(c.result ? { result: c.result } : {}) });
      const nextSet = document.querySelector<HTMLElement>(`#reps-${CSS.escape(`${ex}:${setNo + 1}`)}`) ?? document.getElementById('t-skip') ?? document.getElementById(`ex-${k.ui.open}`);
      nextSet?.focus();
      return;
    }
    if (action === 'finish') {
      if (!w.id) return;
      k.ui.busy = 'finish'; k.render();
      const r = await k.call('finish_workout', { workoutId: w.id, ...(w.type === 'no_excuse' ? { easy: !!k.ui.easy } : {}) });
      k.ui.busy = null;
      if (!r.ok || !r.card) { k.ui.error = r.text; return k.render(); }
      stop(k); k.ui.timer = null; k.ui.confirm = false;
      k.ui.receipt = { text: 'Workout finished and saved.', fresh: true };
      k.tell(`The user finished their Stepzero workout "${w.name}" on ${w.date} in the card.`);
      k.show(r.card);
    }
  },
};
