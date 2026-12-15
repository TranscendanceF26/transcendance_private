// Owned by plan. The day's intake: cooked meals at their planned kcal, skipped ones at what was eaten instead.
import { markMealInput } from '@stepzero/contracts';
import { describe, expect, it } from 'vitest';
import { dayKcal } from '../src/plan/meal-kcal';

describe("the day's intake", () => {
  it('counts the planned kcal of a cooked meal and the estimate of a skipped one', () => {
    expect(dayKcal([{ eaten: true, kcal: 900, kcalInstead: null }, { eaten: false, kcal: 1100, kcalInstead: 650 }])).toBe(1550);
  });
  it('a skipped meal without an estimate, or a meal not marked yet, adds nothing', () => {
    expect(dayKcal([{ eaten: false, kcal: 1100, kcalInstead: null }, { eaten: null, kcal: 800, kcalInstead: null }])).toBe(0);
  });
  it('0 is a real answer: ate nothing', () => expect(dayKcal([{ eaten: false, kcal: 1100, kcalInstead: 0 }])).toBe(0));
});

describe('marking a meal', () => {
  const base = { date: '2026-12-15', slot: 'dinner', eaten: false };
  it('takes the kcal eaten instead, as a whole number from 0 to 5,000', () => {
    expect(markMealInput.parse({ ...base, kcal: 650 }).kcal).toBe(650);
    expect(markMealInput.parse({ ...base, kcal: 0 }).kcal).toBe(0);
    for (const kcal of [-1, 5001, 12.5, '650']) expect(markMealInput.safeParse({ ...base, kcal }).success).toBe(false);
  });
  it('still accepts a meal marked without it', () => expect(markMealInput.safeParse(base).success).toBe(true));
});
