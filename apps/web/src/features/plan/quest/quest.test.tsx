import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import type { Progress } from '@stepzero/contracts';
import { phaseChange } from './PhaseChange';
import { QuestPanel, type QuestPanelProps } from './QuestPanel';
import { QuestRoute } from './QuestRoute';
import { WorldHero } from './WorldHero';
import { CoachFab } from './CoachFab';

const T = '2026-12-12';
const progress = (o: Partial<Progress> = {}): Progress => ({
  from: T, to: T, showNumbers: true,
  kpis: { stepsToday: 0, stepsPerRemainingDay: 10500, weeklyStepTarget: 73500, stepsThisWeek: 0, weightKg: 81.2, weightAvg7Kg: null, weightTrendKgPerWeek: null, targets: { kcal: 2250, proteinG: 160, fatG: 70, carbsG: 250, fibreG: 30 } },
  journey: [], days: [{ date: T, weightKg: 81.2, weightAvg7Kg: null, steps: null, stepTarget: 10500, kcalTarget: 2250, kcalEaten: null, workout: null }],
  decisions: [], now: { phase: 'deficit_down', since: '2026-11-22', week: 3, maintenanceKcal: 2450, weightAtStartKg: 80, weightChangeKg: -1.6, goalReached: false, canReachGoal: true },
  path: [], fatigue: { today: [], week: 0, limit: null }, ...o,
});
const meals = { date: T, meals: [
  { slot: 'lunch' as const, recipeId: 'r1', name: 'Beef & sweet potato chili', subtitle: '', minutes: 35, kcal: 700, proteinG: 45, eaten: null },
  { slot: 'dinner' as const, recipeId: 'r2', name: 'Red bean soup', subtitle: '', minutes: 30, kcal: 700, proteinG: 40, eaten: null },
] };
const gym = { date: T, rest: false, type: 'gym' as const, name: 'Lower 2', workoutId: 'w1', status: 'planned' as const };

const base: QuestPanelProps = { today: T, progress: progress(), meals, training: gym, loading: false, error: null, onRetry: () => {} };
const html = (props: Partial<QuestPanelProps> = {}) =>
  renderToString(<QueryClientProvider client={new QueryClient()}><MemoryRouter><QuestPanel {...base} {...props} /></MemoryRouter></QueryClientProvider>);

describe('QuestPanel', () => {
  it('lists the five quests with the done count in a live pill', () => {
    const h = html();
    expect(h.match(/class="q-quest"/g)).toHaveLength(5);
    expect(h).toContain('1 / 5 DONE');
    expect(h).toMatch(/class="q-pill" aria-live="polite"/);
  });
  it('has a labelled input for weight and for steps', () => {
    const h = html();
    expect(h).toContain('aria-label="Morning weight in kg"');
    expect(h).toContain('aria-label="Today&#x27;s steps"');
    expect(h).toContain('>Update<'); // weight is already logged
    expect(h).toContain('>Log<');
  });
  it('links to the lunch recipe and to the gym session', () => {
    const h = html();
    expect(h).toContain(`href="/meals/${T}/lunch"`);
    expect(h).toContain(`href="/trainings/${T}/gym"`);
  });
  it('always shows the calories of the plan strip', () => {
    expect(html()).toContain('2,250 kcal');
  });
  it('shows a status while loading and an alert with a retry on error', () => {
    expect(html({ progress: undefined, loading: true })).toContain('role="status"');
    const e = html({ progress: undefined, error: 'offline' });
    expect(e).toContain('role="alert"');
    expect(e).toContain('Try again');
    expect(e).toContain('Your logs are safe.');
  });
  it('invites a user without a plan to review the answers', () => {
    const h = html({ progress: progress({ now: null }), meals: null, training: null });
    expect(h).toContain('Your plan starts Monday');
    expect(h).toContain('href="/onboarding"');
    expect(h.match(/class="q-quest"/g)).toHaveLength(2);
  });
  it('shows the day complete banner once every quest is done', () => {
    const h = html({ progress: progress({ days: [{ date: T, weightKg: 81, weightAvg7Kg: null, steps: 10500, stepTarget: 10500, kcalTarget: 2250, kcalEaten: null, workout: null }] }), meals: null, training: null });
    expect(h).toContain('DAY COMPLETE');
    expect(h).toContain('2 / 2 DONE');
  });
});

