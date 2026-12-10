// Owned by platform. Public API keys: created and revoked by their owner in Settings, checked on every /api/v1 call.
// The key is shown once; only its SHA-256 is stored, so the database alone gives no usable key.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { CurrentUser } from '@stepzero/contracts';
import { PrismaService } from '../prisma.service';

export const KEY_PREFIX = 'sz_';
export const MAX_KEYS = 10;
const LAST_USED_EVERY_MS = 60_000; // lastUsedAt is written at most once a minute per key, not on every call

export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');
export const newKey = () => `${KEY_PREFIX}${randomBytes(32).toString('base64url')}`;

const summary = { id: true, name: true, prefix: true, createdAt: true, lastUsedAt: true } as const;

@Injectable()
export class ApiKeys {
  constructor(private readonly db: PrismaService) {}

  list(userId: string) {
    return this.db.apiKey.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: summary });
  }

  async create(userId: string, name: string) {
    if ((await this.db.apiKey.count({ where: { userId } })) >= MAX_KEYS) throw new BadRequestException(`At most ${MAX_KEYS} keys: revoke one first.`);
    const key = newKey();
    const row = await this.db.apiKey.create({ data: { userId, name, prefix: key.slice(0, 10), keyHash: hashKey(key) }, select: summary });
    return { ...row, key };
  }

  async revoke(userId: string, id: string): Promise<void> {
    const r = await this.db.apiKey.deleteMany({ where: { id, userId } });
    if (r.count === 0) throw new NotFoundException('No such key.');
  }

  /** The key's owner, or null for an unknown key. A key whose user no longer exists is deleted and refused. */
  async verify(key: string): Promise<{ keyId: string; user: CurrentUser } | null> {
    if (!key.startsWith(KEY_PREFIX) || key.length > 100) return null;
    const row = await this.db.apiKey.findUnique({ where: { keyHash: hashKey(key) } });
    if (!row) return null;
    const u = await this.db.user.findUnique({ where: { id: row.userId } });
    if (!u) {
      await this.db.apiKey.deleteMany({ where: { id: row.id } });
      return null;
    }
    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > LAST_USED_EVERY_MS) {
      await this.db.apiKey.updateMany({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
    }
    return { keyId: row.id, user: { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl, locale: u.locale as CurrentUser['locale'] } };
  }
}
