// Owned by platform. Each pillar registers its routes here (one line, marked with the pillar).
import type { FeatureRoutes } from './registry';
import { planRoutes } from '../features/plan/routes'; // plan
import { socialRoutes } from '../features/social/routes'; // crew
import { platformRoutes } from '../features/platform/routes'; // platform

export const routes: FeatureRoutes = [...planRoutes, ...socialRoutes, ...platformRoutes];
