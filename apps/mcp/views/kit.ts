// Owned by claude (Goal 4). The Quest Kit shell: one view for the five Stepzero cards. It draws the card named in the
// tool result, refreshes it when opened (an old card in the transcript shows today's truth, never a stale log), and
// routes clicks to the card. Opening or refreshing only reads; writes happen on an explicit tap.
import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from '@modelcontextprotocol/ext-apps';
import type { KitCard } from '../src/apps/types';
import { crew } from './cards/crew';
import { groceries } from './cards/groceries';
import { meals, recipe } from './cards/meals';
import { progress } from './cards/progress';
import { quests } from './cards/quests';
import { review } from './cards/review';
import { training } from './cards/training';
import { weekplan } from './cards/weekplan';
import { error, playReceipts, type CardView, type Kit, type Result } from './ui';
import './kit.css';

const root = document.getElementById('app')!;
const app = new App({ name: 'Stepzero Quest Kit', version: '1.0.0' }, {}, { autoResize: true });
const VIEWS: Record<KitCard['card'], CardView<any>> = { quests, training, meals, recipe, crew, groceries, progress, review, weekplan };
const TITLE: Record<KitCard['card'], string> = { quests: "Today's quests", training: 'Training', meals: "Today's meals", recipe: 'Recipe', crew: 'Crew', groceries: 'Supply run', progress: 'Progress', review: 'Weekly review', weekplan: 'Week plan' };

interface Screen { card: KitCard; ui: Record<string, any> }
const stack: Screen[] = [];
let ctx: McpUiHostContext | undefined;
let notice = ''; // a refresh that failed: the card still shows what it had

const top = () => stack[stack.length - 1];
const isCard = (x: unknown): x is KitCard => !!x && typeof x === 'object' && typeof (x as { card?: unknown }).card === 'string' && (x as { card: string }).card in VIEWS;

function theme(c?: McpUiHostContext) {
  if (c) ctx = { ...ctx, ...c };
  if (c?.theme) applyDocumentTheme(c.theme);
  if (c?.styles?.variables) applyHostStyleVariables(c.styles.variables);
  if (c?.styles?.css?.fonts) applyHostFonts(c.styles.css.fonts);
}

async function call(name: string, args: Record<string, unknown> = {}): Promise<Result> {
  try {
    const r = await app.callServerTool({ name, arguments: args });
    const text = (r.content ?? []).map((c) => (c.type === 'text' ? c.text : '')).join(' ').trim();
    if (r.isError) return { ok: false, text: text || 'Stepzero refused that. Nothing was saved.' };
    return { ok: true, text, ...(isCard(r.structuredContent) ? { card: r.structuredContent } : {}) };
  } catch {
    return { ok: false, text: 'No answer from Stepzero. Check the connection, then try again: nothing is saved twice.' };
  }
}

const kit = (s: Screen): Kit => ({
  app, ui: s.ui, render, call,
  show(card) { s.card = card; notice = ''; render(); },
  push(card) { VIEWS[s.card.card].leave?.(kit(s)); stack.push({ card, ui: {} }); notice = ''; render(); root.querySelector<HTMLElement>('h1')?.focus(); },
  async ask(text) {
    try { const r = await app.sendMessage({ role: 'user', content: [{ type: 'text', text }] }); return !r.isError; } catch { return false; }
  },
  tell(text) { void app.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => undefined); },
  link(url) { void app.openLink({ url }).catch(() => undefined); },
  canExpand: !!ctx?.availableDisplayModes?.includes('fullscreen'),
  expanded: ctx?.displayMode === 'fullscreen',
  expand() { void app.requestDisplayMode({ mode: ctx?.displayMode === 'fullscreen' ? 'inline' : 'fullscreen' }).then((r) => { ctx = { ...ctx, displayMode: r.mode }; render(); }).catch(() => undefined); },
  backTitle: stack.length > 1 ? TITLE[stack[stack.length - 2]!.card.card] : null,
});

function render() {
  const s = top();
  if (!s) return;
  const active = document.activeElement as HTMLElement | null;
  const focus = active?.id, sel = active instanceof HTMLInputElement && active.type === 'text' ? [active.selectionStart, active.selectionEnd] : null;
  const k = kit(s);
  root.dataset.card = s.card.card;
  root.dataset.world = s.card.card === 'quests' || s.card.card === 'progress' ? (s.card.world?.id ?? 'preprep') : '';
  
  const sa = ctx?.safeAreaInsets, chrome = ctx?.deviceCapabilities?.touch ? 64 : 0;
  root.style.padding = k.expanded ? `max(${(sa?.top ?? 0) + chrome}px, calc(env(safe-area-inset-top) + ${chrome}px)) ${sa?.right ?? 0}px max(${sa?.bottom ?? 0}px, env(safe-area-inset-bottom)) ${sa?.left ?? 0}px` : '';
  root.innerHTML = `<article class="kit${k.expanded ? ' wide' : ''}">${VIEWS[s.card.card].view(s.card, k)}${notice ? `<div class="foot">${error(notice)}<button type="button" data-a="kit-refresh">Try again</button></div>` : ''}</article>`;
  if (focus) {
    const el = document.getElementById(focus);
    el?.focus();
    if (sel && el instanceof HTMLInputElement) try { el.setSelectionRange(sel[0] ?? null, sel[1] ?? null); } catch { /* not a text field */ }
  }
  VIEWS[s.card.card].after?.(s.card, k, root);
  playReceipts(root);
  if (s.ui.receipt) s.ui.receipt.fresh = false;
}

