// Owned by platform (Goal 3). GDPR: every pillar registers one provider.
import { z } from 'zod';

export interface UserDataProvider {
  pillar: 'plan' | 'crew' | 'platform';
  exportUserData(userId: string): Promise<Record<string, unknown>>;
  deleteUserData(userId: string): Promise<void>;
}
/** NestJS injection token: platform collects every pillar's provider under it (see apps/api/src/platform/gdpr). */
export const USER_DATA_PROVIDERS = 'USER_DATA_PROVIDERS';

// Public API keys (Settings, API keys; used on /api/v1). Only the create call returns the key itself, once.
export const createApiKeyInput = z.object({
  name: z.string().trim().min(1, 'Give the key a name.').max(40, 'At most 40 characters.'),
});
export type CreateApiKeyInput = z.infer<typeof createApiKeyInput>;
export interface ApiKeySummary { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null }
export interface CreatedApiKey extends ApiKeySummary { key: string }

// GDPR (Settings, Your data): deleting the account needs the word DELETE typed in.
export const deleteAccountInput = z.object({ confirm: z.literal('DELETE', 'Type DELETE to confirm.') });
export type DeleteAccountInput = z.infer<typeof deleteAccountInput>;
