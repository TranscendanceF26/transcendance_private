import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { CurrentUser } from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';

export const SESSION_DAYS = 30;
export const SESSION_COOKIE = 'sz_session';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function toCurrentUser(u: { id: string; displayName: string; avatarUrl: string | null; locale: string }): CurrentUser {
  return { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, locale: u.locale as CurrentUser['locale'] };
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await this.prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
    return { token, expiresAt };
  }

  async validate(token: string): Promise<CurrentUser | null> {
    const s = await this.prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
    if (!s) return null;
    if (s.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.deleteMany({ where: { id: s.id } });
      return null;
    }
    return toCurrentUser(s.user);
  }

  async revoke(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  
  async revokeOthers(userId: string, keepToken: string | null): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId, ...(keepToken ? { tokenHash: { not: hashToken(keepToken) } } : {}) } });
  }

  async get_prisma(): Promise<PrismaService> {
    return this.prisma;
  }
}
