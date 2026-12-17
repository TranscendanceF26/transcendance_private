// Owned by claude (Goal 4). The rules behind the Quest Kit cards: what counts as done, which world, who is ranked where,
// what a post approval is bound to, what goes to Carrefour, and that opening a card never writes.
import type { MealsWeek, Progress, TrainingWeek } from '@stepzero/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { path: string; method: string }[] = [];
const answers: Record<string, unknown> = {};
vi.mock('../api.js', () => ({
  API: 'http://api',
  api: vi.fn(async (path: string, init?: RequestInit) => {
    calls.push({ path, method: init?.method ?? 'GET' });
    const hit = Object.keys(answers).filter((k) => path.startsWith(k)).sort((a, b) => b.length - a.length)[0]; // the longest path that matches
    if (!hit) throw new Error(`Stepzero API 404: {"message":"Nothing at ${path}."}`);
    return answers[hit];
  }),
}));

const { checkDraft, draftToken, pickGroup, ranked, registerCrew } = await import('./crew.js');
const { CARREFOUR_STEPS, aisleOf, dietRules, keep, listText, packsFor, registerGroceries } = await import('./groceries.js');
const { reason } = await import('./kit.js');
const { registerMealCards } = await import('./meals.js');
const { questsCard, questsOf, questsText, registerQuests } = await import('./quests.js');
const { progressCard, progressText } = await import('./progress.js');
const { addDays, reviewCard, reviewText } = await import('./review.js');
const { weekPlanCard, weekPlanText } = await import('./weekplan.js');
const { registerTraining } = await import('./training.js');
const { currentWorld, phaseStrip } = await import('./worlds.js');

const TODAY = '2026-12-15';
const day = (o: Partial<Progress['days'][number]> = {}): Progress['days'][number] => ({ date: TODAY, weightKg: null, weightAvg7Kg: null, steps: null, stepTarget: 9000, kcalTarget: 2000, kcalEaten: null, workout: null, ...o });
const progress = (o: Partial<Progress> = {}): Progress => ({
  from: '2026-11-16', to: TODAY, showNumbers: true,
  kpis: { stepsToday: 0, stepsPerRemainingDay: 9000, weeklyStepTarget: 63000, stepsThisWeek: 0, weightKg: null, weightAvg7Kg: null, weightTrendKgPerWeek: null, targets: { kcal: 2000, proteinG: 122, fatG: 68, carbsG: 225, fibreG: 30 } },
  journey: [{ phase: 'pre_prep', from: '2026-11-01', to: '2026-12-01' }, { phase: 'deficit_down', from: '2026-12-01', to: null }],
  days: [day()], decisions: [],
  now: { phase: 'deficit_down', since: '2026-12-01', week: 3, maintenanceKcal: 2400, weightAtStartKg: 80, weightChangeKg: -1, goalReached: false, canReachGoal: true },
  path: ['pre_prep', 'deficit_down', 'deficit_up', 'reverse', 'step_zero'].map((phase) => ({ phase, title: phase, text: '' })),
  fatigue: { today: [], week: 0, limit: 2 }, ...o,
});
const meal = (slot: 'lunch' | 'dinner', eaten: boolean | null) => ({ slot, recipeId: slot, name: `${slot} dish`, subtitle: '', minutes: 20, kcal: 900, proteinG: 50, eaten });
const meals = (lunch: boolean | null, dinner: boolean | null): MealsWeek => ({ weekStart: '2026-12-14', planned: true, by: 'engine', showNumbers: true, batchCook: false, daily: { kcal: 2000, proteinG: 122 }, days: [{ date: TODAY, meals: [meal('lunch', lunch), meal('dinner', dinner)] }], basket: null });
const week = (o: Partial<TrainingWeek['days'][number]> = {}): TrainingWeek => ({ weekStart: '2026-12-14', days: [{ date: TODAY, rest: false, type: 'gym', name: 'Upper 1', workoutId: null, status: 'planned', ...o }] });