describe('WorldHero', () => {
  it('renders the title, the call to action and the climb on the server', () => {
    const h = renderToString(<WorldHero world="grind" kicker="WORLD 02 / 04 · WEEK 3" title="THE GRIND" tag="Through the fire."><p>board</p></WorldHero>);
    expect(h).toMatch(/<h1>THE GRIND<\/h1>/);
    expect(h).toContain('data-world="grind"');
    expect(h).toContain('/quest/worlds/grind.webp');
    expect(h).toContain('class="g-climb"');
    expect(h).toContain('href="#today-quests"');
    expect(h).toContain('<p>board</p>');
  });
  it('adds the fatigue self-check only in phases that use it, with toggle buttons', () => {
    expect(html()).not.toContain('How do you feel?');
    const h = html({ progress: progress({ fatigue: { today: ['poor_sleep'], week: 1, limit: 2 } }) });
    expect(h).toContain('How do you feel?');
    expect(h).toMatch(/role="group" aria-labelledby="fatigue-h"/);
    expect(h.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(h.match(/aria-pressed="false"/g)).toHaveLength(3);
    expect(h.match(/class="q-quest"/g)).toHaveLength(5); // the done count ignores it
  });
});

const FAT = [{ phase: 'pre_prep', title: 'Pre-prep', text: 'a' }, { phase: 'deficit_down', title: 'Fat loss', text: 'b' }, { phase: 'reverse', title: 'Reverse diet', text: 'c' }, { phase: 'step_zero', title: 'Step Zero', text: 'd' }];
const MUSCLE = [{ phase: 'pre_prep', title: 'Pre-prep', text: 'a' }, { phase: 'lean_bulk', title: 'Lean bulk', text: 'e' }, { phase: 'reset', title: 'Reset', text: 'f' }, { phase: 'lean_bulk', title: 'Lean bulk', text: 'e' }, { phase: 'reset', title: 'Reset', text: 'f' }];
const route = (o: Partial<Progress>) => renderToString(<QueryClientProvider client={new QueryClient()}><QuestRoute p={progress(o)} today={T} /></QueryClientProvider>);

describe('QuestRoute', () => {
  it('shows the fat-loss road with the current world and Disneyland last', () => {
    const h = route({ path: FAT, journey: [{ phase: 'pre_prep', from: '2026-11-01', to: '2026-11-21' }, { phase: 'deficit_down', from: '2026-11-22', to: null }] });
    expect(h.match(/aria-haspopup="dialog"/g)).toHaveLength(5);
    expect(h.match(/aria-current="step"/g)).toHaveLength(1);
    for (const w of ['Completed', 'Current world · W.3', 'Locked', 'Final destination']) expect(h).toContain(w);
    expect(h).toMatch(/without leaving (<!-- -->)?The Grind/);
  });
  it('offers to clear the current world when the goal can be reached, and an Undo once it is', () => {
    const h = route({ path: FAT });
    expect(h).toContain('Clear The Grind?');
    expect(h).toContain('I like my body now');
    const done = route({ path: FAT, now: { ...progress().now!, goalReached: true } });
    expect(done).toContain('Undo');
    expect(done).not.toContain('I like my body now');
    expect(route({ path: FAT, now: { ...progress().now!, phase: 'pre_prep', canReachGoal: false } })).not.toContain('Clear ');
  });
  it('marks the muscle cycle worlds as repeating', () => {
    const h = route({ path: MUSCLE, journey: [], now: null });
    expect(h.match(/↺ repeats/g)).toHaveLength(2);
  });
});

describe('phaseChange', () => {
  it('celebrates only a new world, never the first visit', () => {
    expect(phaseChange(null, 'deficit_down')).toBeNull();
    expect(phaseChange('deficit_down', 'deficit_down')).toBeNull();
    expect(phaseChange('deficit_down', 'deficit_up')).toBeNull(); // climbing back: same world
    expect(phaseChange('pre_prep', 'deficit_down')).toEqual({ from: 'preprep', to: 'grind' });
    const afterReset = [{ phase: 'reset', to: '2026-09-10' }, { phase: 'reverse', to: null }];
    expect(phaseChange('reset', 'reverse', afterReset)).toEqual({ from: 'reset', to: 'disney' }); // the reverse diet after a reset is Disneyland
    expect(phaseChange('reverse', 'lean_bulk', [...afterReset.slice(0, 1), { phase: 'reverse', to: '2026-10-01' }, { phase: 'lean_bulk', to: null }])).toEqual({ from: 'disney', to: 'leanbulk' });
  });
});

describe('coach button', () => {
  const sub = { thread: 'meal' as const, refId: '2026-12-12:dinner', title: 'Dinner: Soup', sub: '30 min · not cooked' };
  it('is absent without a plan, and without a page to attach to (server render)', () => {
    expect(renderToString(<CoachFab subjects={[]} context={null} />)).toBe('');
    expect(renderToString(<CoachFab subjects={[sub]} context={null} />)).toBe('');
  });
});
