// Owned by crew. Copy of apps/api/src/auth/schemas.ts until it moves to packages/contracts (contracts-only PR).
import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().max(254).email('Enter a valid email address.');
export const passwordSchema = z.string().min(10, 'Password must be at least 10 characters.').max(128, 'Password is too long.');
export const termsSchema = z.boolean().refine((v) => v === true, { message: 'Please confirm you are 18+ and accept the terms.' });
