// Pure rules of the groups screen: the same words as the prototype, the same limits as the API.
import type { BoardRow, TodayPlanLike, WorkoutAttachment } from './groups-api';

export const POST_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validateGroupName(name: string): string {
  const n = name.trim();
  if (n.length < 2) return 'Give the group a name (2 characters or more).';
  if (n.length > 30) return 'Group name is too long (30 characters max).';
  return '';
}
export function validateGroupMembers(ids: string[]): string {
  if (ids.length === 0) return 'Pick at least one friend.';
  if (ids.length > 29) return 'A group has 30 members at most.';
  return '';
}

export function validatePostPhoto(f: { type: string; size: number }): string {
  if (!PHOTO_TYPES.includes(f.type)) return 'Use a JPEG, PNG or WebP image.';
  if (f.size > POST_PHOTO_MAX_BYTES) return 'Image is too large (4 MB max).';
  return '';
}

export type Attachment = { kind: 'cooked'; recipeId: string; recipeName: string } | { kind: 'workout'; workout: WorkoutAttachment };

export function validatePost(p: { text: string; hasPhoto: boolean; attachment: Attachment | null }): string {
  if (p.text.trim().length > 500) return 'A post is 500 characters at most.';
  if (!p.text.trim() && !p.hasPhoto && !p.attachment) return 'Write something or add a photo.';
  return '';
}

/** Today's meals you can say you cooked. Only the recipe id and name leave the app: never calories. */
export function mealChoices(plan: TodayPlanLike | undefined): { recipeId: string; recipeName: string }[] {
  return (plan?.meals ?? []).filter((m) => m.recipeId && m.name).map((m) => ({ recipeId: m.recipeId, recipeName: m.name }));
}

/** "My workout": its name and how big it was. No loads or body numbers. Null when there is no workout today. */
export function workoutAttachment(plan: TodayPlanLike | undefined): WorkoutAttachment | null {
  const w = plan?.workout;
  if (!w) return null;
  const sets = w.exercises.reduce((a, e) => a + e.sets, 0);
  return { name: w.name, stats: [`${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}`, `${sets} set${sets === 1 ? '' : 's'}`] };
}

export function buildPostForm(p: { text: string; photo?: File | null; attachment: Attachment | null }): FormData {
  const f = new FormData();
  if (p.text.trim()) f.append('text', p.text.trim());
  if (p.photo) f.append('file', p.photo);
  if (p.attachment?.kind === 'cooked') { f.append('recipeId', p.attachment.recipeId); f.append('recipeName', p.attachment.recipeName); }
  if (p.attachment?.kind === 'workout') f.append('workout', JSON.stringify(p.attachment.workout));
  return f;
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export type FeedFilter = 'all' | 'post' | 'event';

/** 8200 -> "8.2k", 950 -> "950" */
export function formatSteps(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
/** Width of the little step bar, 0 to 100. */
export function stepsPercent(steps: number | null, target: number | null): number {
  if (steps === null || !target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((steps / target) * 100)));
}
/** The line under a name on the Today board. A hidden part (someone who does not share missed targets) is simply absent. */
export function dayLine(row: Pick<BoardRow, 'you' | 'shares' | 'day'>): string {
  const d = row.day;
  if (!d) return 'No data yet';
  const parts: string[] = [];
  if (d.workout) parts.push(`${d.workout.done ? '✓ ' : ''}${d.workout.name}`);
  else if (row.you || row.shares) parts.push('Rest day');
  if (d.streakDays > 0) parts.push(`${d.streakDays}-day streak`);
  return parts.join(' · ');
}
export function mealsText(d: { meals: { followed: number; planned: number } | null } | null): string {
  return d?.meals ? `${d.meals.followed}/${d.meals.planned}` : '–';
}
/** "5 nudges" / "1 cheer" for the person who receives them. */
export function reactionCount(n: number, miss: boolean): string {
  const w = miss ? 'nudge' : 'cheer';
  return `${n} ${w}${n === 1 ? '' : 's'}`;
}
