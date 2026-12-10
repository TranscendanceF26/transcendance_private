// Owned by platform. GDPR (UserDataProvider): what platform stores about a user: API keys and connected apps (OAuth),
// never a key or token hash.
import { Injectable } from '@nestjs/common';
import type { UserDataProvider } from '@stepzero/contracts';
import { PrismaService } from '../prisma.service';

@Injectable()
export class PlatformUserData implements UserDataProvider {
  readonly pillar = 'platform' as const;
  constructor(private readonly db: PrismaService) {}

  async exportUserData(userId: string): Promise<Record<string, unknown>> {
    const [apiKeys, connections] = await Promise.all([
      this.db.apiKey.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { name: true, prefix: true, createdAt: true, lastUsedAt: true } }),
      this.db.oAuthGrant.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { createdAt: true, refreshedAt: true, client: { select: { name: true } } } }),
    ]);
    return { apiKeys, connectedApps: connections.map((c) => ({ app: c.client.name, connectedAt: c.createdAt, refreshedAt: c.refreshedAt })) };
  }

  async deleteUserData(userId: string): Promise<void> {
    await this.db.apiKey.deleteMany({ where: { userId } });
    await this.db.oAuthGrant.deleteMany({ where: { userId } }); // their sessions go with the user row
    await this.db.oAuthCode.deleteMany({ where: { userId } });
  }
}
