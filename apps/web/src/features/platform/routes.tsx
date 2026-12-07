// Owned by platform.
import type { FeatureRoutes } from '../../app/registry';
import { ClaudePage } from './ClaudePage';
import { PrivacyPage } from './PrivacyPage';
import { TermsPage } from './TermsPage';

export const platformRoutes: FeatureRoutes = [
  { path: '/claude', element: ClaudePage },
  { path: '/privacy', element: PrivacyPage, public: true },
  { path: '/terms', element: TermsPage, public: true },
];
