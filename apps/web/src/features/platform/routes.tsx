// Owned by platform.
import type { FeatureRoutes, SettingsSection } from '../../app/registry';
import { ClaudePage } from './ClaudePage';
import { PrivacyPage } from './PrivacyPage';
import { ApiKeys } from './settings/ApiKeys';
import { YourData } from './settings/YourData';
import { TermsPage } from './TermsPage';

export const platformRoutes: FeatureRoutes = [
  { path: '/claude', element: ClaudePage },
  { path: '/privacy', element: PrivacyPage, public: true },
  { path: '/terms', element: TermsPage, public: true },
];

// Crew's Settings page shows them after its own sections, by order (plan's "Your plan" is 10).
export const settingsSections: SettingsSection[] = [
  { id: 'api-keys', title: 'API keys', order: 30, element: ApiKeys },
  { id: 'your-data', title: 'Your data', order: 40, element: YourData },
];
