import { describe, expect, it } from 'vitest';
import { parseBudget } from './format';

describe('parseBudget', () => {
  it('reads euros with a dot or a comma', () => {
    expect(parseBudget('85')).toBe(85);
    expect(parseBudget(' 85,5 ')).toBe(85.5);
  });
  it('refuses anything outside 10 to 500 or not a number', () => {
    for (const s of ['', '9', '501', 'abc', '-20', '1e3']) expect(parseBudget(s)).toBeNull();
  });
});
