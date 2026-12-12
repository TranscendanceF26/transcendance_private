import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { MealsWeek } from '@stepzero/contracts';
import { WeekTable } from './WeekDialog';

const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const week: MealsWeek = {
  weekStart: days[0]!, planned: true, by: 'engine', showNumbers: true, batchCook: true, daily: { kcal: 2250, proteinG: 160 }, basket: null,
  days: days.map((date, i) => ({ date, meals: [
    { slot: 'lunch', recipeId: `l${i}`, name: `Lunch ${i}`, subtitle: '', minutes: 20, kcal: 700, proteinG: 40, eaten: i < 2 },
    { slot: 'dinner', recipeId: `d${i}`, name: `Dinner ${i}`, subtitle: '', minutes: 30, kcal: 800, proteinG: 50, eaten: null },
  ] })),
};
const html = () => renderToString(<MemoryRouter><WeekTable w={week} today="2026-12-12" onPick={() => {}} /></MemoryRouter>);

describe('WeekTable', () => {
  it('has a row per day, today marked, and the planned slots only', () => {
    const h = html();
    expect(h.match(/<tr/g)).toHaveLength(8); // header + 7 days
    expect(h.match(/class="today"/g)).toHaveLength(1);
    expect(h).toContain('>Lunch<');
    expect(h).not.toContain('>Breakfast<');
  });
  it('links every dish to its recipe and marks the eaten ones', () => {
    const h = html();
    expect(h).toContain('href="/meals/2026-12-12/dinner"');
    expect(h.match(/q-state good/g)).toHaveLength(2);
  });
});
