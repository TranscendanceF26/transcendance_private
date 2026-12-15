import { describe, expect, it } from 'vitest';
import { activityFactor, kcalPerRemainingDay, applyKcalChange, bmr, kcalFloor, loggedDayKcal, macrosFor, startingKcal, weeklyBalance } from '../src';

const alex = { sex: 'm' as const, age: 27, heightCm: 178, weightKg: 78.4 };

describe('bmr (Mifflin-St Jeor)', () => {
  it('men: 10w + 6.25h − 5a + 5', () => expect(bmr(alex)).toBe(1767));
  it('women: − 161', () => expect(bmr({ ...alex, sex: 'f' })).toBe(1601));
});

describe('activity and starting calories', () => {
  it('steps bands and job bonus', () => {
    expect(activityFactor(4000, 'desk')).toBe(1.3);
    expect(activityFactor(9000, 'desk')).toBe(1.5);
    expect(activityFactor(12000, 'phys')).toBeCloseTo(1.7);
    expect(activityFactor(6000, 'stand')).toBeCloseTo(1.45);
  });
  it('BMR × activity, rounded to 50', () => expect(startingKcal(alex, 9000, 'desk')).toBe(2650));
  it('the floor is the BMR', () => expect(kcalFloor(alex)).toBe(1767));
});

describe('macros', () => {
  it('splits 2,250 kcal for 78.4 kg at 2 g/kg like the prototype', () => {
    expect(macrosFor(78.4, 2250, 2)).toEqual({ kcal: 2250, proteinG: 157, fatG: 78, carbsG: 230, fibreG: 34 });
  });
  it('protein 1.8 g/kg to lose fat, 2 to build muscle', () => {
    expect(macrosFor(80, 2000, 'lose').proteinG).toBe(144);
    expect(macrosFor(80, 2000, 'muscle').proteinG).toBe(160);
  });
  it('refuses protein outside 1.6–2.2 g/kg', () => expect(() => macrosFor(80, 2000, 3)).toThrow());
});

describe('±200 kcal changes', () => {
  const m = macrosFor(78.4, 2250, 2);
  it('move carbs only, by 50 g', () => {
    const { macros } = applyKcalChange(m, -1, 1771);
    expect(macros).toMatchObject({ kcal: 2050, proteinG: 157, fatG: 78, carbsG: 180 });
  });
  it('never go under the floor, and say why', () => {
    const r = applyKcalChange({ ...m, kcal: 1900 }, -1, 1771);
    expect(r.macros.kcal).toBe(1900);
    expect(r.refused).toContain('1,771 kcal');
  });
});

describe('weekly calories (guide FAQ)', () => {
  it('an over day is made up over the days left', () => expect(kcalPerRemainingDay(2250, 3 * 2250 + 600, 4, 1767)).toBe(2100));
  it('an under day can be eaten back', () => expect(kcalPerRemainingDay(2250, 3 * 2250 - 400, 4, 1767)).toBe(2350));
  it('never under the floor', () => expect(kcalPerRemainingDay(2250, 6 * 2250 + 1500, 1, 1767)).toBe(1767));
});

describe('the weekly total (guide FAQ: calories are a weekly total)', () => {
  const meal = (eaten: boolean | null, kcal: number, kcalInstead: number | null = null) => ({ eaten, kcal, kcalInstead });
  it('a day counts cooked meals as planned, skipped ones at what was eaten instead, unknowns as planned', () => {
    expect(loggedDayKcal([meal(true, 900), meal(false, 1100, 650)])).toBe(1550);
    expect(loggedDayKcal([meal(null, 900), meal(false, 1100)])).toBe(2000); // nothing known: on plan
    expect(loggedDayKcal([meal(false, 900, 0), meal(true, 1100)])).toBe(1100); // ate nothing instead
  });
  it('a day under plan is eaten back over the days left', () => {
    // Monday and Tuesday on plan, Wednesday 450 under: 4 days left share it (+110 a day, rounded to 10)
    expect(weeklyBalance(2000, [2000, 2000, 1550], 2000, 1700)).toBe(2110);
  });
  it('a day over plan is made up, never under the floor', () => {
    expect(weeklyBalance(2000, [2600], 2000, 1700)).toBe(1900);
    expect(weeklyBalance(2000, [2000, 2000, 2000, 2000, 2000, 4000], 2000, 1700)).toBe(1700);
  });
  it('nothing to change on plan, for a small gap, or on Sunday night', () => {
    expect(weeklyBalance(2000, [2000, 2000], 2000, 1700)).toBeNull();
    expect(weeklyBalance(2000, [2000, 1900], 2000, 1700)).toBeNull(); // 100 over 5 days: 20 a day
    expect(weeklyBalance(2000, Array(7).fill(1500), 2000, 1700)).toBeNull();
  });
  it('days already sized up go back once the week is even again', () => {
    expect(weeklyBalance(2000, [2000, 2000, 2000], 2110, 1700)).toBe(2000);
  });
});
