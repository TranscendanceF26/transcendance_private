import { z } from 'zod';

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
