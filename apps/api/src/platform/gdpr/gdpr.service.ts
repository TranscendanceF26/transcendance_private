// Owned by platform. GDPR: export everything a user's account holds, and delete it for good. Every pillar's
// UserDataProvider is found by Nest's DiscoveryService, so a pillar only has to declare its provider in its module.
import { Injectable, NotFoundException } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import type { UserDataProvider } from '@stepzero/contracts';
import { Mailer } from '../mailer';
import { PrismaService } from '../prisma.service';
import { crewData, deleteCrewFiles } from './crew-data';

const PILLARS = ['plan', 'crew', 'platform'] as const;
const ACCOUNT = { email: true, displayName: true, avatarUrl: true, locale: true, termsAcceptedAt: true, lastSeenAt: true, createdAt: true } as const;

export function isUserDataProvider(x: unknown): x is UserDataProvider {
  const p = x as Partial<UserDataProvider> | null;
  return !!p && typeof p === 'object' && PILLARS.includes(p.pillar as (typeof PILLARS)[number]) && typeof p.exportUserData === 'function' && typeof p.deleteUserData === 'function';
}

const when = (d: Date) => d.toUTCString().replace(/ GMT$/, ' UTC');

@Injectable()
export class Gdpr {
  constructor(private readonly db: PrismaService, private readonly discovery: DiscoveryService, private readonly mailer: Mailer) {}

  /** Every registered provider once, in pillar order. */
  providers(): UserDataProvider[] {
    const found = new Set<UserDataProvider>();
    for (const w of this.discovery.getProviders()) if (isUserDataProvider(w.instance)) found.add(w.instance);
    return [...found].sort((a, b) => PILLARS.indexOf(a.pillar) - PILLARS.indexOf(b.pillar));
  }

  async export(userId: string, now = new Date()): Promise<{ data: Record<string, unknown>; emailed: boolean }> {
    const account = await this.db.user.findUnique({ where: { id: userId }, select: ACCOUNT });
    if (!account) throw new NotFoundException('No such account.');
    const providers = this.providers();
    const data: Record<string, unknown> = { exportedAt: now.toISOString(), account };
    for (const p of providers) data[p.pillar] = await p.exportUserData(userId);
    if (!providers.some((p) => p.pillar === 'crew')) data.crew = await crewData(this.db, userId);
    const emailed = await this.mailer.send({
      to: account.email,
      subject: 'Your Stepzero data export',
      text: `Hello${account.displayName ? ` ${account.displayName}` : ''},\n\nAll your Stepzero data was downloaded on ${when(now)}, as one JSON file, from Settings > Your data.\n\nIf this wasn't you, change your password in Settings now.\n\nStepzero`,
    });
    return { data, emailed };
  }

  async deleteAccount(userId: string, now = new Date()): Promise<{ emailed: boolean }> {
    const account = await this.db.user.findUnique({ where: { id: userId }, select: { email: true, displayName: true } });
    if (!account) throw new NotFoundException('No such account.');
    const providers = this.providers();
    for (const p of providers) await p.deleteUserData(userId);
    if (!providers.some((p) => p.pillar === 'crew')) await deleteCrewFiles(this.db, userId);
    // Last, so a failure above leaves an account that can try again. Cascades: sessions, friendships, group
    // memberships, posts (their photos are gone above), likes, comments, and plan's profile with everything hanging off it.
    await this.db.user.deleteMany({ where: { id: userId } });
    const emailed = await this.mailer.send({
      to: account.email,
      subject: 'Your Stepzero account was deleted',
      text: `Hello${account.displayName ? ` ${account.displayName}` : ''},\n\nYour Stepzero account was deleted on ${when(now)}, with all its data: profile, plan, logs, workouts, meals, coach chats, friends, posts and API keys. Backups are erased within 30 days.\n\nThis can't be undone. Thank you for trying Stepzero.\n\nStepzero`,
    });
    return { emailed };
  }
}
