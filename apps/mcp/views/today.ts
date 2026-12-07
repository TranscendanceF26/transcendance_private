// Owned by platform. The "Today" MCP App: today's targets, workout and meals, inside Claude.
// Buttons either call our server directly (app-only tools) or hand the conversation back to Claude (sendMessage).
import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from '@modelcontextprotocol/ext-apps';
import type { TodayPlan } from '@stepzero/contracts';
import logo from './logo-small.svg?raw';
import './today.css';

const root = document.getElementById('app')!;
const app = new App({ name: 'Stepzero Today', version: '0.1.0' }, {}, { autoResize: true });

const fmt = (n: number) => n.toLocaleString('en-GB');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function theme(ctx?: McpUiHostContext) {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
}

function render(p: TodayPlan) {
  const w = p.workout;
  root.innerHTML = `
    <div class="head">${logo}<span class="label">Today</span><span class="date">${esc(p.date)}</span></div>
    <div class="kpis">
      <div class="kpi"><div class="label">Calories</div><div class="num">${fmt(p.targets.kcal)}</div></div>
      <div class="kpi"><div class="label">Protein</div><div class="num">${p.targets.proteinG} g</div></div>
      <div class="kpi"><div class="label">Steps</div><div class="num">${fmt(p.targets.steps)}</div></div>
    </div>
    <section class="card">
      <div class="label">${w ? (w.type === 'gym' ? 'Gym workout' : 'No-excuse workout') : 'Rest day'}</div>
      <h2>${w ? esc(w.name) : 'Recover and walk'}</h2>
      ${w ? `<ul>${w.exercises.map((e) => `<li><span>${esc(e.name)}</span><span>${e.sets} × ${e.repsMin}–${e.repsMax}${e.loadKg ? ` · ${e.loadKg} kg` : ''}</span></li>`).join('')}</ul>` : ''}
    </section>
    ${p.meals.map((m) => `
    <section class="card">
      <div class="label">${esc(m.slot)} · ${fmt(m.kcal)} kcal · ${m.proteinG} g protein</div>
      <h2>${esc(m.name)}</h2>
      <ul>${m.ingredients.map((i) => `<li><span>${esc(i.name)}</span><span>${i.grams} g</span></li>`).join('')}</ul>
    </section>`).join('')}
    <form class="steps" id="steps">
      <input id="steps-n" type="number" inputmode="numeric" min="0" max="100000" placeholder="Steps today" aria-label="Steps today" required />
      <button type="submit">Log steps</button>
    </form>
    <div class="actions">
      ${w ? `<button class="primary" id="start">Start ${esc(w.name)}</button>` : ''}
      <button id="change">Change something</button>
    </div>
    <p class="msg" id="msg"></p>`;

  const msg = document.getElementById('msg')!;
  document.getElementById('steps')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const steps = Number((document.getElementById('steps-n') as HTMLInputElement).value);
    msg.textContent = 'Saving…';
    const r = await app.callServerTool({ name: 'log_steps', arguments: { date: p.date, steps } });
    msg.textContent = r.isError ? 'Could not save, try again.' : `Saved: ${fmt(steps)} steps.`;
    // so Claude knows without the user repeating it
    await app.updateModelContext({ content: [{ type: 'text', text: `The user logged ${steps} steps for ${p.date} in the Stepzero card.` }] });
  });
  document.getElementById('start')?.addEventListener('click', () =>
    app.sendMessage({ role: 'user', content: [{ type: 'text', text: `Start my Stepzero workout: ${w!.name}. Guide me set by set.` }] }),
  );
  document.getElementById('change')!.addEventListener('click', () =>
    app.sendMessage({ role: 'user', content: [{ type: 'text', text: 'I want to change something in today\'s Stepzero plan.' }] }),
  );
}

app.ontoolresult = (r) => {
  const plan = r.structuredContent as TodayPlan | undefined;
  if (plan?.targets) render(plan);
  else root.innerHTML = '<p class="msg">Could not load today\'s plan.</p>';
};
app.onhostcontextchanged = theme;
await app.connect();
theme(app.getHostContext());
