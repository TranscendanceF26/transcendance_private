// Owned by crew. Notifications: create (respecting each person's preferences), list, read, preferences, push subscriptions.
// A notification whose type the person turned off is never created, and never pushed.
import { Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../platform/prisma.service';
import { CREW_EVENTS } from './notification.events';
import type { NotificationKind } from './notifications.schemas';
import { PushSender } from './push.sender';

export interface NotifyInput {
  kind: NotificationKind;
  actorId: string | null;
  text: string; // without the person's name: "finished Upper 2"
  ref?: { type: 'post' | 'activity' | 'group'; id: string; groupId?: string };
  dedupeKey?: string;
}
export interface NotificationView {
  id: string; kind: NotificationKind; text: string; at: string; read: boolean;
  actor: { id: string; displayName: string; avatarUrl: string | null } | null;
  ref: { type: string; id: string; groupId: string | null } | null;
}
export type Prefs = Record<NotificationKind, boolean>;

const PUSH_BODY_MAX = 140;

@Injectable()
export class NotificationsService {
  private readonly log = new Logger(NotificationsService.name);
  constructor(private readonly prisma: PrismaService, private readonly push: PushSender, @Optional() private readonly events?: EventEmitter2) {}

  /** Returns how many notifications were created. The person who did the thing is never notified. */
  async notify(recipients: string[], n: NotifyInput): Promise<number> {
    const ids = [...new Set(recipients)].filter((id) => id !== n.actorId);
    if (!ids.length) return 0;
    const prefs = await this.prisma.notificationPref.findMany({ where: { userId: { in: ids } } });
    const targets = ids.filter((id) => prefs.find((p) => p.userId === id)?.[n.kind] !== false);
    if (!targets.length) return 0;

    const r = await this.prisma.notification.createMany({
      data: targets.map((userId) => ({
        userId, kind: n.kind, actorId: n.actorId, text: n.text,
        refType: n.ref?.type ?? null, refId: n.ref?.id ?? null, groupId: n.ref?.groupId ?? null, dedupeKey: n.dedupeKey ?? null,
      })),
      skipDuplicates: true, // the same weekly ranking twice is one notification
    });
    if (r.count > 0) this.events?.emit(CREW_EVENTS.NOTIFICATIONS_CREATED, { userIds: targets }); // the bell updates live
    if (r.count > 0) await this.sendPush(targets, n).catch((e) => this.log.warn(`Push skipped: ${(e as Error).message}`));
    return r.count;
  }

  private async sendPush(userIds: string[], n: NotifyInput): Promise<void> {
    if (!this.push.enabled) return;
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
    if (!subs.length) return;
    const actor = n.actorId ? await this.prisma.user.findUnique({ where: { id: n.actorId }, select: { displayName: true } }) : null;
    const body = `${actor?.displayName ? `${actor.displayName} ` : ''}${n.text}`.slice(0, PUSH_BODY_MAX);
    for (const s of subs) {
      const res = await this.push.send(s, { title: 'Stepzero', body, tag: n.kind, url: '/friends' });
      if (res === 'gone') await this.prisma.pushSubscription.deleteMany({ where: { id: s.id } });
    }
  }

  async list(me: string, limit: number): Promise<{ items: NotificationView[]; unread: number }> {
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({ where: { userId: me }, orderBy: { createdAt: 'desc' }, take: limit }),
      this.prisma.notification.count({ where: { userId: me, readAt: null } }),
    ]);
    const actorIds = [...new Set(rows.flatMap((r) => (r.actorId ? [r.actorId] : [])))];
    const actors = actorIds.length ? await this.prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, displayName: true, avatarUrl: true } }) : [];
    const items = rows.map((r): NotificationView => ({
      id: r.id, kind: r.kind as NotificationKind, text: r.text, at: r.createdAt.toISOString(), read: r.readAt !== null,
      actor: actors.find((a) => a.id === r.actorId) ?? null,
      ref: r.refType && r.refId ? { type: r.refType, id: r.refId, groupId: r.groupId } : null,
    }));
    return { items, unread };
  }

  /** Only your own: someone else's id changes nothing (and says nothing). */
  async markRead(me: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { id, userId: me, readAt: null }, data: { readAt: new Date() } });
  }
  async markAllRead(me: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { userId: me, readAt: null }, data: { readAt: new Date() } });
  }

  async getPrefs(me: string): Promise<Prefs> {
    const p = await this.prisma.notificationPref.findUnique({ where: { userId: me } });
    return { done: p?.done ?? true, miss: p?.miss ?? true, social: p?.social ?? true, rank: p?.rank ?? true };
  }
  async setPrefs(me: string, patch: Partial<Prefs>): Promise<Prefs> {
    const done = await this.prisma.notificationPref.updateMany({ where: { userId: me }, data: patch });
    if (done.count === 0) {
      try { await this.prisma.notificationPref.create({ data: { userId: me, ...patch } }); }
      catch (e) {
        if ((e as { code?: string }).code !== 'P2002') throw e; // created a millisecond ago by another request
        await this.prisma.notificationPref.updateMany({ where: { userId: me }, data: patch });
      }
    }
    return this.getPrefs(me);
  }

  /** The same browser subscribing again just takes the row (and moves it to the signed-in user). */
  async subscribe(me: string, s: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<void> {
    const data = { userId: me, p256dh: s.keys.p256dh, auth: s.keys.auth };
    const updated = await this.prisma.pushSubscription.updateMany({ where: { endpoint: s.endpoint }, data });
    if (updated.count === 0) {
      try { await this.prisma.pushSubscription.create({ data: { endpoint: s.endpoint, ...data } }); }
      catch (e) { if ((e as { code?: string }).code !== 'P2002') throw e; await this.prisma.pushSubscription.updateMany({ where: { endpoint: s.endpoint }, data }); }
    }
  }
  async unsubscribe(me: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint, userId: me } });
  }
}
