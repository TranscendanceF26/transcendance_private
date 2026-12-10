// Owned by platform. GDPR (UserDataProvider): what platform stores about a user (API keys, never their hash).
import { Injectable } from '@nestjs/common';
import type { UserDataProvider } from '@stepzero/contracts';
import { PrismaService } from '../prisma.service';

@Injectable()
export class PlatformUserData implements UserDataProvider {
  readonly pillar = 'platform' as const;
  constructor(private readonly db: PrismaService) {}

  async exportUserData(userId: string): Promise<Record<string, unknown>> {
    const apiKeys = await this.db.apiKey.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { name: true, prefix: true, createdAt: true, lastUsedAt: true } });
    return { apiKeys };
  }

  async deleteUserData(userId: string): Promise<void> {
    await this.db.apiKey.deleteMany({ where: { userId } });
  }
}
