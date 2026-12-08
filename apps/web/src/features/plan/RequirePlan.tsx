// Owned by plan. The plan tabs need a plan: without one, onboarding comes first.
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { usePlanStatus } from './api';

export function RequirePlan({ children }: { children: ReactNode }) {
  const p = usePlanStatus();
  if (p.isPending) return <p className="text-muted" aria-busy="true">Loading your plan…</p>;
  if (p.isError) return <p role="alert" className="text-warn">Your plan couldn't be loaded. Reload the page to try again.</p>;
  if (!p.data.onboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}
