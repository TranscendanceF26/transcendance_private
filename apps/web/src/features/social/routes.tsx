// Owned by crew.
import type { FeatureRoutes } from '../../app/registry';
import { FriendsPage } from './FriendsPage';
import { SettingsPage } from './SettingsPage';

export const socialRoutes: FeatureRoutes = [
  { path: '/friends', element: FriendsPage, tab: { label: 'My friends', order: 4 } },
  { path: '/settings', element: SettingsPage },
];
