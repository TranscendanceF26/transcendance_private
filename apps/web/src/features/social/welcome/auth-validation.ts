import { emailSchema, passwordSchema, termsSchema } from '@stepzero/contracts';

export type AuthMode = 'up' | 'in';
export interface AuthValues { email: string; password: string; acceptTerms: boolean }

/** First error to show, in the prototype's order (email, password, terms on signup). '' = valid. */
export function validateAuth(mode: AuthMode, v: AuthValues): string {
  const checks = [emailSchema.safeParse(v.email), passwordSchema.safeParse(v.password), ...(mode === 'up' ? [termsSchema.safeParse(v.acceptTerms)] : [])];
  for (const c of checks) if (!c.success) return c.error.issues[0]?.message ?? 'Invalid input.';
  return '';
}