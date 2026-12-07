// Owned by plan.
import type { FeatureRoutes } from '../../app/registry';
import { DataPage } from './DataPage';
import { MealsPage } from './MealsPage';
import { TrainingsPage } from './TrainingsPage';

export const planRoutes: FeatureRoutes = [
  { path: '/data', element: DataPage, tab: { label: 'My data', order: 1 } },
  { path: '/meals', element: MealsPage, tab: { label: 'My meals', order: 2 } },
  { path: '/trainings', element: TrainingsPage, tab: { label: 'My trainings', order: 3 } },
];
