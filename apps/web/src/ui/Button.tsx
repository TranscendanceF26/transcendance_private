// Owned by plan (ui/ = the design system). The one button: outlined, or white when it is the main action.
import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export function Button({ primary, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 border px-5 py-2.5 text-sm font-bold uppercase tracking-wide disabled:opacity-40',
        primary ? 'border-ink bg-ink text-ground hover:bg-paper' : 'border-ink/35 hover:bg-ink/10',
        className,
      )}
    />
  );
}
