import { describe, expect, it } from 'vitest';
import { isOfflineApi } from './cache-rules';

describe('what works offline', () => {
  it('keeps the workout and meal pages', () => {
    for (const p of ['/api/plan/today', '/api/plan/status', '/api/plan/workouts', '/api/plan/workouts/day/2026-12-08', '/api/plan/workouts/abc', '/api/plan/meals', '/api/plan/meals/2026-12-08/dinner', '/api/plan/shopping-list']) {
      expect(isOfflineApi('GET', p), p).toBe(true);
    }
  });
  it('never keeps writes, the account, the coach or the data pages', () => {
    for (const p of ['/api/me', '/api/auth/login', '/api/plan/coach', '/api/plan/progress', '/api/plan/progress/export', '/api/plan/profile', '/api/plan/week-review', '/api/plan/meal-brief', '/api/plan/meals/2026-12-08/dinner/extra']) {
      expect(isOfflineApi('GET', p), p).toBe(false);
    }
    expect(isOfflineApi('POST', '/api/plan/today')).toBe(false);
    expect(isOfflineApi('POST', '/api/plan/workouts/abc/sets')).toBe(false);
  });
});
