// Owned by crew. What the Today board and the week ranking need from plan: how someone is doing, never weight or calories.
// PROPOSED CONTRACT: until plan provides it (contracts-only PR, see docs/proposals/adherence-contract.md), crew uses
// NoAdherence (empty) or, with DEV_ADHERENCE=true, FakeAdherence (prototype sample data).
export interface DayAdherence {
  userId: string;
  workout: { name: string; done: boolean } | null; // null = rest day
  steps: number;
  stepsTarget: number;
  mealsFollowed: number;
  mealsPlanned: number;
  streakDays: number;
}
export interface WeekAdherence {
  userId: string;
  workoutsDone: number;
  workoutsPlanned: number;
  stepDaysHit: number;
  stepDaysPlanned: number; // days of this week up to today
  mealsFollowed: number;
  mealsPlanned: number;
}
export interface AdherencePort {
  getDay(userIds: string[], date: string): Promise<DayAdherence[]>; // date: 'YYYY-MM-DD'
  getWeek(userIds: string[], weekStart: string): Promise<WeekAdherence[]>; // weekStart: the Monday, 'YYYY-MM-DD'
}
export const ADHERENCE_PORT = Symbol('ADHERENCE_PORT');

export class NoAdherence implements AdherencePort {
  async getDay() { return []; }
  async getWeek() { return []; }
}

/** Dev stand-in: stable numbers per user, in the spirit of the prototype's sample friends. */
export class FakeAdherence implements AdherencePort {
  private seed(id: string) { return [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1000, 7); }
  async getDay(userIds: string[]): Promise<DayAdherence[]> {
    return userIds.map((userId) => {
      const n = this.seed(userId);
      return {
        userId,
        workout: n % 5 === 0 ? null : { name: ['Upper 2', 'Lower 2', 'Push', 'Pull'][n % 4]!, done: n % 3 !== 0 },
        steps: 3000 + (n * 37) % 9000, stepsTarget: 10000,
        mealsFollowed: n % 4, mealsPlanned: 3, streakDays: n % 14,
      };
    });
  }
  async getWeek(userIds: string[]): Promise<WeekAdherence[]> {
    return userIds.map((userId) => {
      const n = this.seed(userId);
      return { userId, workoutsDone: n % 4, workoutsPlanned: 4, stepDaysHit: n % 5, stepDaysPlanned: 5, mealsFollowed: 8 + (n % 8), mealsPlanned: 15 };
    });
  }
}
