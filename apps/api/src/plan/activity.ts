// Owned by plan. Publishes ActivityEvents on the event bus ('activity.created'); crew turns them into feed items and
// notifications. Labels are what friends read: never a weight, a calorie number or a health answer.
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ACTIVITY_CREATED, type ActivityEvent, type ActivityKind } from '@stepzero/contracts';

/** A label friends may see: no body or food numbers. */
const PRIVATE = /\d\s*(kg|kcal|cal|g\b|%)|\b(weigh|calorie|kcal|bmi|body fat)/i;

@Injectable()
export class Activity {
  constructor(private readonly bus: EventEmitter2) {}

  emit(userId: string, kind: ActivityKind, label: string, opts: { isMiss?: boolean; ref?: ActivityEvent['ref'] } = {}): ActivityEvent {
    if (PRIVATE.test(label)) throw new Error(`Activity label would leak health data: "${label}"`);
    const e: ActivityEvent = { id: randomUUID(), userId, at: new Date().toISOString(), kind, label, isMiss: opts.isMiss ?? false, ...(opts.ref ? { ref: opts.ref } : {}) };
    this.bus.emit(ACTIVITY_CREATED, e);
    return e;
  }
}
