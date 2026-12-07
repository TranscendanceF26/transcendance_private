// Owned by crew (Goal 2). Identity as every other pillar sees it.
export interface CurrentUser {
  id: string; // uuid
  displayName: string;
  avatarUrl: string | null;
  locale: 'en' | 'fr' | 'es';
}
