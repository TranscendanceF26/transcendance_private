// Owned by claude (Goal 4). Friends: the crew board. Ranking and today's board (adherence only: never a weight or a
// calorie), the group's activity, and a post in two steps: preview, then "Publish to <group>".
import type { CrewCard, CrewDay } from '../../src/apps/types';
import { TILE, cel, error, esc, head, pill, px, receipt, shortDay, type CardView } from '../ui';
import first from '../assets/crew/first.png?inline';
import second from '../assets/crew/second.png?inline';
import third from '../assets/crew/third.png?inline';
import flame from '../assets/crew/cheer-flame.png?inline';
import stamp from '../assets/milestone/world-reached-frame.png?inline';
import guest from '../assets/athlete/guest-01.png?inline';

const MEDAL = [first, second, third];
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/** What the group may see of someone's day, in words. A rest day is not a miss. */
function dayText(d: CrewDay | null, shares: boolean): string {
  if (!d) return 'No plan yet';
  const bits: string[] = [];
  if (d.workout) bits.push(d.workout.done ? `${d.workout.name} done` : `${d.workout.name} not done yet`);
  else if (shares) bits.push('Rest day');
  if (d.stepsHit) bits.push('steps target hit'); else if (d.steps !== null && d.stepsTarget) bits.push('steps in progress');
  if (d.meals) bits.push(`${d.meals.followed}/${d.meals.planned} meals`);
  if (d.streakDays > 1) bits.push(`${d.streakDays}-day streak`);
  return bits.join(' · ') || 'Nothing shared today';
}

