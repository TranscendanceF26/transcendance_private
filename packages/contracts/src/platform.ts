// Owned by platform (Goal 3). GDPR: every pillar registers one provider.
export interface UserDataProvider {
  pillar: 'plan' | 'crew' | 'platform';
  exportUserData(userId: string): Promise<Record<string, unknown>>;
  deleteUserData(userId: string): Promise<void>;
}
/** NestJS injection token: platform collects every pillar's provider under it (see apps/api/src/platform/gdpr). */
export const USER_DATA_PROVIDERS = 'USER_DATA_PROVIDERS';
