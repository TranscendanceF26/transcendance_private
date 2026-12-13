// Owned by platform.
import { lazy, Suspense } from 'react';
import type { FeatureRoutes, SettingsSection } from '../../app/registry';
import { ClaudePage } from './ClaudePage';
import { PrivacyPage } from './PrivacyPage';
import { ApiKeys } from './settings/ApiKeys';
import { YourData } from './settings/YourData';
import { TermsPage } from './TermsPage';

// The world lab: a dev-only fixture for the living-world direction (features/platform/world). Not built into production.
const worldLabRoutes = (): FeatureRoutes => {
  const Lazy = lazy(() => import('./world/WorldLabPage').then((m) => ({ default: m.WorldLabPage })));
  return [{ path: '/world-lab', element: () => <Suspense fallback={null}><Lazy /></Suspense>, public: true, bare: true }];
};

export const platformRoutes: FeatureRoutes = [
  { path: '/claude', element: ClaudePage },
  { path: '/privacy', element: PrivacyPage, public: true },
  { path: '/terms', element: TermsPage, public: true },
  ...(import.meta.env.DEV ? worldLabRoutes() : []),
];

// Crew's Settings page shows them after its own sections, by order (plan's "Your plan" is 10).
export const settingsSections: SettingsSection[] = [
  { id: 'api-keys', title: 'API keys', order: 30, element: ApiKeys },
  { id: 'your-data', title: 'Your data', order: 40, element: YourData },
];
