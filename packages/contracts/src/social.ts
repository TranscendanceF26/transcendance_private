// Owned by crew (Goal 2). Identity as every other pillar sees it.
import { z } from 'zod';

export interface CurrentUser {
  id: string; // uuid
  displayName: string;
  avatarUrl: string | null;
  locale: 'en' | 'fr' | 'es';
}

export const emailSchema = z.string().trim().toLowerCase().max(254).email('Enter a valid email address.');
export const passwordSchema = z.string().min(10, 'Password must be at least 10 characters.').max(128, 'Password is too long.');
export const termsSchema = z.boolean().refine((v) => v === true, { message: 'Please confirm you are 18+ and accept the terms.' });

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.boolean().refine((v) => v === true, { message: 'Please confirm you are 18+ and accept the terms.' }),
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.').max(128) });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Enter your first name.').max(40, 'Name is too long (40 characters max).'),
    locale: z.enum(['en', 'fr', 'es']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, { message: 'Choose a different password.', path: ['newPassword'] });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
