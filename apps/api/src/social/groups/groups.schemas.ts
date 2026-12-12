import { z } from 'zod';

const uuid = z.string().uuid('Invalid id.');
const groupName = z.string().trim().min(2, 'Give the group a name (2 characters or more).').max(30, 'Group name is too long (30 characters max).');
const memberIds = z.array(uuid).min(1, 'Pick at least one friend.').max(29, 'A group has 30 members at most.');

export const createGroupSchema = z.object({ name: groupName, memberIds });
export const renameGroupSchema = z.object({ name: groupName });
export const addMembersSchema = z.object({ memberIds });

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
