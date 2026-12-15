// Owned by platform. A page that needs an account sends a signed-out visitor to the welcome screen, instead of drawing a page
// whose every read can only fail ("Your plan couldn't be loaded").
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { isSignedOut, useCurrentUser } from './session';

export function SignedIn({ children }: { children: ReactNode }) {
  const me = useCurrentUser();
  return isSignedOut(me.error) ? <Navigate to="/welcome" replace /> : children;
}