/** The tool that reads the card on screen again, with what it was opened for. */
function reader(c: KitCard): [string, Record<string, unknown>] {
  switch (c.card) {
    case 'quests': return ['get_today_plan', {}];
    case 'training': return ['get_workout', { date: c.date, ...(c.workout ? { type: c.workout.type } : {}) }];
    case 'meals': return ['get_meals', { date: c.date }];
    case 'recipe': return ['get_meal', { date: c.meal.date, slot: c.meal.slot }];
    case 'crew': return ['get_crew_board', c.group ? { group: c.group.id } : {}];
    case 'groceries': return ['get_shopping_list', { weekStart: c.list.weekStart }];
    case 'progress': return ['show_progress', {}];
    case 'review': return ['get_week_review', { weekStart: c.weekStart }];
    case 'weekplan': return ['get_week_meal_plan', { weekStart: c.weekStart }];
  }
}
async function refresh(afterWrite = false) {
  const s = top();
  if (!s) return;
  const before = s.card.card === 'quests' ? s.card.done : -1;
  const [name, args] = reader(s.card);
  const r = await call(name, args);
  if (top() !== s) return; // the user moved on while it loaded
  if (r.ok && r.card) {
    // a draft or a finish summary belongs to the result that opened the card: keep it across the refresh
    const keep = s.card.card === 'crew' && r.card.card === 'crew' ? { draft: s.card.draft, published: s.card.published } : s.card.card === 'training' && r.card.card === 'training' ? { result: s.card.result } : {};
    s.card = { ...r.card, ...JSON.parse(JSON.stringify(keep)) } as KitCard;
    // the last quest was just completed in the card we came back from (a meal cooked, a workout finished): the one cheer
    if (afterWrite && s.card.card === 'quests' && s.card.of > 0 && s.card.done === s.card.of && before < s.card.of && before >= 0) s.ui.cheer = 'fresh';
    notice = '';
  } else notice = `Could not refresh: this may be out of date. ${r.text}`;
  render();
}

function back() {
  if (stack.length < 2) return;
  const gone = stack.pop()!;
  VIEWS[gone.card.card].leave?.(kit(gone));
  notice = '';
  render();
  root.querySelector<HTMLElement>('h1')?.focus();
  void refresh(!!gone.ui.receipt); // what was done in the card we left shows in the one we return to
}

function dispatch(action: string, el: HTMLElement) {
  if (action === 'back') return back();
  if (action === 'kit-refresh') return void refresh();
  const s = top();
  if (s) void VIEWS[s.card.card].act?.(s.card, kit(s), action, el);
}
root.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button[data-a], a[data-a]');
  if (el && !(el as HTMLButtonElement).disabled && (el as HTMLButtonElement).type !== 'submit') dispatch(el.dataset.a!, el);
});
root.addEventListener('submit', (e) => {
  e.preventDefault();
  const el = e.target as HTMLElement;
  if (el.dataset.a) dispatch(el.dataset.a, el);
});
root.addEventListener('change', (e) => {
  const el = e.target as HTMLElement;
  if (el.dataset.c) dispatch(el.dataset.c, el);
});
// typed values live in the card's state, so a re-render (or an error) never loses a draft
root.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  const s = top();
  if (s && el.dataset.d) (s.ui.drafts ??= {})[el.dataset.d] = el.value;
});

app.ontoolresult = (r) => {
  if (isCard(r.structuredContent)) {
    stack.length = 0;
    stack.push({ card: r.structuredContent, ui: {} });
    notice = '';
    render();
    void refresh();
  } else if (!stack.length) {
    const text = (r.content ?? []).map((c) => (c.type === 'text' ? c.text : '')).join(' ').trim();
    root.innerHTML = `<article class="kit"><div class="empty">${error(text || 'Stepzero could not load this card.')}</div></article>`;
  }
};
app.onhostcontextchanged = (c) => { theme(c); render(); };
app.onteardown = async () => { for (const s of stack) VIEWS[s.card.card].leave?.(kit(s)); root.querySelectorAll('video').forEach((v) => v.pause()); return {}; };
await app.connect();
theme(app.getHostContext());
