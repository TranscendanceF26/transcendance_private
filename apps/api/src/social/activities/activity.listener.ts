// Owned by crew. Plan publishes 'activity.created' (ActivityEvent); we keep it to show in the groups' feeds.
// A bad event is dropped with a warning, never thrown: one broken event must not stop the others.
import { Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../platform/prisma.service';
import { activityEventSchema } from './activity.schemas';
import { CREW_EVENTS } from '../notifications/notification.events';

@Injectable()
export class ActivityListener {
  private readonly log = new Logger(ActivityListener.name);
  constructor(private readonly prisma: PrismaService, @Optional() private readonly events?: EventEmitter2) {}

  @OnEvent('activity.created')
  async handle(raw: unknown): Promise<boolean> {
    const r = activityEventSchema.safeParse(raw);
    if (!r.success) { this.log.warn(`Dropped an activity event: ${r.error.issues[0]?.message}`); return false; }
    const e = r.data;
    try {
      const stored = await this.prisma.activityItem.createMany({
        data: [{ id: e.id, userId: e.userId, at: new Date(e.at), kind: e.kind, label: e.label, isMiss: e.isMiss, workoutId: e.ref?.workoutId ?? null, recipeId: e.ref?.recipeId ?? null }],
        skipDuplicates: true, // the same event twice is stored once
      });
      if (stored.count === 1) this.events?.emit(CREW_EVENTS.ACTIVITY_STORED, { itemId: e.id, userId: e.userId, kind: e.kind, label: e.label, isMiss: e.isMiss });
      return true;
    } catch (err) {
      this.log.warn(`Could not store activity ${e.id}: ${(err as Error).message}`); // for example the user was deleted meanwhile
      return false;
    }
  }
}
