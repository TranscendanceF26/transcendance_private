// Owned by crew.
import type { FeatureRoutes } from '../../app/registry';
import { FriendsPage } from './FriendsPage';
import SettingsPage from './SettingsPage';
import WelcomePage from './WelcomePage'

export const socialRoutes: FeatureRoutes = [
  { path: '/friends', element: FriendsPage, tab: { label: 'My friends', order: 4 } },
  { path: '/settings', element: SettingsPage, tab: { label: 'Settings', order: 10 } }, // TODO: replace by button with profile picture
  { path: '/welcome', element: WelcomePage, public: true, bare: true },
];
