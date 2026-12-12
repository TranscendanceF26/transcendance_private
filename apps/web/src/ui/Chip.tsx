// Owned by plan (ui/ = the design system). A small label or a small choice. With `onClick` it is a button that can be on
// (aria-pressed: filters, reasons, suggestions); without, it is a static tag.
import type { ReactNode } from 'react';
import { cx } from './cx';

export function Chip({ on, onClick, tone, disabled, className, children }: {
  on?: boolean; onClick?: () => void; tone?: 'warn'; disabled?: boolean; className?: string; children: ReactNode;
}) {
  if (!onClick) return <span className={cx('inline-flex items-center border bg-[#34242b] px-2 py-0.5 text-xs font-semibold uppercase', tone === 'warn' ? 'border-[#ff8f7a] text-[#ffb0a0]' : 'border-[#8a5e52] text-[#e0c3ae]', className)}>{children}</span>;
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on === undefined ? undefined : on}
      className={cx('min-h-10 rounded-none border px-3 text-left text-sm font-semibold text-[#fff0dc] disabled:opacity-40', on ? 'border-[#ffbd7f] bg-[#633624] shadow-[3px_3px_0_#0f0a11]' : 'border-[#a77558] bg-[#3d272c] hover:border-[#ffd39a]', className)}>
      {children}
    </button>
  );
}
