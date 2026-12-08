// Owned by plan (ui/ = the design system). A small label or a small choice. With `onClick` it is a button that can be on
// (aria-pressed: filters, reasons, suggestions); without, it is a static tag.
import type { ReactNode } from 'react';
import { cx } from './cx';

export function Chip({ on, onClick, tone, disabled, className, children }: {
  on?: boolean; onClick?: () => void; tone?: 'warn'; disabled?: boolean; className?: string; children: ReactNode;
}) {
  if (!onClick) return <span className={cx('inline-flex items-center border px-2 py-0.5 text-xs font-semibold uppercase', tone === 'warn' ? 'border-warn text-warn' : 'border-line text-muted', className)}>{children}</span>;
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on === undefined ? undefined : on}
      className={cx('min-h-10 border px-3 text-left text-sm disabled:opacity-40', on ? 'border-ink bg-ink text-ground' : 'border-ink/30 hover:border-ink', className)}>
      {children}
    </button>
  );
}
