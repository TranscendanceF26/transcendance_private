// Owned by plan.
import type { ComponentType } from 'react';
import './quest/quest.css';
import type { FeatureRoutes } from '../../app/registry';
import { DataPage } from './DataPage';
import { MealsPage } from './MealsPage';
import { OnboardingPage } from './onboarding/OnboardingPage';
import { RequirePlan } from './RequirePlan';
import { TrainingsPage } from './TrainingsPage';
import { StretchingPage } from './StretchingPage';
import { SessionPage } from './trainings/SessionPage';
import { MealPage } from './meals/MealPage';

// Crew's Settings page collects every pillar's sections from this export (features/social/settings/settings-sections.ts).
export { planSettingsSections as settingsSections } from './settings';

const needsPlan = (Page: ComponentType): ComponentType => () => <RequirePlan><Page /></RequirePlan>;

export const planRoutes: FeatureRoutes = [
  { path: '/data', element: needsPlan(DataPage), tab: { label: 'My data', order: 1 } },
  { path: '/meals', element: needsPlan(MealsPage), tab: { label: 'My meals', order: 2 } },
  { path: '/meals/:date/:slot', element: needsPlan(MealPage) },
  { path: '/trainings', element: needsPlan(TrainingsPage), tab: { label: 'My trainings', order: 3 } },
  { path: '/trainings/:date/:type', element: needsPlan(SessionPage) },
  { path: '/stretching', element: needsPlan(StretchingPage), tab: { label: 'Stretch room', order: 4 } },
  { path: '/onboarding', element: OnboardingPage, bare: true },
];
