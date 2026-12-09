import type { CurrentUser } from '@stepzero/contracts';
import type { AuthMode, AuthValues } from './auth-validation';

export class AuthError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function submitAuth(mode: AuthMode, v: AuthValues): Promise<CurrentUser> {
  const res = await fetch(`/api/auth/${mode === 'up' ? 'signup' : 'login'}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mode === 'up' ? { email: v.email, password: v.password, acceptTerms: v.acceptTerms } : { email: v.email, password: v.password }),
  });
  if (!res.ok) {
    let msg = 'Something went wrong. Try again.';
    if (res.status === 429) msg = 'Too many attempts. Try again in a few minutes.';
    else { try { const j = await res.json(); if (typeof j.message === 'string') msg = j.message; } catch { /* keep default */ } }
    throw new AuthError(msg, res.status);
  }
  return res.json() as Promise<CurrentUser>;
}
