// Owned by crew (Goal 2). Identity as every other pillar sees it.
import { z } from 'zod';

export interface CurrentUser {
  id: string; // uuid
  displayName: string;
  avatarUrl: string | null;
  locale: 'en' | 'fr' | 'es';
}

// Login/signup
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

// Settings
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

// Friends
/** Send a request to a user found by search (userId) or typed by hand (email). Exactly one of the two. */
export const sendRequestSchema = z.object({ userId: z.string().uuid('Invalid user.')});
export type SendRequestInput = z.infer<typeof sendRequestSchema>;

export const searchSchema = z.object({ q: z.string().trim().min(3).max(60) });

const uuid = z.string().uuid('Invalid id.');
const groupName = z.string().trim().min(2, 'Give the group a name (2 characters or more).').max(30, 'Group name is too long (30 characters max).');
const memberIds = z.array(uuid).min(1, 'Pick at least one friend.').max(29, 'A group has 30 members at most.');

export const createGroupSchema = z.object({ name: groupName, memberIds });
export const renameGroupSchema = z.object({ name: groupName });
export const addMembersSchema = z.object({ memberIds });

// Posts
// What a "My workout" post shows. Strictly bounded text: no health numbers travel through here.
export const workoutAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(40),
  stats: z.array(z.string().trim().min(1).max(30)).max(4),
  best: z.string().trim().max(60).optional(),
});

export const postFieldsSchema = z
  .object({
    text: z.string().trim().max(500, 'A post is 500 characters at most.').optional(),
    recipeId: z.string().trim().min(1).max(64).optional(),
    recipeName: z.string().trim().min(1).max(60).optional(),
    workout: workoutAttachmentSchema.optional(),
  })
  .refine((v) => (v.recipeId === undefined) === (v.recipeName === undefined), { message: 'Invalid recipe.' })
  .refine((v) => !(v.workout && v.recipeId), { message: 'Share a workout or a meal, not both.' });
export type PostFields = z.infer<typeof postFieldsSchema>;

export const commentSchema = z.object({ text: z.string().trim().min(1, 'Write a comment.').max(300, 'A comment is 300 characters at most.') });

export const feedQuerySchema = z.object({
  author: uuid.optional(),
  cursor: z.string().max(100).optional(), // "<ISO time>|<id>", checked by the service
  kind: z.enum(['all', 'post', 'event']).default('all'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const sharingSchema = z.object({ shareMisses: z.boolean() });

/** Multipart form fields arrive as strings: "workout" is a JSON string. Bad JSON is a 400, never a crash. */
export function readPostFields(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of ['text', 'recipeId', 'recipeName'] as const) if (typeof body[k] === 'string' && body[k] !== '') out[k] = body[k];
  if (typeof body.workout === 'string' && body.workout !== '') {
    try { out.workout = JSON.parse(body.workout); } catch { out.workout = null; } // null fails the schema: "Invalid input"
  }
  return out;
}

// Activities
export const ACTIVITY_KINDS = ['workout_done', 'workout_missed', 'meals_on_target', 'meals_off_target', 'steps_target_hit', 'phase_changed', 'week_plan_ready'] as const;
const HEALTH_NUMBER = /\b\d+(?:[.,]\d+)?\s?(?:kg|kgs|lb|lbs|kcal|cal|calories)\b/i;

/** ActivityEvent from docs/contracts.md. The label is shown to the whole group: no weight or calorie number may go through. */
export const activityEventSchema = z.object({
  id: z.string().min(1).max(100),
  userId: z.string().uuid(),
  at: z.string().datetime(),
  kind: z.enum(ACTIVITY_KINDS),
  label: z.string().trim().min(1).max(200).refine((l) => !HEALTH_NUMBER.test(l), { message: 'A label must not contain a weight or a calorie number.' }),
  isMiss: z.boolean(),
  ref: z.object({ workoutId: z.string().max(100).optional(), recipeId: z.string().max(100).optional() }).optional(),
});
export type ActivityEventInput = z.infer<typeof activityEventSchema>;