describe("today's quests", () => {
  it('says Not logged until the API has the entry, and counts a logged zero as logged', () => {
    const none = questsOf(TODAY, progress(), meals(null, null).days[0], week().days[0]);
    expect(none.map((q) => `${q.kind}:${q.state}`)).toEqual(['weight:Not logged', 'steps:Not logged', 'lunch:Not cooked', 'dinner:Not cooked', 'training:Not logged']);
    const zero = questsOf(TODAY, progress({ days: [day({ steps: 0, weightKg: 78.4 })] }), meals(true, false).days[0], week({ status: 'done' }).days[0]);
    expect(zero.map((q) => `${q.kind}:${q.state}:${q.done}`)).toEqual(['weight:Done:true', 'steps:Done:true', 'lunch:Done:true', 'dinner:Skipped:false', 'training:Done:true']);
    expect(zero[1]!.text).toBe('0 of 9,000 target steps logged.');
  });
  it('counts a rest day as done, and never shows yesterday as today', () => {
    const c = questsCard(TODAY, progress({ days: [day({ date: '2026-12-14', weightKg: 79, steps: 12000 })] }), meals(null, null), week({ rest: true, type: null, name: 'Rest' }));
    expect(c.quests.map((q) => q.state)).toEqual(['Not logged', 'Not logged', 'Not cooked', 'Not cooked', 'Rest day']);
    expect([c.done, c.of]).toEqual([1, 5]);
    expect(c.plan).toMatchObject({ kcal: 2000, steps: 9000, session: 'Rest day', note: null });
  });
  it("shows the engine's reason only for a decision taken today", () => {
    const c = questsCard(TODAY, progress({ decisions: [{ at: `${TODAY}T03:00:00Z`, kind: 'kcal', applied: true, reason: 'Weight stalled for 72 h: -200 kcal.' }, { at: '2026-12-10T03:00:00Z', kind: 'kcal', applied: true, reason: 'old' }] }), meals(null, null), week());
    expect(c.plan).toMatchObject({ kcal: 2000, note: 'Weight stalled for 72 h: -200 kcal.' });
    expect(questsCard(TODAY, progress({ decisions: [{ at: '2026-12-10T03:00:00Z', kind: 'kcal', applied: true, reason: 'old' }] }), meals(null, null), week()).plan?.note).toBeNull();
  });
  it('shows no weight or calorie number anywhere when the numbers are hidden, not even in the engine\'s reason', () => {
    const hidden = (applied: boolean) => questsCard(TODAY, progress({ showNumbers: false, days: [day({ weightKg: 78.4 })], decisions: [{ at: `${TODAY}T03:00:00Z`, kind: 'kcal', applied, reason: 'Weight stalled for 72 h: -200 kcal.' }] }), meals(null, null), week());
    const c = hidden(true);
    expect(c.showNumbers).toBe(false);
    expect(c.quests[0]).toMatchObject({ kind: 'weight', state: 'Done', text: 'Logged this morning.' });
    expect(c.plan).toMatchObject({ kcal: null, note: 'Your plan was adjusted today.' });
    expect(hidden(false).plan?.note).toBe('The engine checked your plan today and changed nothing.');
    const text = questsText(c);
    expect(text).not.toMatch(/\d\s?(kg|kcal)/);
    expect(text).toMatch(/Never tell this user a weight, calorie or macro number/);
    expect(questsText(questsCard(TODAY, progress({ days: [day({ weightKg: 78.4 })] }), meals(null, null), week()))).toMatch(/78.4 kg logged today/);
  });
  it('names the world and where the user is on the route', () => {
    const c = questsCard(TODAY, progress(), meals(null, null), week());
    expect(c.world).toEqual({ id: 'grind', name: 'The Grind', week: 3 });
    expect(c.strip.map((s) => `${s.world}:${s.state}`)).toEqual(['preprep:past', 'grind:current', 'reverse:upcoming', 'stepzero:upcoming', 'disney:upcoming']);
  });
  it('makes the reverse diet that closes a reset Disneyland, like the website', () => {
    const journey = [{ phase: 'lean_bulk', to: '2026-10-01' }, { phase: 'reset', to: '2026-12-01' }, { phase: 'reverse', to: null }];
    expect(currentWorld('reverse', journey)).toBe('disney');
    expect(currentWorld('reverse', [{ phase: 'deficit_down', to: '2026-12-01' }, { phase: 'reverse', to: null }])).toBe('reverse');
    const strip = phaseStrip({ path: ['pre_prep', 'lean_bulk', 'reset'].map((phase) => ({ phase, title: '', text: '' })), journey: journey.map((j) => ({ ...j, from: '' })), now: { ...progress().now!, phase: 'reverse' } });
    expect(strip[strip.length - 1]).toMatchObject({ world: 'disney', state: 'current' });
  });
});

