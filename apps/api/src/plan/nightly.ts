// Owned by plan. Every night: close yesterday's open workouts, then the decision for every user (§3.4: one decision a night). Checks every 15 minutes and runs
// once a day after NIGHTLY_HOUR (UTC, default 3). Set NIGHTLY=off to disable (tests, CI).
import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { today } from './dates';
import { PlanEngine } from './plan-engine';
import { PlanTracking } from './tracking';

@Injectable()
export class Nightly implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer?: NodeJS.Timeout;
  private lastRun: string | null = null;
  private readonly log = new Logger('Nightly');
  constructor(private readonly engine: PlanEngine, private readonly tracking: PlanTracking) {}

  onApplicationBootstrap() {
    if (process.env.NIGHTLY === 'off') return;
    this.timer = setInterval(() => void this.tick(), 15 * 60_000);
  }
  onApplicationShutdown() {
    clearInterval(this.timer);
  }
  private async tick() {
    const d = today(), hour = Number(process.env.NIGHTLY_HOUR ?? 3);
    if (this.lastRun === d || new Date().getUTCHours() < hour) return;
    this.lastRun = d;
    const closed = await this.tracking.closePastWorkouts(d);
    const done = await this.engine.runAllDecisions(d);
    this.log.log(`${closed} past workouts closed, decisions taken for ${done} users`);
  }
}
