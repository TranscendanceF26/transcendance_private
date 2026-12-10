import { z } from 'zod';
import { emailSchema } from '../../auth/schemas';

/** Send a request to a user found by search (userId) or typed by hand (email). Exactly one of the two. */
export const sendRequestSchema = z
  .object({ userId: z.string().uuid('Invalid user.').optional(), email: emailSchema.optional() })
  .refine((v) => (v.userId === undefined) !== (v.email === undefined), { message: 'Enter a name or an email address.' });
export type SendRequestInput = z.infer<typeof sendRequestSchema>;

export const searchSchema = z.object({ q: z.string().trim().min(3, 'Enter at least 3 characters.').max(60) });