describe('progress', () => {
  const p = progress({
    days: [day({ date: '2026-12-13', weightAvg7Kg: 79.2, workout: 'done' }), day({ date: '2026-12-14', workout: 'missed' }), day({ weightKg: 78.6, weightAvg7Kg: 79.0, workout: 'planned' })],
    kpis: { ...progress().kpis, weightKg: 78.6, weightAvg7Kg: 79.0, weightTrendKgPerWeek: -0.4, stepsThisWeek: 15000 },
    decisions: [{ at: '2026-12-12T03:00:00Z', kind: 'kcal', applied: true, reason: 'Weight stable for 72 h: -200 kcal.' }],
  });
  it("shows the API's weight numbers, the line of 7-day averages and the newest decision", () => {
    const c = progressCard(TODAY, p);
    expect(c.weight).toEqual({ latestKg: 78.6, avg7Kg: 79.0, trendKgPerWeek: -0.4, sinceStartKg: -1, line: [{ date: '2026-12-13', kg: 79.2 }, { date: TODAY, kg: 79.0 }] });
    expect([c.loggedToday, c.workouts.done, c.workouts.missed]).toEqual([true, 1, 1]);
    expect(c.decision).toEqual({ at: '2026-12-12', applied: true, reason: 'Weight stable for 72 h: -200 kcal.' });
    expect(c.world).toMatchObject({ id: 'grind', week: 3, since: '2026-12-01' });
    expect(progressText(c)).toMatch(/7-day average 79.0 kg, trend -0.4 kg a week, -1.0 kg since this phase started/);
  });
  it('shows no weight or calorie number at all when the numbers are hidden', () => {
    const c = progressCard(TODAY, { ...p, showNumbers: false });
    expect(c.weight).toBeNull();
    expect(c.decision).toEqual({ at: '2026-12-12', applied: true, reason: null });
    expect(c.loggedToday).toBe(true);
    const text = progressText(c);
    expect(text).not.toMatch(/\d\s?kg|kcal/);
    expect(text).toMatch(/Never tell this user a weight/);
  });
  it('starts the range when the plan began, and tells a check that changed nothing from a change', () => {
    const fresh = progressCard(TODAY, { ...p, journey: [{ phase: 'pre_prep', from: TODAY, to: null }], decisions: [{ at: `${TODAY}T03:00:00Z`, kind: 'kcal', applied: false, reason: 'Waiting 72 h after the last change before judging.' }] });
    expect([fresh.from, fresh.to]).toEqual([TODAY, TODAY]);
    expect(fresh.weight!.line).toEqual([{ date: TODAY, kg: 79.0 }]);
    expect(fresh.decision).toMatchObject({ applied: false });
    expect(progressText(fresh)).toMatch(/last check \(2026-12-15\) changed nothing: Waiting 72 h/);
    expect(progressCard(TODAY, p).from).toBe('2026-11-16'); // a plan older than the range keeps the range
  });
  it('says Not logged when this morning has no weigh-in, even with a 7-day average', () => {
    const c = progressCard(TODAY, { ...p, days: p.days.map((d) => ({ ...d, weightKg: null })) });
    expect(c.loggedToday).toBe(false);
    expect(progressText(c)).toMatch(/Not logged this morning/);
  });
});

