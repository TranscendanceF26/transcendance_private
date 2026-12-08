// Owned by platform. How a pillar plugs its screens into the app shell (web-only half of docs/contracts.md).
import type { ComponentType } from 'react';

export interface FeatureRoute {
  path: string; // e.g. '/meals'
  element: ComponentType;
  /** Shown in the main tabs when set (the four tabs of the prototype). */
  tab?: { label: string; order: number };
  /** Reachable without signing in (welcome, login, legal pages). */
  public?: boolean;
  /** Full screen, without the app's header, tabs and footer (onboarding has its own bars). */
  bare?: boolean;
}
export type FeatureRoutes = FeatureRoute[];

export interface SettingsSection {
  id: string;
  title: string;
  order: number;
  element: ComponentType;
}
