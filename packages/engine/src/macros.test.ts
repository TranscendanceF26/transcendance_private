import { describe, expect, it } from 'vitest';
import { macrosFor } from './macros';

describe('macrosFor', () => {
  it('splits 2,250 kcal for 78.4 kg like the prototype', () => {
    expect(macrosFor(78.4, 2250)).toEqual({ kcal: 2250, proteinG: 157, fatG: 78, carbsG: 230, fibreG: 34 });
  });
  it('refuses protein outside 1.6–2.2 g/kg', () => {
    expect(() => macrosFor(80, 2000, 3)).toThrow();
  });
});