describe('weekly review', () => {
  const r = {
    weekStart: '2026-12-08', workouts: { planned: 3, done: 2, missed: [{ date: '2026-12-10', name: 'Lower 1', reason: 'sick' }] },
    meals: { skipped: [{ date: '2026-12-09', slot: 'dinner', reason: 'ate out' }], notes: ['hungry at night'] }, pain: [{ date: '2026-12-11', area: 'knee', exercise: 'Squat' }],
    weight: { trendKgPerWeek: -0.5, onPace: true }, steps: { weeklyTarget: 63000, done: 58000 }, groceries: { spentEur: 54.2, budgetEur: 60 },
  };
  it('knows a finished week from the current one', () => {
    expect(addDays('2026-12-08', 6)).toBe('2026-12-14');
    expect(addDays('2026-12-29', 7)).toBe('2027-01-05');
    expect(reviewCard(TODAY, r, true).current).toBe(false);
    expect(reviewCard(TODAY, { ...r, weekStart: '2026-12-14' }, true).current).toBe(true);
  });
  it('tells Claude what happened, with the reasons', () => {
    const text = reviewText(reviewCard(TODAY, r, true));
    expect(text).toMatch(/2 of 3 sessions done. Missed: 2026-12-10 Lower 1 \(sick\)/);
    expect(text).toMatch(/2026-12-09 dinner \(ate out\)/);
    expect(text).toMatch(/trend -0.5 kg a week, on pace/);
    expect(text).toMatch(/54.20 EUR spent of a 60.00 EUR budget/);
  });
  it('hides the weight trend when the numbers are hidden, and keeps on pace', () => {
    const c = reviewCard(TODAY, r, false);
    expect(c.review.weight).toEqual({ trendKgPerWeek: null, onPace: true });
    expect(reviewText(c)).not.toMatch(/kg/);
  });
});