export const crew: CardView<CrewCard> = {
  view(c, k) {
    if (!c.group) {
      return `${head({ accent: 'crew', tile: TILE.reverse, glyph: px(flame, 16, 16), kicker: 'Crew', title: 'Friends', art: cel(guest, 4, 0, 2) })}
        <div class="empty"><p>You are not in a group yet. Friends and groups are created on the Stepzero website; your crew's board shows here right after.</p>
        <button type="button" class="primary" data-a="site">Open Stepzero</button></div>`;
    }
    const tab = k.ui.tab ?? (c.draft || c.published ? 'activity' : 'board');
    const unranked = c.members.filter((m) => !c.ranking.some((r) => r.name === m.name));
    const board = `
      <ol class="rank" aria-label="This week's ranking">
        ${c.ranking.map((r) => {
          const m = c.members.find((x) => x.name === r.name);
          return `<li class="${r.you ? 'you' : ''}">
            <span class="rank-n">${r.rank <= 3 ? px(MEDAL[r.rank - 1]!, 16, 16) : ''}<b class="num">${r.rank}</b><span class="sr"> place</span></span>
            <div class="rank-who"><p><b>${esc(r.name)}</b>${r.you ? ' <span class="tag">you</span>' : ''}</p><p class="hint">Today: ${esc(dayText(m?.day ?? null, m?.shares ?? true))}</p></div>
            <span class="score num">${r.score}%</span>
          </li>`;
        }).join('') || '<li class="hint">Nobody is ranked yet this week.</li>'}
      </ol>
      ${unranked.length ? `<p class="hint">Not ranked (they keep missed targets private): ${unranked.map((m) => `${esc(m.name)} · ${esc(dayText(m.day, false))}`).join('; ')}.</p>` : ''}
      <p class="hint">Score: workouts, step days and meals done out of what was planned so far this week. Same score, same place.${c.youShare ? '' : ' You keep missed targets private, so only you see your own place.'}</p>`;
    const activity = `
      <ul class="feed" aria-label="Group activity">
        ${c.activity.map((a) => `
          <li class="${a.kind}${a.ev === 'info' ? ' info' : ''}">
            <span class="feed-mark">${a.kind === 'event' && a.ev === 'info' ? px(stamp, 32, 32, 1) : `<span aria-hidden="true">${a.kind === 'post' ? '✎' : a.ev === 'miss' ? '–' : '✓'}</span>`}</span>
            <div><p><b>${esc(a.author)}</b>${a.you ? ' <span class="tag">you</span>' : ''} ${a.kind === 'event' ? esc(a.text) : ''}</p>
              ${a.kind === 'post' && a.text ? `<p class="post-text">${esc(a.text)}</p>` : ''}${a.attachment ? `<p class="hint">${esc(a.attachment)}</p>` : ''}
              <p class="hint">${esc(when(a.at))}${a.kind === 'post' && a.cheers ? ` · ${a.cheers} like${a.cheers === 1 ? '' : 's'}` : ''}</p></div>
            ${a.canCheer ? `<button type="button" class="cheer" id="cheer-${esc(a.id)}" data-a="cheer" data-id="${esc(a.id)}" data-on="${a.cheered ? 0 : 1}" aria-pressed="${a.cheered}" ${k.ui.busy === a.id ? 'disabled' : ''}>${px(flame, 16, 16, 1)} ${a.cheered ? 'Cheered' : 'Cheer'}${a.cheers ? ` <span class="num">${a.cheers}</span>` : ''}</button>` : a.kind === 'event' && a.cheers ? `<span class="hint num">${px(flame, 16, 16, 1)} ${a.cheers}</span>` : ''}
          </li>`).join('') || '<li class="hint">No activity yet this week.</li>'}
      </ul>`;
    const draft = c.draft ? `
      <section class="draft" aria-labelledby="draft-h">
        <p class="label" id="draft-h">${pill('Draft')} Not published yet</p>
        <blockquote>${esc(c.draft.text)}</blockquote>
        <div class="actions"><button type="button" class="primary" id="publish" data-a="publish" ${k.ui.busy === 'publish' ? 'disabled' : ''}>${k.ui.busy === 'publish' ? 'Publishing…' : `Publish to ${esc(c.draft.groupName)}`}</button>
        <button type="button" id="discard" data-a="discard">Discard</button></div>
        <p class="hint">Everyone in ${esc(c.draft.groupName)} will see exactly this text. The preview is valid for 10 minutes.</p>
      </section>` : `
      <form class="compose" data-a="preview" novalidate>
        <input id="compose" type="text" maxlength="500" data-d="post" value="${esc(k.ui.drafts?.post ?? '')}" placeholder="Write an update for ${esc(c.group.name)}" aria-label="Write an update for ${esc(c.group.name)}" />
        <button type="submit" id="preview" ${k.ui.busy === 'preview' ? 'disabled' : ''}>Preview</button>
      </form>`;
    return `
      ${head({ accent: 'crew', tile: TILE.reverse, glyph: px(flame, 16, 16), kicker: `Crew · week of ${shortDay(c.weekStart)}`, title: c.group.name, back: k.backTitle ?? undefined, art: cel(guest, 4, 0, 2),
        right: c.groups.length > 1 ? `<label class="pick"><span class="sr">Group</span><select id="group" data-c="group">${c.groups.map((g) => `<option value="${esc(g.id)}" ${g.id === c.group!.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>` : '' })}
      <div class="seg" role="group" aria-label="View">
        <button type="button" id="tab-board" data-a="tab" data-tab="board" aria-pressed="${tab === 'board'}">Leaderboard</button>
        <button type="button" id="tab-activity" data-a="tab" data-tab="activity" aria-pressed="${tab === 'activity'}">Activity</button>
      </div>
      ${tab === 'board' ? board : `${draft}${activity}`}
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },

  async act(c, k, action, el) {
    k.ui.error = '';
    if (action === 'site') return k.link(`${c.site}/friends`);
    if (action === 'tab') { k.ui.tab = el.dataset.tab; k.render(); document.getElementById(`tab-${k.ui.tab}`)?.focus(); return; }
    if (!c.group) return;
    if (action === 'group') {
      const r = await k.call('get_crew_board', { group: (el as HTMLSelectElement).value });
      if (r.ok && r.card) { k.ui.receipt = null; return k.show(r.card); }
      k.ui.error = r.text; return k.render();
    }
    if (action === 'cheer') {
      const id = el.dataset.id!;
      k.ui.busy = id; k.render();
      const r = await k.call('crew_cheer', { itemId: id, on: el.dataset.on === '1', group: c.group.id });
      k.ui.busy = null;
      if (r.ok && r.card?.card === 'crew') { k.show({ ...r.card, ...(c.draft ? { draft: c.draft } : {}) }); document.getElementById(`cheer-${id}`)?.focus(); return; }
      k.ui.error = r.text; return k.render();
    }
    if (action === 'preview') {
      const text = String(k.ui.drafts?.post ?? '').trim();
      if (!text) { k.ui.error = 'Write something first.'; k.render(); document.getElementById('compose')?.focus(); return; }
      k.ui.busy = 'preview'; k.render();
      const r = await k.call('prepare_crew_post', { group: c.group.id, text });
      k.ui.busy = null;
      if (r.ok && r.card) { k.ui.tab = 'activity'; k.show(r.card); document.getElementById('publish')?.focus(); return; }
      k.ui.error = r.text; return k.render(); // the text stays in the field
    }
    if (action === 'discard') { k.ui.receipt = null; k.show({ ...c, draft: undefined }); document.getElementById('compose')?.focus(); return; }
    if (action === 'publish' && c.draft) {
      const d = c.draft;
      k.ui.busy = 'publish'; k.render();
      const r = await k.call('publish_crew_post', { groupId: d.groupId, text: d.text, token: d.token });
      k.ui.busy = null;
      if (r.ok && r.card?.card === 'crew') {
        if (k.ui.drafts) k.ui.drafts.post = '';
        k.ui.receipt = { text: `Published to ${d.groupName}.`, fresh: true };
        k.tell(`The user published their post to the Stepzero group "${d.groupName}" from the card.`);
        return k.show({ ...r.card, published: undefined });
      }
      k.ui.error = r.text; return k.render(); // the draft stays on screen
    }
  },
};
