import { passwordSchema } from '@stepzero/contracts';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The server re-checks everything (real content, size): this is only to answer fast. '' = ok. */
export function validateAvatarFile(f: { type: string; size: number }): string {
  if (!AVATAR_TYPES.includes(f.type)) return 'Use a JPEG, PNG or WebP image.';
  if (f.size > AVATAR_MAX_BYTES) return 'Image is too large (2 MB max).';
  return '';
}

export function validatePasswordChange(v: { current: string; next: string; confirm: string }): string {
  if (!v.current) return 'Enter your current password.';
  const next = passwordSchema.safeParse(v.next);
  if (!next.success) return next.error.issues[0]?.message ?? 'Invalid password.';
  if (v.next === v.current) return 'Choose a different password.';
  if (v.next !== v.confirm) return "The two passwords don't match.";
  return '';
}

export function validateDisplayName(name: string): string {
  const n = name.trim();
  if (!n) return 'Enter your first name.';
  if (n.length > 40) return 'Name is too long (40 characters max).';
  return '';
}