describe('week plan', () => {
  const lunch = { slot: 'lunch' as const, recipeId: 'l', name: 'Lentil bowl', subtitle: 'with feta', minutes: 15, kcal: 700, proteinG: 40, eaten: true };
  const dinner = { slot: 'dinner' as const, recipeId: 'd', name: 'Chicken curry', subtitle: 'with rice', minutes: 25, kcal: 900, proteinG: 55, eaten: null };
  const w = (o: Partial<MealsWeek> = {}): MealsWeek => ({
    weekStart: '2026-12-14', planned: true, by: 'claude', showNumbers: true, batchCook: false, daily: { kcal: 2000, proteinG: 122 },
    days: [{ date: '2026-12-14', meals: [lunch, dinner] }, { date: TODAY, meals: [lunch] }],
    basket: { totalEur: 54.2, budgetEur: 60, people: 1, meals: 14, recipes: 5, ingredients: 23 }, ...o,
  });
  it('shows one dinner a day, Monday first, the last meal on a day without dinner, and the basket', () => {
    const c = weekPlanCard(TODAY, w());
    expect(c.days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(c.days.map((d) => d.dinner?.name ?? null)).toEqual(['Chicken curry', 'Lentil bowl', null, null, null, null, null]);
    expect([c.current, c.planned]).toEqual([true, true]);
    expect(c.basket).toEqual({ totalEur: 54.2, budgetEur: 60, recipes: 5, ingredients: 23 });
  });
  it('tells Claude every meal of the week, not only the dinners', () => {
    const text = weekPlanText(weekPlanCard(TODAY, w()), w());
    expect(text).toMatch(/2026-12-14: lunch: Lentil bowl \(with feta\), 15 min, 700 kcal, 40 g protein, cooked; dinner: Chicken curry/);
    expect(text).toMatch(/2026-12-16: nothing planned/);
    expect(text).toMatch(/Basket: 54.20 EUR of a 60.00 EUR budget/);
  });
  it('sends no calorie or protein number to the card or to Claude when the numbers are hidden', () => {
    const hidden = w({ showNumbers: false });
    const c = weekPlanCard(TODAY, hidden);
    expect(c.days[0]!.dinner).toMatchObject({ kcal: null, proteinG: null });
    const text = weekPlanText(c, hidden);
    expect(text).not.toMatch(/kcal|protein,/);
    expect(text).toMatch(/Never tell this user a calorie/);
  });
  it('says the week is not planned yet, and how to plan it', () => {
    const c = weekPlanCard(TODAY, w({ planned: false, days: [], basket: null }));
    expect(c.planned).toBe(false);
    expect(weekPlanText(c, w({ planned: false, days: [], basket: null }))).toMatch(/no meals are planned yet. To plan it, use get_meal_brief/);
  });
});

describe('the whole server', () => {
  it('registers every tool once: no name is declared by two files', async () => {
    const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
    const { registerPlan } = await import('../tools/plan.js');
    const { registerTracking } = await import('../tools/tracking.js');
    const { registerMeals } = await import('../tools/meals.js');
    const server = new McpServer({ name: 'test', version: '0' });
    // the same calls as server.ts: a name declared twice throws here
    expect(() => { for (const r of [registerQuests, registerTraining, registerMealCards, registerCrew, registerGroceries, registerMeals, registerPlan, registerTracking]) r(server); }).not.toThrow();
  });
});

describe('crew', () => {
  const groups = [{ id: 'a1', name: '42 Crew' }, { id: 'b2', name: 'Family steps' }, { id: 'c3', name: 'Family runs' }];
  it('picks a group only when the words name exactly one', () => {
    expect(pickGroup(groups, '42 crew')?.id).toBe('a1');
    expect(pickGroup(groups, 'steps')?.id).toBe('b2');
    expect(pickGroup(groups, 'family')).toBeNull();
    expect(pickGroup(groups, undefined)).toBeNull();
    expect(pickGroup([groups[0]!], undefined)?.id).toBe('a1');
  });
  it('gives the same place to the same score', () => {
    expect(ranked([{ id: 'a', displayName: 'A', you: false, score: 80 }, { id: 'b', displayName: 'B', you: true, score: 80 }, { id: 'c', displayName: 'C', you: false, score: 50 }]).map((r) => r.rank)).toEqual([1, 1, 3]);
  });
  it('binds a post approval to the user, the group, the exact text and ten minutes', () => {
    const now = 1_000_000;
    const { token } = draftToken('user-token', 'a1', 'Hit all my quests today', now);
    expect(checkDraft('user-token', 'a1', 'Hit all my quests today', token, now + 60_000)).toBeNull();
    expect(checkDraft('user-token', 'a1', 'Hit all my quests today!', token, now)).toMatch(/changed/);
    expect(checkDraft('user-token', 'b2', 'Hit all my quests today', token, now)).toMatch(/changed/);
    expect(checkDraft('someone-else', 'a1', 'Hit all my quests today', token, now)).toMatch(/changed/);
    expect(checkDraft('user-token', 'a1', 'Hit all my quests today', token, now + 11 * 60_000)).toMatch(/expired/);
    expect(checkDraft('user-token', 'a1', 'x', 'confirmed', now)).toMatch(/not a draft/);
  });
});

describe('supply run', () => {
  const line = (name: string, ean: string | null = null) => ({ ean, name, packaging: 'le paquet', grams: 100, packs: 2, packG: 500, estEur: 1.5 });
  it('sorts products into aisles for the headings', () => {
    expect(['Red onions', 'Chicken breast fillets', 'Firm tofu', 'Eggs', 'Feta', 'Coconut milk', 'Basmati rice', 'Crushed tomatoes', 'Chopped spinach, frozen', 'Green beans, frozen', 'Extra virgin olive oil', 'Basil pesto'].map(aisleOf))
      .toEqual(['produce', 'meat-fish', 'meat-fish', 'dairy-eggs', 'dairy-eggs', 'dry-goods', 'dry-goods', 'dry-goods', 'frozen', 'frozen', 'spices-oils', 'spices-oils']);
  });
  it('removes only what the user said they have, by name or EAN, and reports what it could not find', () => {
    const items = [line('Basmati rice', '111'), line('Extra virgin olive oil', '222'), line('Eggs', '333')];
    const r = keep(items, ['rice', '222', 'saffron']);
    expect(r.buy.map((l) => l.name)).toEqual(['Eggs']);
    expect(r.skipped.map((l) => l.name)).toEqual(['Basmati rice', 'Extra virgin olive oil']);
    expect(r.unknown).toEqual(['saffron']);
    expect(listText(r.buy)).toBe('- Eggs: need 100 g → 2 × le paquet (500 g each) [EAN 333], about 1.50 EUR');
  });
  it('counts packs from the grams the recipes need, at any pack size', () => {
    expect(packsFor(545, 250)).toBe(3);
    expect(packsFor(545, 200)).toBe(3);
    expect(packsFor(620, 265)).toBe(3);
    expect(packsFor(95, 825)).toBe(1);
    expect(packsFor(1000, 1000)).toBe(1);
  });
  it('gives the diet and allergies a replacement must respect', () => {
    expect(dietRules('halal', [])).toMatch(/labelled halal/);
    expect(dietRules('vegan', ['Nuts'])).toMatch(/no animal product.*nothing containing Nuts/);
    expect(dietRules('omnivore', [])).toBe('');
  });
  it('tells Claude to fill the cart in one add_to_cart with quantities, after a yes, never with the multi-product list', () => {
    expect(CARREFOUR_STEPS).toMatch(/Do NOT use search_multiple_products/);
    expect(CARREFOUR_STEPS).toMatch(/add_to_cart call with every line that has an EAN, as \{gtin, quantity\}/);
    expect(CARREFOUR_STEPS).toMatch(/you never see an EAN, a price or a pack size/);
    expect(CARREFOUR_STEPS).toMatch(/the user picks a replacement in the widget/);
    expect(CARREFOUR_STEPS).toMatch(/Ask for their yes/);
  });
});

describe('errors', () => {
  it("passes on the API's own sentence, and never a raw body", () => {
    expect(reason(new Error('Stepzero API 400: {"message":"That day hasn\'t come yet."}'))).toBe("That day hasn't come yet.");
    expect(reason(new Error('Stepzero API 401: {}'))).toMatch(/reconnect/);
    expect(reason(new Error('Stepzero API 500: <html>stack</html>'))).toMatch(/Nothing was saved/);
    expect(reason(new TypeError('fetch failed'))).toMatch(/did not answer/);
  });
});

describe('opening a card', () => {
  type Handler = (args: Record<string, unknown>) => Promise<{ isError?: boolean; content: { text: string }[]; structuredContent?: { card: string } }>;
  const tools: Record<string, { handler: Handler; meta: { ui?: { visibility?: string[] } } }> = {};
  const server = { registerTool: (name: string, config: { _meta: object }, handler: Handler) => { tools[name] = { handler, meta: config._meta ?? {} }; }, registerResource: () => undefined };
  for (const register of [registerQuests, registerTraining, registerMealCards, registerCrew, registerGroceries]) register(server as never);

  beforeEach(() => {
    calls.length = 0;
    Object.assign(answers, {
      '/plan/status': { onboarded: true, showNumbers: true }, '/plan/today': { date: TODAY }, '/plan/progress': progress(), '/plan/meals?': meals(null, null), '/plan/workouts?': week(),
      '/plan/workouts/day/': null, '/plan/meals/': { date: TODAY, slot: 'dinner', name: 'Dish', subtitle: '', minutes: 20, steps: ['Cook.'], utensils: [], showNumbers: true, nutrition: { kcal: 900, proteinG: 50, carbsG: 90, fatG: 30 }, ingredients: [], eaten: null, swaps: [] },
      '/groups': [{ id: 'a1', name: '42 Crew' }], '/groups/a1/board': { date: TODAY, weekStart: '2026-12-14', youShare: true, members: [], ranking: [] }, '/groups/a1/feed': { items: [] }, '/me': { id: 'me' },
      '/plan/meal-brief': { diet: 'halal', allergens: ['Milk'] },
      '/plan/shopping-list': { weekStart: '2026-12-14', budgetEur: 80, store: null, totalEur: 3, people: 1, items: [{ ean: '333', name: 'Eggs', packaging: null, grams: 100, packs: 1, packG: 600, estEur: 3 }] },
    });
  });

  it('never writes: every card opens with reads only, and a draft post is not a post', async () => {
    const opened = [
      await tools.get_today_plan!.handler({}), await tools.get_workout!.handler({}), await tools.get_meals!.handler({}), await tools.get_meal!.handler({ slot: 'dinner' }),
      await tools.get_crew_board!.handler({}), await tools.get_shopping_list!.handler({}), await tools.prepare_crew_post!.handler({ text: 'Hit all my quests today' }), await tools.prepare_grocery_handoff!.handler({ exclude: [] }),
    ];
    expect(opened.map((r) => r.isError ?? false)).toEqual(Array(8).fill(false));
    expect(opened.slice(0, 7).map((r) => r.structuredContent?.card)).toEqual(['quests', 'training', 'meals', 'recipe', 'crew', 'groceries', 'crew']);
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
  });
  it('keeps each member\'s id, so two people with the same first name are never mixed up', async () => {
    const day = (done: boolean) => ({ workout: { name: 'Upper 1', done }, steps: null, stepsTarget: null, stepsHit: false, meals: null, streakDays: 0 });
    answers['/groups/a1/board'] = {
      date: TODAY, weekStart: '2026-12-14', youShare: true,
      members: [{ id: 's1', displayName: 'Sam', you: false, shares: false, day: day(false) }, { id: 's2', displayName: 'Sam', you: false, shares: true, day: day(true) }],
      ranking: [{ id: 's2', displayName: 'Sam', you: false, score: 90 }],
    };
    const c = (await tools.get_crew_board!.handler({})).structuredContent as unknown as { members: { id: string }[]; ranking: { id: string }[] };
    expect(c.members.map((m) => m.id)).toEqual(['s1', 's2']);
    expect(c.ranking.map((r) => r.id)).toEqual(['s2']);
    expect(c.members.filter((m) => !c.ranking.some((r) => r.id === m.id)).map((m) => m.id)).toEqual(['s1']);
  });
  it('opens Progress and the Weekly review with reads only', async () => {
    answers['/plan/week-review'] = { weekStart: '2026-12-14', workouts: { planned: 0, done: 0, missed: [] }, meals: { skipped: [], notes: [] }, pain: [], weight: { trendKgPerWeek: 0, onPace: false }, steps: { weeklyTarget: 63000, done: 0 }, groceries: { spentEur: 0, budgetEur: 60 } };
    const opened = [await tools.show_progress!.handler({}), await tools.get_week_review!.handler({}), await tools.get_week_review!.handler({ weekStart: '2026-12-08' })];
    expect(opened.map((r) => r.structuredContent?.card)).toEqual(['progress', 'review', 'review']);
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
    expect(calls.map((c) => c.path)).toContain('/plan/week-review?week=2026-12-08');
  });
  it('opens the Week plan with reads only', async () => {
    const r = await tools.get_week_meal_plan!.handler({ weekStart: '2026-12-21' });
    expect(r.structuredContent?.card).toBe('weekplan');
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
    expect(calls.map((c) => c.path)).toContain('/plan/meals?week=2026-12-21');
  });
  it('shows the onboarding message on Progress before there is a plan', async () => {
    answers['/plan/status'] = { onboarded: false, showNumbers: true };
    const r = await tools.show_progress!.handler({});
    expect(r.structuredContent).toMatchObject({ card: 'progress', onboarded: false });
    expect(r.content[0]!.text).toMatch(/onboarding/);
    expect(calls.map((c) => c.path)).not.toContain('/plan/progress');
  });
  it('publishes only the previewed text to the previewed group, once', async () => {
    const draft = (await tools.prepare_crew_post!.handler({ text: 'Hit all my quests today' })).structuredContent as unknown as { draft: { groupId: string; text: string; token: string } };
    answers['/groups/a1/posts'] = { id: 'p1' };
    const changed = await tools.publish_crew_post!.handler({ groupId: 'a1', text: 'Something else', token: draft.draft.token });
    expect(changed.isError).toBe(true);
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
    expect((await tools.publish_crew_post!.handler(draft.draft)).isError).toBeUndefined();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([{ path: '/groups/a1/posts', method: 'POST' }]);
    expect((await tools.publish_crew_post!.handler(draft.draft)).content[0]!.text).toMatch(/already published/);
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1);
  });
  it('keeps the text answers other clients read: targets in the quests, the list as JSON', async () => {
    expect((await tools.get_today_plan!.handler({})).content[0]!.text).toMatch(/Targets today: 2,000 kcal, 9,000 steps/);
    const list = JSON.parse((await tools.get_shopping_list!.handler({})).content[0]!.text) as { items: { name: string; aisle?: string }[]; totalEur: number };
    expect(list).toMatchObject({ totalEur: 3, items: [{ name: 'Eggs' }] });
    expect(list.items[0]!.aisle).toBeUndefined();
  });
  it('the handoff gives the grams needed, the diet, and the steps that keep the quantities right', async () => {
    const t = (await tools.prepare_grocery_handoff!.handler({ exclude: [] })).content[0]!.text;
    expect(t).toMatch(/Eggs: need 100 g → 1 × 600 g \(600 g each\) \[EAN 333\], about 3.00 EUR/);
    expect(t).toMatch(/Halal: meat and poultry must be labelled halal.*nothing containing Milk/);
    expect(t).toMatch(/Do NOT use search_multiple_products/);
  });
  it('answers a failure with a sentence, and keeps the cheer button out of the model', async () => {
    delete answers['/plan/status'];
    const r = await tools.get_today_plan!.handler({});
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toBe('Nothing at /plan/status.');
    expect(tools.crew_cheer!.meta.ui?.visibility).toEqual(['app']);
  });
});
